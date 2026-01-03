/**
 * Payment Service
 * Business logic for payment management
 */

import { db } from '@/config/db';
import { payments, courses, batches, coupons, couponRedemptions, users } from '@/db/schema';
import type { Payment, NewPayment, PaymentStatus, Coupon } from '@/db/schema';
import { eq, and, sql, desc, asc, count, gte, lte, or } from 'drizzle-orm';
import { createOrderOptions, verifyWebhookSignature } from '@/config/razorpay';
import * as razorpayService from '@/services/razorpay.service';
import { logger } from '@/utils/logger';
import { getOrSet, deleteFromCache, TTL } from '@/utils/cache';
import { createAuditLog } from '@/utils/auditLog';
import crypto from 'crypto';

const LOG_PREFIX = '[PaymentService]';

// Types
export interface PaymentFilters {
  userId?: string;
  courseId?: string;
  status?: PaymentStatus;
  method?: string;
  dateFrom?: Date;
  dateTo?: Date;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface Actor {
  userId: string;
  email: string;
  role: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface CouponValidation {
  valid: boolean;
  coupon?: Coupon;
  discountAmount?: number;
  error?: string;
}

// ==========================================
// Coupon Operations
// ==========================================

/**
 * Validate a coupon
 */
export async function validateCoupon(
  code: string,
  courseId: string,
  amount: number,
  userId: string
): Promise<CouponValidation> {
  const now = new Date();

  // Find the coupon
  const [coupon] = await db
    .select()
    .from(coupons)
    .where(eq(coupons.code, code.toUpperCase()));

  if (!coupon) {
    return { valid: false, error: 'Invalid coupon code' };
  }

  // Check if active
  if (!coupon.isActive) {
    return { valid: false, error: 'Coupon is not active' };
  }

  // Check validity period
  if (coupon.startsAt && coupon.startsAt > now) {
    return { valid: false, error: 'Coupon is not yet valid' };
  }

  if (coupon.expiresAt && coupon.expiresAt < now) {
    return { valid: false, error: 'Coupon has expired' };
  }

  // Check usage limit
  if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
    return { valid: false, error: 'Coupon usage limit reached' };
  }

  // Check course applicability
  if (coupon.courseId && coupon.courseId !== courseId) {
    return { valid: false, error: 'Coupon is not applicable for this course' };
  }

  // Check min purchase amount
  const minAmount = coupon.minPurchaseAmount ? parseFloat(coupon.minPurchaseAmount as string) : 0;
  if (amount < minAmount) {
    return { valid: false, error: `Minimum purchase amount is ₹${minAmount}` };
  }

  // Check per-user limit
  const [userRedemptions] = await db
    .select({ count: count() })
    .from(couponRedemptions)
    .where(
      and(
        eq(couponRedemptions.couponId, coupon.id),
        eq(couponRedemptions.userId, userId)
      )
    );

  if ((userRedemptions?.count ?? 0) >= coupon.perUserLimit) {
    return { valid: false, error: 'You have already used this coupon' };
  }

  // Calculate discount
  let discountAmount: number;
  const couponValue = parseFloat(coupon.value as string);

  if (coupon.type === 'percentage') {
    discountAmount = (amount * couponValue) / 100;

    // Apply max discount cap
    if (coupon.maxDiscountAmount) {
      const maxDiscount = parseFloat(coupon.maxDiscountAmount as string);
      discountAmount = Math.min(discountAmount, maxDiscount);
    }
  } else {
    discountAmount = couponValue;
  }

  // Don't allow discount greater than amount
  discountAmount = Math.min(discountAmount, amount);

  return {
    valid: true,
    coupon,
    discountAmount: Math.round(discountAmount * 100) / 100,
  };
}

// ==========================================
// Order Operations
// ==========================================

/**
 * Create a payment order
 */
export async function createOrder(
  userId: string,
  courseId: string,
  batchId?: string,
  couponCode?: string
): Promise<{ payment: Payment; razorpayOrder: any }> {
  // Get course details
  const [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.id, courseId));

  if (!course) {
    throw new Error('Course not found');
  }

  if (course.status !== 'published') {
    throw new Error('Course is not available for purchase');
  }

  // Get price
  let amount = parseFloat(course.price as string);

  // Validate coupon if provided
  let discountAmount = 0;
  if (couponCode) {
    const validation = await validateCoupon(couponCode, courseId, amount, userId);
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    discountAmount = validation.discountAmount ?? 0;
  }

  const finalAmount = amount - discountAmount;

  // Get user details
  const [user] = await db
    .select({ email: users.email, phone: users.phone })
    .from(users)
    .where(eq(users.id, userId));

  // Create Razorpay order
  const receipt = `rcpt_${Date.now()}_${userId.slice(0, 8)}`;
  const orderResult = await razorpayService.createOrder(finalAmount, 'INR', receipt);
  
  if (!orderResult.success) {
    throw new Error('Failed to create Razorpay order');
  }
  
  const razorpayOrder = orderResult.order;

  // Create payment record
  const [payment] = await db
    .insert(payments)
    .values({
      userId,
      courseId,
      batchId: batchId ?? null,
      razorpayOrderId: razorpayOrder.id,
      amount: String(finalAmount),
      currency: 'INR',
      discountAmount: String(discountAmount),
      couponCode: couponCode ?? null,
      status: 'created',
      receiptNumber: receipt,
      userEmail: user?.email ?? null,
      userPhone: user?.phone ?? null,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes
    })
    .returning();

  if (!payment) {
    throw new Error('Failed to create payment record');
  }

  logger.info(`${LOG_PREFIX} Order created`, {
    paymentId: payment.id,
    razorpayOrderId: razorpayOrder.id,
    amount: finalAmount,
  });

  return { payment, razorpayOrder };
}

/**
 * Verify payment signature
 */
export function verifyPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string
): boolean {
  const body = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(body)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(razorpaySignature),
    Buffer.from(expectedSignature)
  );
}

/**
 * Complete payment verification
 */
export async function verifyPayment(
  paymentId: string,
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string
): Promise<Payment | null> {
  // Verify signature
  const isValid = verifyPaymentSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
  if (!isValid) {
    throw new Error('Invalid payment signature');
  }

  // Update payment record
  const [payment] = await db
    .update(payments)
    .set({
      razorpayPaymentId,
      razorpaySignature,
      status: 'authorized',
      updatedAt: new Date(),
    })
    .where(eq(payments.id, paymentId))
    .returning();

  if (!payment) {
    throw new Error('Payment not found');
  }

  logger.info(`${LOG_PREFIX} Payment verified`, {
    paymentId: payment.id,
    razorpayPaymentId,
  });

  return payment;
}

// ==========================================
// Read Operations
// ==========================================

/**
 * Get all payments with filters
 */
export async function getPayments(
  filters: PaymentFilters = {},
  pagination: PaginationParams = {}
): Promise<{ items: any[]; total: number }> {
  const { userId, courseId, status, method, dateFrom, dateTo } = filters;
  const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = pagination;
  const offset = (page - 1) * limit;

  // Build conditions
  const conditions: ReturnType<typeof eq>[] = [];

  if (userId) {
    conditions.push(eq(payments.userId, userId));
  }

  if (courseId) {
    conditions.push(eq(payments.courseId, courseId));
  }

  if (status) {
    conditions.push(eq(payments.status, status));
  }

  if (method) {
    conditions.push(eq(payments.method, method as any));
  }

  if (dateFrom) {
    conditions.push(gte(payments.createdAt, dateFrom));
  }

  if (dateTo) {
    conditions.push(lte(payments.createdAt, dateTo));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // Get count
  const [countResult] = await db
    .select({ count: count() })
    .from(payments)
    .where(whereClause);

  // Get payments with user and course info
  const items = await db
    .select({
      id: payments.id,
      userId: payments.userId,
      courseId: payments.courseId,
      batchId: payments.batchId,
      razorpayOrderId: payments.razorpayOrderId,
      razorpayPaymentId: payments.razorpayPaymentId,
      amount: payments.amount,
      currency: payments.currency,
      discountAmount: payments.discountAmount,
      couponCode: payments.couponCode,
      status: payments.status,
      method: payments.method,
      failureReason: payments.failureReason,
      refundId: payments.refundId,
      refundAmount: payments.refundAmount,
      refundedAt: payments.refundedAt,
      receiptNumber: payments.receiptNumber,
      createdAt: payments.createdAt,
      completedAt: payments.completedAt,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
      course: {
        id: courses.id,
        title: courses.title,
        slug: courses.slug,
      },
    })
    .from(payments)
    .leftJoin(users, eq(payments.userId, users.id))
    .leftJoin(courses, eq(payments.courseId, courses.id))
    .where(whereClause)
    .orderBy(desc(payments.createdAt))
    .limit(limit)
    .offset(offset);

  return {
    items,
    total: countResult?.count ?? 0,
  };
}

/**
 * Get payment by ID
 */
export async function getPaymentById(paymentId: string): Promise<Payment | null> {
  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.id, paymentId));

  return payment ?? null;
}

/**
 * Get payment with details
 */
export async function getPaymentWithDetails(paymentId: string): Promise<any | null> {
  const [payment] = await db
    .select({
      id: payments.id,
      userId: payments.userId,
      courseId: payments.courseId,
      batchId: payments.batchId,
      razorpayOrderId: payments.razorpayOrderId,
      razorpayPaymentId: payments.razorpayPaymentId,
      amount: payments.amount,
      currency: payments.currency,
      discountAmount: payments.discountAmount,
      couponCode: payments.couponCode,
      status: payments.status,
      method: payments.method,
      failureReason: payments.failureReason,
      failureCode: payments.failureCode,
      refundId: payments.refundId,
      refundAmount: payments.refundAmount,
      refundedAt: payments.refundedAt,
      refundReason: payments.refundReason,
      webhookReceivedAt: payments.webhookReceivedAt,
      receiptNumber: payments.receiptNumber,
      userEmail: payments.userEmail,
      userPhone: payments.userPhone,
      createdAt: payments.createdAt,
      updatedAt: payments.updatedAt,
      completedAt: payments.completedAt,
      expiresAt: payments.expiresAt,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
      },
      course: {
        id: courses.id,
        title: courses.title,
        slug: courses.slug,
        type: courses.type,
        price: courses.price,
      },
    })
    .from(payments)
    .leftJoin(users, eq(payments.userId, users.id))
    .leftJoin(courses, eq(payments.courseId, courses.id))
    .where(eq(payments.id, paymentId));

  return payment ?? null;
}

/**
 * Get user's payments
 */
export async function getUserPayments(userId: string): Promise<any[]> {
  const result = await db
    .select({
      id: payments.id,
      amount: payments.amount,
      currency: payments.currency,
      status: payments.status,
      method: payments.method,
      receiptNumber: payments.receiptNumber,
      createdAt: payments.createdAt,
      completedAt: payments.completedAt,
      course: {
        id: courses.id,
        title: courses.title,
        slug: courses.slug,
        coverImageUrl: courses.coverImageUrl,
      },
    })
    .from(payments)
    .leftJoin(courses, eq(payments.courseId, courses.id))
    .where(eq(payments.userId, userId))
    .orderBy(desc(payments.createdAt));

  return result;
}

/**
 * Get payment stats
 */
export async function getPaymentStats(dateFrom?: Date, dateTo?: Date): Promise<{
  totalRevenue: number;
  totalTransactions: number;
  successfulTransactions: number;
  failedTransactions: number;
  refundedAmount: number;
}> {
  const conditions: ReturnType<typeof eq>[] = [];

  if (dateFrom) {
    conditions.push(gte(payments.createdAt, dateFrom));
  }

  if (dateTo) {
    conditions.push(lte(payments.createdAt, dateTo));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [stats] = await db
    .select({
      totalRevenue: sql<number>`COALESCE(SUM(CASE WHEN ${payments.status} = 'captured' THEN CAST(${payments.amount} AS DECIMAL) ELSE 0 END), 0)`,
      totalTransactions: count(),
      successfulTransactions: sql<number>`COUNT(*) FILTER (WHERE ${payments.status} = 'captured')`,
      failedTransactions: sql<number>`COUNT(*) FILTER (WHERE ${payments.status} = 'failed')`,
      refundedAmount: sql<number>`COALESCE(SUM(CASE WHEN ${payments.refundAmount} IS NOT NULL THEN CAST(${payments.refundAmount} AS DECIMAL) ELSE 0 END), 0)`,
    })
    .from(payments)
    .where(whereClause);

  return {
    totalRevenue: stats?.totalRevenue ?? 0,
    totalTransactions: stats?.totalTransactions ?? 0,
    successfulTransactions: stats?.successfulTransactions ?? 0,
    failedTransactions: stats?.failedTransactions ?? 0,
    refundedAmount: stats?.refundedAmount ?? 0,
  };
}

// ==========================================
// Coupon CRUD Operations
// ==========================================

/**
 * Get all coupons
 */
export async function getCoupons(
  filters: { isActive?: boolean; search?: string } = {},
  pagination: PaginationParams = {}
): Promise<{ items: Coupon[]; total: number }> {
  const { isActive, search } = filters;
  const { page = 1, limit = 20 } = pagination;
  const offset = (page - 1) * limit;

  const conditions: ReturnType<typeof eq>[] = [];

  if (isActive !== undefined) {
    conditions.push(eq(coupons.isActive, isActive));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult] = await db
    .select({ count: count() })
    .from(coupons)
    .where(whereClause);

  const items = await db
    .select()
    .from(coupons)
    .where(whereClause)
    .orderBy(desc(coupons.createdAt))
    .limit(limit)
    .offset(offset);

  return {
    items,
    total: countResult?.count ?? 0,
  };
}

/**
 * Get coupon by ID
 */
export async function getCouponById(couponId: string): Promise<Coupon | null> {
  const [coupon] = await db
    .select()
    .from(coupons)
    .where(eq(coupons.id, couponId));

  return coupon ?? null;
}

/**
 * Create a coupon
 */
export async function createCoupon(
  data: Omit<typeof coupons.$inferInsert, 'id' | 'createdAt' | 'updatedAt' | 'usageCount'>,
  actor: Actor
): Promise<Coupon> {
  const [coupon] = await db
    .insert(coupons)
    .values({
      ...data,
      code: data.code.toUpperCase(),
      usageCount: 0,
      createdBy: actor.userId,
    })
    .returning();

  if (!coupon) {
    throw new Error('Failed to create coupon');
  }

  await createAuditLog({
    userId: actor.userId,
    action: 'create',
    resource: 'coupon',
    resourceId: coupon.id,
    description: `Created coupon "${coupon.code}"`,
    newData: coupon,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Coupon created`, { couponId: coupon.id, code: coupon.code });

  return coupon;
}

/**
 * Update a coupon
 */
export async function updateCoupon(
  couponId: string,
  data: Partial<typeof coupons.$inferInsert>,
  actor: Actor
): Promise<Coupon | null> {
  const [existing] = await db
    .select()
    .from(coupons)
    .where(eq(coupons.id, couponId));

  if (!existing) return null;

  const [coupon] = await db
    .update(coupons)
    .set({
      ...data,
      code: data.code ? data.code.toUpperCase() : existing.code,
      updatedAt: new Date(),
    })
    .where(eq(coupons.id, couponId))
    .returning();

  if (!coupon) return null;

  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'coupon',
    resourceId: coupon.id,
    description: `Updated coupon "${coupon.code}"`,
    previousData: existing,
    newData: coupon,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Coupon updated`, { couponId: coupon.id });

  return coupon;
}

/**
 * Delete a coupon
 */
export async function deleteCoupon(couponId: string, actor: Actor): Promise<boolean> {
  const [existing] = await db
    .select()
    .from(coupons)
    .where(eq(coupons.id, couponId));

  if (!existing) return false;

  await db
    .delete(coupons)
    .where(eq(coupons.id, couponId));

  await createAuditLog({
    userId: actor.userId,
    action: 'delete',
    resource: 'coupon',
    resourceId: couponId,
    description: `Deleted coupon "${existing.code}"`,
    previousData: existing,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Coupon deleted`, { couponId });

  return true;
}

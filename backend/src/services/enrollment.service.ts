/**
 * Enrollment Service
 * Business logic for enrollment management
 */

import { db } from '@/config/db';
import { enrollments, courses, batches, users, payments } from '@/db/schema';
import type { Enrollment, NewEnrollment, EnrollmentStatus } from '@/db/schema';
import { eq, and, sql, ilike, desc, asc, count, gte, lte, or } from 'drizzle-orm';
import { logger } from '@/utils/logger';
import { getOrSet, deleteFromCache, invalidateEnrollmentCache, TTL } from '@/utils/cache';
import { createAuditLog } from '@/utils/auditLog';
import { CACHE_KEYS } from '@/config/config';

const LOG_PREFIX = '[EnrollmentService]';

// Types
export interface EnrollmentFilters {
  userId?: string;
  courseId?: string;
  batchId?: string;
  status?: EnrollmentStatus;
  search?: string;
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

// ==========================================
// Read Operations
// ==========================================

/**
 * Get all enrollments with filters
 */
export async function getEnrollments(
  filters: EnrollmentFilters = {},
  pagination: PaginationParams = {}
): Promise<{ items: any[]; total: number }> {
  const { userId, courseId, batchId, status, search } = filters;
  const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = pagination;
  const offset = (page - 1) * limit;

  // Build conditions
  const conditions: ReturnType<typeof eq>[] = [];

  if (userId) {
    conditions.push(eq(enrollments.userId, userId));
  }

  if (courseId) {
    conditions.push(eq(enrollments.courseId, courseId));
  }

  if (batchId) {
    conditions.push(eq(enrollments.batchId, batchId));
  }

  if (status) {
    conditions.push(eq(enrollments.status, status));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // Get count
  const [countResult] = await db
    .select({ count: count() })
    .from(enrollments)
    .where(whereClause);

  // Get enrollments with user and course info
  const items = await db
    .select({
      id: enrollments.id,
      userId: enrollments.userId,
      courseId: enrollments.courseId,
      batchId: enrollments.batchId,
      paymentId: enrollments.paymentId,
      status: enrollments.status,
      expiresAt: enrollments.expiresAt,
      accessGrantedAt: enrollments.accessGrantedAt,
      createdAt: enrollments.createdAt,
      updatedAt: enrollments.updatedAt,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
        avatarUrl: users.avatarUrl,
      },
      course: {
        id: courses.id,
        title: courses.title,
        slug: courses.slug,
        coverImageUrl: courses.coverImageUrl,
        type: courses.type,
      },
    })
    .from(enrollments)
    .leftJoin(users, eq(enrollments.userId, users.id))
    .leftJoin(courses, eq(enrollments.courseId, courses.id))
    .where(whereClause)
    .orderBy(desc(enrollments.createdAt))
    .limit(limit)
    .offset(offset);

  return {
    items,
    total: countResult?.count ?? 0,
  };
}

/**
 * Get user's enrollments
 */
export async function getUserEnrollments(userId: string): Promise<any[]> {
  return getOrSet(
    CACHE_KEYS.ENROLLMENT,
    `user:${userId}`,
    async () => {
      const result = await db
        .select({
          id: enrollments.id,
          status: enrollments.status,
          expiresAt: enrollments.expiresAt,
          accessGrantedAt: enrollments.accessGrantedAt,
          createdAt: enrollments.createdAt,
          course: {
            id: courses.id,
            title: courses.title,
            slug: courses.slug,
            coverImageUrl: courses.coverImageUrl,
            thumbnailUrl: courses.thumbnailUrl,
            type: courses.type,
            status: courses.status,
            totalLessons: courses.totalLessons,
            totalDurationMinutes: courses.totalDurationMinutes,
          },
          batch: {
            id: batches.id,
            title: batches.title,
            startDate: batches.startDate,
            endDate: batches.endDate,
            status: batches.status,
            classTime: batches.classTime,
            classDays: batches.classDays,
          },
        })
        .from(enrollments)
        .leftJoin(courses, eq(enrollments.courseId, courses.id))
        .leftJoin(batches, eq(enrollments.batchId, batches.id))
        .where(eq(enrollments.userId, userId))
        .orderBy(desc(enrollments.createdAt));

      return result;
    },
    TTL.SHORT
  );
}

/**
 * Get enrollment by ID
 */
export async function getEnrollmentById(enrollmentId: string): Promise<Enrollment | null> {
  const [enrollment] = await db
    .select()
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId));

  return enrollment ?? null;
}

/**
 * Get enrollment with details
 */
export async function getEnrollmentWithDetails(enrollmentId: string): Promise<any | null> {
  const [enrollment] = await db
    .select({
      id: enrollments.id,
      userId: enrollments.userId,
      courseId: enrollments.courseId,
      batchId: enrollments.batchId,
      paymentId: enrollments.paymentId,
      status: enrollments.status,
      expiresAt: enrollments.expiresAt,
      accessGrantedAt: enrollments.accessGrantedAt,
      createdAt: enrollments.createdAt,
      updatedAt: enrollments.updatedAt,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
        avatarUrl: users.avatarUrl,
      },
      course: {
        id: courses.id,
        title: courses.title,
        slug: courses.slug,
        type: courses.type,
        price: courses.price,
        coverImageUrl: courses.coverImageUrl,
      },
      batch: {
        id: batches.id,
        title: batches.title,
        startDate: batches.startDate,
        endDate: batches.endDate,
        status: batches.status,
      },
    })
    .from(enrollments)
    .leftJoin(users, eq(enrollments.userId, users.id))
    .leftJoin(courses, eq(enrollments.courseId, courses.id))
    .leftJoin(batches, eq(enrollments.batchId, batches.id))
    .where(eq(enrollments.id, enrollmentId));

  if (!enrollment) return null;

  // Get payment info if exists
  let paymentInfo = null;
  if (enrollment.paymentId) {
    const [payment] = await db
      .select({
        id: payments.id,
        amount: payments.amount,
        currency: payments.currency,
        status: payments.status,
        method: payments.method,
        receiptNumber: payments.receiptNumber,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .where(eq(payments.id, enrollment.paymentId));
    paymentInfo = payment;
  }

  return {
    ...enrollment,
    payment: paymentInfo,
  };
}

/**
 * Check if user is enrolled in a course
 */
export async function isUserEnrolled(userId: string, courseId: string): Promise<boolean> {
  const [enrollment] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.userId, userId),
        eq(enrollments.courseId, courseId),
        eq(enrollments.status, 'active')
      )
    );

  return !!enrollment;
}

/**
 * Get user's enrollment for a course
 */
export async function getUserEnrollmentForCourse(userId: string, courseId: string): Promise<Enrollment | null> {
  const [enrollment] = await db
    .select()
    .from(enrollments)
    .where(
      and(
        eq(enrollments.userId, userId),
        eq(enrollments.courseId, courseId)
      )
    );

  return enrollment ?? null;
}

/**
 * Get course enrollments stats
 */
export async function getCourseEnrollmentStats(courseId: string): Promise<{
  total: number;
  active: number;
  expired: number;
  cancelled: number;
  refunded: number;
}> {
  const [stats] = await db
    .select({
      total: count(),
      active: sql<number>`COUNT(*) FILTER (WHERE ${enrollments.status} = 'active')`,
      expired: sql<number>`COUNT(*) FILTER (WHERE ${enrollments.status} = 'expired')`,
      cancelled: sql<number>`COUNT(*) FILTER (WHERE ${enrollments.status} = 'cancelled')`,
      refunded: sql<number>`COUNT(*) FILTER (WHERE ${enrollments.status} = 'refunded')`,
    })
    .from(enrollments)
    .where(eq(enrollments.courseId, courseId));

  return {
    total: stats?.total ?? 0,
    active: stats?.active ?? 0,
    expired: stats?.expired ?? 0,
    cancelled: stats?.cancelled ?? 0,
    refunded: stats?.refunded ?? 0,
  };
}

// ==========================================
// Write Operations
// ==========================================

/**
 * Create a manual enrollment (admin only, free enrollment)
 */
export async function createManualEnrollment(
  data: {
    userId: string;
    courseId: string;
    batchId?: string;
    expiresAt?: Date;
  },
  actor: Actor
): Promise<Enrollment> {
  // Check if already enrolled
  const existing = await getUserEnrollmentForCourse(data.userId, data.courseId);
  if (existing) {
    throw new Error('User is already enrolled in this course');
  }

  const [enrollment] = await db
    .insert(enrollments)
    .values({
      userId: data.userId,
      courseId: data.courseId,
      batchId: data.batchId ?? null,
      status: 'active',
      expiresAt: data.expiresAt ?? null,
      accessGrantedAt: new Date(),
    })
    .returning();

  if (!enrollment) {
    throw new Error('Failed to create enrollment');
  }

  // Create audit log
  await createAuditLog({
    userId: actor.userId,
    action: 'create',
    resource: 'enrollment',
    resourceId: enrollment.id,
    description: `Created manual enrollment for user ${data.userId} in course ${data.courseId}`,
    newData: enrollment,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  // Invalidate cache
  await deleteFromCache(CACHE_KEYS.ENROLLMENT, `user:${data.userId}`);

  logger.info(`${LOG_PREFIX} Manual enrollment created`, { enrollmentId: enrollment.id });

  return enrollment;
}

/**
 * Update enrollment status
 */
export async function updateEnrollmentStatus(
  enrollmentId: string,
  status: EnrollmentStatus,
  actor: Actor
): Promise<Enrollment | null> {
  const [existing] = await db
    .select()
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId));

  if (!existing) return null;

  const [enrollment] = await db
    .update(enrollments)
    .set({
      status,
      updatedAt: new Date(),
    })
    .where(eq(enrollments.id, enrollmentId))
    .returning();

  if (!enrollment) return null;

  // Create audit log
  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'enrollment',
    resourceId: enrollment.id,
    description: `Updated enrollment status from "${existing.status}" to "${status}"`,
    previousData: { status: existing.status },
    newData: { status },
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  // Invalidate cache
  await deleteFromCache(CACHE_KEYS.ENROLLMENT, `user:${enrollment.userId}`);

  logger.info(`${LOG_PREFIX} Enrollment status updated`, { enrollmentId, status });

  return enrollment;
}

/**
 * Extend enrollment expiry
 */
export async function extendEnrollment(
  enrollmentId: string,
  newExpiresAt: Date,
  actor: Actor
): Promise<Enrollment | null> {
  const [existing] = await db
    .select()
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId));

  if (!existing) return null;

  const [enrollment] = await db
    .update(enrollments)
    .set({
      expiresAt: newExpiresAt,
      status: 'active', // Reactivate if expired
      updatedAt: new Date(),
    })
    .where(eq(enrollments.id, enrollmentId))
    .returning();

  if (!enrollment) return null;

  // Create audit log
  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'enrollment',
    resourceId: enrollment.id,
    description: `Extended enrollment expiry to ${newExpiresAt.toISOString()}`,
    previousData: { expiresAt: existing.expiresAt },
    newData: { expiresAt: newExpiresAt },
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  // Invalidate cache
  await deleteFromCache(CACHE_KEYS.ENROLLMENT, `user:${enrollment.userId}`);

  logger.info(`${LOG_PREFIX} Enrollment extended`, { enrollmentId, newExpiresAt });

  return enrollment;
}

/**
 * Cancel enrollment
 */
export async function cancelEnrollment(
  enrollmentId: string,
  actor: Actor
): Promise<Enrollment | null> {
  return updateEnrollmentStatus(enrollmentId, 'cancelled', actor);
}

/**
 * Delete enrollment (admin only)
 */
export async function deleteEnrollment(
  enrollmentId: string,
  actor: Actor
): Promise<boolean> {
  const [existing] = await db
    .select()
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId));

  if (!existing) return false;

  await db
    .delete(enrollments)
    .where(eq(enrollments.id, enrollmentId));

  // Create audit log
  await createAuditLog({
    userId: actor.userId,
    action: 'delete',
    resource: 'enrollment',
    resourceId: enrollmentId,
    description: `Deleted enrollment for user ${existing.userId} in course ${existing.courseId}`,
    previousData: existing,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  // Invalidate cache
  await deleteFromCache(CACHE_KEYS.ENROLLMENT, `user:${existing.userId}`);

  logger.info(`${LOG_PREFIX} Enrollment deleted`, { enrollmentId });

  return true;
}

/**
 * Get expiring enrollments
 */
export async function getExpiringEnrollments(days: number = 7): Promise<Enrollment[]> {
  const now = new Date();
  const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

  const result = await db
    .select()
    .from(enrollments)
    .where(
      and(
        eq(enrollments.status, 'active'),
        gte(enrollments.expiresAt, now),
        lte(enrollments.expiresAt, futureDate)
      )
    );

  return result;
}

/**
 * Expire enrollments
 */
export async function expireEnrollments(): Promise<number> {
  const now = new Date();

  const result = await db
    .update(enrollments)
    .set({
      status: 'expired',
      updatedAt: now,
    })
    .where(
      and(
        eq(enrollments.status, 'active'),
        lte(enrollments.expiresAt, now)
      )
    )
    .returning({ id: enrollments.id, userId: enrollments.userId });

  // Invalidate cache for affected users
  for (const enrollment of result) {
    await deleteFromCache(CACHE_KEYS.ENROLLMENT, `user:${enrollment.userId}`);
  }

  logger.info(`${LOG_PREFIX} Expired ${result.length} enrollments`);

  return result.length;
}

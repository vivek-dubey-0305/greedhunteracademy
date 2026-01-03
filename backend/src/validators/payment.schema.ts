/**
 * Payment Validators
 * Zod schemas for payment validation
 */

import { z } from 'zod';

// NOTE: Use centralized validateBody from validate.middleware.ts instead

// ==========================================
// Payment Schemas
// ==========================================

/**
 * Create order schema
 */
export const createOrderSchema = z.object({
  courseId: z
    .string()
    .uuid({ message: 'Invalid course ID' }),
  batchId: z
    .string()
    .uuid({ message: 'Invalid batch ID' })
    .optional(),
  couponCode: z
    .string()
    .max(50, 'Coupon code too long')
    .optional(),
});

/**
 * Verify payment schema
 */
export const verifyPaymentSchema = z.object({
  paymentId: z
    .string()
    .uuid({ message: 'Invalid payment ID' }),
  razorpayOrderId: z
    .string()
    .min(1, 'Razorpay order ID is required'),
  razorpayPaymentId: z
    .string()
    .min(1, 'Razorpay payment ID is required'),
  razorpaySignature: z
    .string()
    .min(1, 'Signature is required'),
});

/**
 * Check coupon schema
 */
export const checkCouponSchema = z.object({
  code: z
    .string()
    .min(1, 'Coupon code is required')
    .max(50, 'Coupon code too long'),
  courseId: z
    .string()
    .uuid({ message: 'Invalid course ID' }),
  amount: z
    .number()
    .positive('Amount must be positive'),
});

// Types
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type CheckCouponInput = z.infer<typeof checkCouponSchema>;

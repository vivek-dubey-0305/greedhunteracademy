/**
 * Payment Routes
 * Payment management endpoints
 */

import { Router } from 'express';
import * as paymentController from '../controllers/payment.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { createOrderSchema, verifyPaymentSchema, checkCouponSchema } from '../validators/payment.schema';
import { idParamSchema, paginationSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Payment filters schema
const paymentFiltersSchema = paginationSchema.extend({
  userId: z.string().uuid().optional(),
  courseId: z.string().uuid().optional(),
  status: z.enum(['created', 'pending', 'authorized', 'captured', 'failed', 'refunded', 'expired']).optional(),
  method: z.enum(['razorpay', 'upi', 'card', 'netbanking', 'wallet', 'emi']).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
});

// Refund schema
const refundSchema = z.object({
  amount: z.number().positive().optional(),
  reason: z.string().min(1, 'Reason is required').max(500),
});

// Coupon filters schema
const couponFiltersSchema = paginationSchema.extend({
  isActive: z.string().optional(),
  search: z.string().optional(),
});

// Create coupon schema
const createCouponSchema = z.object({
  code: z.string().min(3).max(50),
  description: z.string().max(255).optional(),
  type: z.enum(['percentage', 'fixed']),
  value: z.number().positive(),
  minPurchaseAmount: z.number().positive().optional(),
  maxDiscountAmount: z.number().positive().optional(),
  usageLimit: z.number().int().positive().optional(),
  perUserLimit: z.number().int().positive().default(1),
  courseId: z.string().uuid().optional(),
  isActive: z.boolean().default(true),
  startsAt: z.string().refine((val) => !isNaN(Date.parse(val)), 'Invalid date').optional(),
  expiresAt: z.string().refine((val) => !isNaN(Date.parse(val)), 'Invalid date').optional(),
});

// Update coupon schema
const updateCouponSchema = createCouponSchema.partial();

// User routes
router.post('/order', authenticate, validateBody(createOrderSchema), paymentController.createOrder);
router.post('/verify', authenticate, validateBody(verifyPaymentSchema), paymentController.verifyPayment);
router.post('/check-coupon', authenticate, validateBody(checkCouponSchema), paymentController.checkCoupon);
router.get('/my', authenticate, paymentController.getMyPayments);

// Admin routes
router.get('/', authenticate, requireAdmin, validateQuery(paymentFiltersSchema), paymentController.getPayments);
router.get('/stats', authenticate, requireAdmin, paymentController.getPaymentStats);
router.get('/:id', authenticate, requireAdmin, validateParams(idParamSchema), paymentController.getPaymentById);
router.post('/:id/refund', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(refundSchema), paymentController.processRefund);

// Coupon admin routes
router.get('/coupons', authenticate, requireAdmin, validateQuery(couponFiltersSchema), paymentController.getCoupons);
router.get('/coupons/:id', authenticate, requireAdmin, validateParams(idParamSchema), paymentController.getCouponById);
router.post('/coupons', authenticate, requireAdmin, validateBody(createCouponSchema), paymentController.createCoupon);
router.put('/coupons/:id', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(updateCouponSchema), paymentController.updateCoupon);
router.delete('/coupons/:id', authenticate, requireAdmin, validateParams(idParamSchema), paymentController.deleteCoupon);

export default router;

/**
 * Coupon Routes
 * Coupon management endpoints (separate from payment routes for clarity)
 */

import { Router } from 'express';
import * as paymentController from '../controllers/payment.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { idParamSchema, paginationSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Validate coupon schema
const validateCouponSchema = z.object({
  code: z.string().min(1),
  courseId: z.string().uuid().optional(),
});

// Coupon filters schema
const couponFiltersSchema = paginationSchema.extend({
  code: z.string().optional(),
  isActive: z.enum(['true', 'false']).optional(),
  courseId: z.string().uuid().optional(),
  search: z.string().optional(),
});

// Create coupon schema
const createCouponSchema = z.object({
  code: z.string().min(3, 'Code must be at least 3 characters').max(50),
  description: z.string().optional(),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().positive(),
  maxUses: z.number().int().positive().optional(),
  maxUsesPerUser: z.number().int().positive().optional(),
  minPurchaseAmount: z.number().positive().optional(),
  courseId: z.string().uuid().optional(),
  expiresAt: z.string().datetime().optional(),
  isActive: z.boolean().optional(),
});

// Update coupon schema
const updateCouponSchema = createCouponSchema.partial();

// Public route - validate coupon
router.post('/validate', authenticate, validateBody(validateCouponSchema), paymentController.checkCoupon);

// Admin routes
router.get('/', authenticate, requireAdmin, validateQuery(couponFiltersSchema), paymentController.getCoupons);
router.get('/:id', authenticate, requireAdmin, validateParams(idParamSchema), paymentController.getCouponById);
router.post('/', authenticate, requireAdmin, validateBody(createCouponSchema), paymentController.createCoupon);
router.put('/:id', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(updateCouponSchema), paymentController.updateCoupon);
router.delete('/:id', authenticate, requireAdmin, validateParams(idParamSchema), paymentController.deleteCoupon);

export default router;

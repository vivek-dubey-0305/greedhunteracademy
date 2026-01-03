/**
 * Review Routes
 * Course review management endpoints
 */

import { Router } from 'express';
import * as reviewController from '../controllers/review.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { idParamSchema, paginationSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Course ID param schema
const courseIdParamSchema = z.object({
  courseId: z.string().uuid(),
});

// Review filters schema
const reviewFiltersSchema = paginationSchema.extend({
  userId: z.string().uuid().optional(),
  courseId: z.string().uuid().optional(),
  rating: z.string().regex(/^[1-5]$/).optional(),
  isVerified: z.enum(['true', 'false']).optional(),
  search: z.string().optional(),
});

// Create review schema
const createReviewSchema = z.object({
  courseId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(10, 'Comment must be at least 10 characters'),
});

// Update review schema
const updateReviewSchema = z.object({
  rating: z.number().int().min(1).max(5).optional(),
  comment: z.string().min(10).optional(),
});

// Reply schema
const replySchema = z.object({
  comment: z.string().min(1, 'Reply is required'),
});

// Public routes
router.get('/course/:courseId', validateParams(courseIdParamSchema), reviewController.getCourseReviews);
router.get('/:id', validateParams(idParamSchema), reviewController.getReviewById);

// User routes
router.get('/my', authenticate, reviewController.getMyReviews);
router.post('/', authenticate, validateBody(createReviewSchema), reviewController.createReview);
router.post('/:id/reply', authenticate, validateParams(idParamSchema), validateBody(replySchema), reviewController.replyToReview);
router.put('/:id', authenticate, validateParams(idParamSchema), validateBody(updateReviewSchema), reviewController.updateReview);
router.delete('/:id', authenticate, validateParams(idParamSchema), reviewController.deleteReview);

// Admin routes
router.get('/', authenticate, requireAdmin, validateQuery(reviewFiltersSchema), reviewController.getReviews);
router.get('/admin/stats', authenticate, requireAdmin, reviewController.getReviewStats);
router.delete('/admin/:id', authenticate, requireAdmin, validateParams(idParamSchema), reviewController.adminDeleteReview);

export default router;

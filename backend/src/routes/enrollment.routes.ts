/**
 * Enrollment Routes
 * Enrollment management endpoints
 */

import { Router } from 'express';
import * as enrollmentController from '../controllers/enrollment.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { idParamSchema, paginationSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Enrollment filters schema
const enrollmentFiltersSchema = paginationSchema.extend({
  userId: z.string().uuid().optional(),
  courseId: z.string().uuid().optional(),
  batchId: z.string().uuid().optional(),
  status: z.enum(['active', 'expired', 'cancelled', 'refunded']).optional(),
  search: z.string().optional(),
});

// Create manual enrollment schema
const createManualEnrollmentSchema = z.object({
  userId: z.string().uuid({ message: 'Invalid user ID' }),
  courseId: z.string().uuid({ message: 'Invalid course ID' }),
  batchId: z.string().uuid({ message: 'Invalid batch ID' }).optional(),
  expiresAt: z.string().refine((val) => !isNaN(Date.parse(val)), 'Invalid date').optional(),
});

// Update enrollment status schema
const updateEnrollmentStatusSchema = z.object({
  status: z.enum(['active', 'expired', 'cancelled', 'refunded'], {
    message: 'Invalid status',
  }),
});

// Extend enrollment schema
const extendEnrollmentSchema = z.object({
  expiresAt: z.string().refine((val) => !isNaN(Date.parse(val)), 'Invalid date'),
});

// Course ID param schema
const courseIdParamSchema = z.object({
  courseId: z.string().uuid(),
});

// User ID param schema
const userIdParamSchema = z.object({
  userId: z.string().uuid(),
});

// User routes
router.get('/my', authenticate, enrollmentController.getMyEnrollments);
router.get('/check/:courseId', authenticate, validateParams(courseIdParamSchema), enrollmentController.checkEnrollment);

// Admin routes
router.get('/', authenticate, requireAdmin, validateQuery(enrollmentFiltersSchema), enrollmentController.getEnrollments);
router.get('/:id', authenticate, requireAdmin, validateParams(idParamSchema), enrollmentController.getEnrollmentById);
router.get('/user/:userId', authenticate, requireAdmin, validateParams(userIdParamSchema), enrollmentController.getUserEnrollments);
router.get('/course/:courseId/stats', authenticate, requireAdmin, validateParams(courseIdParamSchema), enrollmentController.getCourseEnrollmentStats);
router.post('/', authenticate, requireAdmin, validateBody(createManualEnrollmentSchema), enrollmentController.createManualEnrollment);
router.patch('/:id/status', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(updateEnrollmentStatusSchema), enrollmentController.updateEnrollmentStatus);
router.patch('/:id/extend', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(extendEnrollmentSchema), enrollmentController.extendEnrollment);
router.patch('/:id/cancel', authenticate, requireAdmin, validateParams(idParamSchema), enrollmentController.cancelEnrollment);
router.delete('/:id', authenticate, requireAdmin, validateParams(idParamSchema), enrollmentController.deleteEnrollment);

export default router;

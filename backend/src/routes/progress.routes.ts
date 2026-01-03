/**
 * Progress Routes
 * User learning progress endpoints
 */

import { Router } from 'express';
import * as progressController from '../controllers/progress.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { z } from 'zod';

const router = Router();

// Enrollment ID param schema
const enrollmentIdParamSchema = z.object({
  enrollmentId: z.string().uuid(),
});

// Submodule param schema
const submoduleParamSchema = z.object({
  enrollmentId: z.string().uuid(),
  submoduleId: z.string().uuid(),
});

// Course ID param schema
const courseIdParamSchema = z.object({
  courseId: z.string().uuid(),
});

// User ID param schema
const userIdParamSchema = z.object({
  userId: z.string().uuid(),
});

// Update progress schema
const updateProgressSchema = z.object({
  progressPercentage: z.number().min(0).max(100),
});

// Limit query schema
const limitQuerySchema = z.object({
  limit: z.string().regex(/^\d+$/).optional(),
});

// User routes
router.get('/my', authenticate, progressController.getMyProgress);
router.get('/enrollment/:enrollmentId', authenticate, validateParams(enrollmentIdParamSchema), progressController.getEnrollmentProgress);
router.post('/enrollment/:enrollmentId/submodule/:submoduleId/complete', authenticate, validateParams(submoduleParamSchema), progressController.markSubmoduleComplete);
router.post('/enrollment/:enrollmentId/submodule/:submoduleId/incomplete', authenticate, validateParams(submoduleParamSchema), progressController.markSubmoduleIncomplete);
router.patch('/enrollment/:enrollmentId/submodule/:submoduleId', authenticate, validateParams(submoduleParamSchema), validateBody(updateProgressSchema), progressController.updateSubmoduleProgress);

// Public/authenticated routes
router.get('/leaderboard/:courseId', authenticate, validateParams(courseIdParamSchema), validateQuery(limitQuerySchema), progressController.getCourseLeaderboard);

// Admin routes
router.get('/admin/stats', authenticate, requireAdmin, progressController.getProgressStats);
router.get('/admin/user/:userId', authenticate, requireAdmin, validateParams(userIdParamSchema), progressController.getUserProgress);
router.delete('/admin/enrollment/:enrollmentId/reset', authenticate, requireAdmin, validateParams(enrollmentIdParamSchema), progressController.resetEnrollmentProgress);

export default router;

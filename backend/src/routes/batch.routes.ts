/**
 * Batch Routes
 * Batch management endpoints
 */

import { Router } from 'express';
import * as batchController from '../controllers/batch.controller';
import { authenticate, requireAdmin, requireAdminOrInstructor } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { createBatchSchema, updateBatchSchema, updateBatchStatusSchema, updateMeetLinkSchema, lockBatchSchema } from '../validators/batch.schema';
import { idParamSchema, paginationSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Batch filters schema
const batchFiltersSchema = paginationSchema.extend({
  courseId: z.string().uuid().optional(),
  instructorId: z.string().uuid().optional(),
  status: z.enum(['upcoming', 'ongoing', 'completed', 'cancelled']).optional(),
  isLocked: z.string().optional(),
  search: z.string().optional(),
});

// Course ID param schema
const courseIdParamSchema = z.object({
  courseId: z.string().uuid(),
});

// Public routes
router.get('/upcoming', batchController.getUpcomingBatches);
router.get('/course/:courseId', validateParams(courseIdParamSchema), batchController.getBatchesByCourse);
router.get('/:id', validateParams(idParamSchema), batchController.getBatchById);
router.get('/:id/seats', validateParams(idParamSchema), batchController.getBatchSeats);
router.get('/:id/join-class', validateParams(idParamSchema), batchController.joinClass);

// Protected user routes
router.get('/:id/meet-link', authenticate, validateParams(idParamSchema), batchController.getMeetLink);

// Admin/Instructor routes
router.get('/', authenticate, requireAdminOrInstructor, validateQuery(batchFiltersSchema), batchController.getBatches);
router.post('/', authenticate, requireAdminOrInstructor, validateBody(createBatchSchema), batchController.createBatch);
router.put('/:id', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), validateBody(updateBatchSchema), batchController.updateBatch);
router.patch('/:id/status', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), validateBody(updateBatchStatusSchema), batchController.updateBatchStatus);
router.patch('/:id/meet-link', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), validateBody(updateMeetLinkSchema), batchController.updateMeetLink);

// Admin only routes
router.patch('/:id/lock', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(lockBatchSchema), batchController.lockBatch);
router.patch('/:id/unlock', authenticate, requireAdmin, validateParams(idParamSchema), batchController.unlockBatch);
router.delete('/:id', authenticate, requireAdmin, validateParams(idParamSchema), batchController.deleteBatch);

export default router;

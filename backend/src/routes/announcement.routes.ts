/**
 * Announcement Routes
 * Announcement management endpoints
 */

import { Router } from 'express';
import * as announcementController from '../controllers/announcement.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { idParamSchema, paginationSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Announcement filters schema
const announcementFiltersSchema = paginationSchema.extend({
  courseId: z.string().uuid().optional(),
  batchId: z.string().uuid().optional(),
  type: z.enum(['general', 'course', 'batch', 'maintenance', 'update']).optional(),
});

// Admin filters schema
const adminFiltersSchema = announcementFiltersSchema.extend({
  adminId: z.string().uuid().optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  isActive: z.enum(['true', 'false']).optional(),
  isPinned: z.enum(['true', 'false']).optional(),
  search: z.string().optional(),
});

// Create announcement schema
const createAnnouncementSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  content: z.string().min(1, 'Content is required'),
  excerpt: z.string().max(500).optional(),
  type: z.enum(['general', 'course', 'batch', 'maintenance', 'update']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  courseId: z.string().uuid().optional(),
  batchId: z.string().uuid().optional(),
  isActive: z.boolean().optional(),
  isPinned: z.boolean().optional(),
  publishAt: z.string().datetime().optional(),
  expiresAt: z.string().datetime().optional(),
});

// Update announcement schema
const updateAnnouncementSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  content: z.string().min(1).optional(),
  excerpt: z.string().max(500).optional().nullable(),
  type: z.enum(['general', 'course', 'batch', 'maintenance', 'update']).optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  courseId: z.string().uuid().optional().nullable(),
  batchId: z.string().uuid().optional().nullable(),
  publishAt: z.string().datetime().optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
});

// Toggle active schema
const toggleActiveSchema = z.object({
  isActive: z.boolean(),
});

// Toggle pinned schema
const togglePinnedSchema = z.object({
  isPinned: z.boolean(),
});

// Public routes (authenticated users)
router.get('/public', authenticate, validateQuery(announcementFiltersSchema), announcementController.getPublicAnnouncements);
router.get('/my', authenticate, announcementController.getMyAnnouncements);
router.get('/:id', authenticate, validateParams(idParamSchema), announcementController.getAnnouncementById);

// Admin routes
router.get('/', authenticate, requireAdmin, validateQuery(adminFiltersSchema), announcementController.getAnnouncements);
router.get('/admin/stats', authenticate, requireAdmin, announcementController.getAnnouncementStats);
router.post('/', authenticate, requireAdmin, validateBody(createAnnouncementSchema), announcementController.createAnnouncement);
router.put('/:id', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(updateAnnouncementSchema), announcementController.updateAnnouncement);
router.patch('/:id/active', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(toggleActiveSchema), announcementController.toggleActive);
router.patch('/:id/pin', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(togglePinnedSchema), announcementController.togglePinned);
router.delete('/:id', authenticate, requireAdmin, validateParams(idParamSchema), announcementController.deleteAnnouncement);

export default router;

/**
 * Notification Routes
 * Notification management endpoints
 */

import { Router } from 'express';
import * as notificationController from '../controllers/notification.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { idParamSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Query schema
const notificationQuerySchema = z.object({
  isRead: z.string().optional(),
  limit: z.string().optional(),
  offset: z.string().optional(),
});

// Send notification schema
const sendNotificationSchema = z.object({
  userId: z.string().uuid(),
  type: z.enum(['email', 'inapp', 'push', 'sms']),
  category: z.enum(['enrollment', 'payment', 'class_reminder', 'reminder', 'announcement', 'ticket', 'community', 'marketing', 'support', 'system']).default('system'),
  title: z.string().max(255).optional(),
  message: z.string().min(1),
  actionUrl: z.string().url().optional(),
  data: z.record(z.string(), z.any()).optional(),
});

// Bulk notification schema
const bulkNotificationSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1),
  type: z.enum(['email', 'inapp', 'push', 'sms']),
  category: z.enum(['enrollment', 'payment', 'class_reminder', 'reminder', 'announcement', 'ticket', 'community', 'marketing', 'support', 'system']).default('system'),
  title: z.string().max(255).optional(),
  message: z.string().min(1),
  actionUrl: z.string().url().optional(),
  data: z.record(z.string(), z.any()).optional(),
});

// Broadcast notification schema
const broadcastNotificationSchema = z.object({
  type: z.enum(['email', 'inapp', 'push', 'sms']),
  category: z.enum(['enrollment', 'payment', 'class_reminder', 'reminder', 'announcement', 'ticket', 'community', 'marketing', 'support', 'system']).default('system'),
  title: z.string().max(255).optional(),
  message: z.string().min(1),
  actionUrl: z.string().url().optional(),
  data: z.record(z.string(), z.any()).optional(),
});

// Template schema
const createTemplateSchema = z.object({
  key: z.string().min(1).max(100),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  channel: z.enum(['email', 'push', 'inapp', 'sms']),
  subject: z.string().max(255).optional(),
  body: z.string().min(1),
  htmlBody: z.string().optional(),
  variables: z.array(z.string()).optional(),
  isActive: z.boolean().default(true),
});

const updateTemplateSchema = createTemplateSchema.partial();

// User routes
router.get('/my', authenticate, validateQuery(notificationQuerySchema), notificationController.getMyNotifications);
router.get('/unread-count', authenticate, notificationController.getUnreadCount);
router.patch('/:id/read', authenticate, validateParams(idParamSchema), notificationController.markAsRead);
router.patch('/read-all', authenticate, notificationController.markAllAsRead);
router.delete('/:id', authenticate, validateParams(idParamSchema), notificationController.deleteNotification);
router.delete('/all', authenticate, notificationController.deleteAllNotifications);

// Admin routes
router.post('/send', authenticate, requireAdmin, validateBody(sendNotificationSchema), notificationController.sendNotification);
router.post('/send-bulk', authenticate, requireAdmin, validateBody(bulkNotificationSchema), notificationController.sendBulkNotification);
router.post('/broadcast', authenticate, requireAdmin, validateBody(broadcastNotificationSchema), notificationController.sendNotificationToAll);

// Template routes (admin only)
router.get('/templates', authenticate, requireAdmin, notificationController.getTemplates);
router.get('/templates/:id', authenticate, requireAdmin, validateParams(idParamSchema), notificationController.getTemplateById);
router.post('/templates', authenticate, requireAdmin, validateBody(createTemplateSchema), notificationController.createTemplate);
router.put('/templates/:id', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(updateTemplateSchema), notificationController.updateTemplate);
router.delete('/templates/:id', authenticate, requireAdmin, validateParams(idParamSchema), notificationController.deleteTemplate);

export default router;

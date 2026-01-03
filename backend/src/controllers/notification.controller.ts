/**
 * Notification Controller
 * HTTP handlers for notification endpoints
 */

import type { Request, Response } from 'express';
import * as notificationService from '@/services/notification.service';
import { successResponse, errorResponse } from '@/utils/response';
import { logger } from '@/utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[NotificationController]';

// ==========================================
// User Endpoints
// ==========================================

/**
 * Get current user's notifications
 */
export async function getMyNotifications(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const isRead = req.query.isRead === 'true' ? true : req.query.isRead === 'false' ? false : undefined;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;

    const notifications = await notificationService.getUserNotifications(userId, { isRead, limit, offset });
    const unreadCount = await notificationService.getUnreadCount(userId);

    successResponse(res, 'Notifications retrieved', { notifications, unreadCount });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get my notifications error`, { error });
    errorResponse(res, 'Failed to get notifications', 500);
  }
}

/**
 * Get unread count
 */
export async function getUnreadCount(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const count = await notificationService.getUnreadCount(userId);

    successResponse(res, 'Unread count retrieved', { count });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get unread count error`, { error });
    errorResponse(res, 'Failed to get unread count', 500);
  }
}

/**
 * Mark notification as read
 */
export async function markAsRead(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const userId = req.user!.userId;

    const notification = await notificationService.markAsRead(id, userId);

    if (!notification) {
      errorResponse(res, 'Notification not found', 404);
      return;
    }

    successResponse(res, 'Notification marked as read', { notification });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Mark as read error`, { error });
    errorResponse(res, 'Failed to mark notification as read', 500);
  }
}

/**
 * Mark all notifications as read
 */
export async function markAllAsRead(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const count = await notificationService.markAllAsRead(userId);

    successResponse(res, 'All notifications marked as read', { count });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Mark all as read error`, { error });
    errorResponse(res, 'Failed to mark notifications as read', 500);
  }
}

/**
 * Delete a notification
 */
export async function deleteNotification(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const userId = req.user!.userId;

    const deleted = await notificationService.deleteNotification(id, userId);

    if (!deleted) {
      errorResponse(res, 'Notification not found', 404);
      return;
    }

    successResponse(res, 'Notification deleted');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete notification error`, { error });
    errorResponse(res, 'Failed to delete notification', 500);
  }
}

/**
 * Delete all notifications
 */
export async function deleteAllNotifications(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const count = await notificationService.deleteAllNotifications(userId);

    successResponse(res, 'All notifications deleted', { count });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete all notifications error`, { error });
    errorResponse(res, 'Failed to delete notifications', 500);
  }
}

// ==========================================
// Admin Endpoints
// ==========================================

/**
 * Send notification to a user
 */
export async function sendNotification(req: Request, res: Response): Promise<void> {
  try {
    const { userId, type, category, title, message, actionUrl, data } = req.body;

    const notification = await notificationService.createNotification({
      userId,
      type,
      category,
      title,
      message,
      actionUrl,
      data: data ? JSON.stringify(data) : null,
      isSent: type === 'inapp',
      sentAt: type === 'inapp' ? new Date() : null,
    });

    successResponse(res, 'Notification sent', { notification }, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Send notification error`, { error });
    errorResponse(res, 'Failed to send notification', 500);
  }
}

/**
 * Send bulk notification
 */
export async function sendBulkNotification(req: Request, res: Response): Promise<void> {
  try {
    const { userIds, type, category, title, message, actionUrl, data } = req.body;

    const count = await notificationService.sendBulkNotification(userIds, {
      type,
      category,
      title,
      message,
      actionUrl,
      data: data ? JSON.stringify(data) : null,
      isSent: type === 'inapp',
      sentAt: type === 'inapp' ? new Date() : null,
    });

    successResponse(res, 'Bulk notification sent', { count }, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Send bulk notification error`, { error });
    errorResponse(res, 'Failed to send bulk notification', 500);
  }
}

/**
 * Send notification to all users
 */
export async function sendNotificationToAll(req: Request, res: Response): Promise<void> {
  try {
    const { type, category, title, message, actionUrl, data } = req.body;

    const count = await notificationService.sendNotificationToAll({
      type,
      category,
      title,
      message,
      actionUrl,
      data: data ? JSON.stringify(data) : null,
      isSent: type === 'inapp',
      sentAt: type === 'inapp' ? new Date() : null,
    });

    successResponse(res, 'Notification sent to all users', { count }, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Send notification to all error`, { error });
    errorResponse(res, 'Failed to send notification', 500);
  }
}

// ==========================================
// Template Endpoints
// ==========================================

/**
 * Get all templates
 */
export async function getTemplates(req: Request, res: Response): Promise<void> {
  try {
    const channel = req.query.channel as string;
    const isActive = req.query.isActive === 'true' ? true : req.query.isActive === 'false' ? false : undefined;

    const templates = await notificationService.getTemplates({ channel, isActive });

    successResponse(res, 'Templates retrieved', { templates });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get templates error`, { error });
    errorResponse(res, 'Failed to get templates', 500);
  }
}

/**
 * Get template by ID
 */
export async function getTemplateById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const template = await notificationService.getTemplateById(id);

    if (!template) {
      errorResponse(res, 'Template not found', 404);
      return;
    }

    successResponse(res, 'Template retrieved', { template });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get template by ID error`, { error });
    errorResponse(res, 'Failed to get template', 500);
  }
}

/**
 * Create a template
 */
export async function createTemplate(req: Request, res: Response): Promise<void> {
  try {
    const template = await notificationService.createTemplate(req.body);

    successResponse(res, 'Template created', { template }, 201);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to create template';
    logger.error(`${LOG_PREFIX} Create template error`, { error });
    errorResponse(res, errorMessage, 400);
  }
}

/**
 * Update a template
 */
export async function updateTemplate(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const template = await notificationService.updateTemplate(id, req.body);

    if (!template) {
      errorResponse(res, 'Template not found', 404);
      return;
    }

    successResponse(res, 'Template updated', { template });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update template error`, { error });
    errorResponse(res, 'Failed to update template', 500);
  }
}

/**
 * Delete a template
 */
export async function deleteTemplate(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const deleted = await notificationService.deleteTemplate(id);

    if (!deleted) {
      errorResponse(res, 'Template not found', 404);
      return;
    }

    successResponse(res, 'Template deleted');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete template error`, { error });
    errorResponse(res, 'Failed to delete template', 500);
  }
}

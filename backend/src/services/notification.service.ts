/**
 * Notification Service
 * Business logic for notification management
 */

import { db } from '@/config/db';
import { notifications, notificationTemplates, users } from '@/db/schema';
import type { Notification, NewNotification, NotificationType, NotificationCategory, NotificationTemplate } from '@/db/schema';
import { eq, and, desc, asc, count, sql, lte, isNull, or } from 'drizzle-orm';
import { logger } from '@/utils/logger';
import { getOrSet, deleteFromCache, CACHE_KEYS, TTL } from '@/utils/cache';
import { sendEmail } from '@/services/email.service';
import { getIO } from '@/config/socket';

const LOG_PREFIX = '[NotificationService]';

// Types
export interface NotificationFilters {
  userId?: string;
  type?: NotificationType;
  category?: NotificationCategory;
  isRead?: boolean;
  isSent?: boolean;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface Actor {
  userId: string;
  email: string;
  role: string;
}

// ==========================================
// Notification Operations
// ==========================================

/**
 * Get notifications for a user
 */
export async function getUserNotifications(
  userId: string,
  filters: { isRead?: boolean; limit?: number; offset?: number } = {}
): Promise<Notification[]> {
  const { isRead, limit = 50, offset = 0 } = filters;

  const conditions = [
    eq(notifications.userId, userId),
    or(
      isNull(notifications.expiresAt),
      sql`${notifications.expiresAt} > NOW()`
    ),
  ];

  if (isRead !== undefined) {
    conditions.push(eq(notifications.isRead, isRead));
  }

  const result = await db
    .select()
    .from(notifications)
    .where(and(...conditions))
    .orderBy(desc(notifications.createdAt))
    .limit(limit)
    .offset(offset);

  return result;
}

/**
 * Get unread count for a user
 */
export async function getUnreadCount(userId: string): Promise<number> {
  const [result] = await db
    .select({ count: count() })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false),
        or(
          isNull(notifications.expiresAt),
          sql`${notifications.expiresAt} > NOW()`
        )
      )
    );

  return result?.count ?? 0;
}

/**
 * Get notification by ID
 */
export async function getNotificationById(notificationId: string): Promise<Notification | null> {
  const [notification] = await db
    .select()
    .from(notifications)
    .where(eq(notifications.id, notificationId));

  return notification ?? null;
}

/**
 * Create a notification
 */
export async function createNotification(
  data: Omit<NewNotification, 'id' | 'createdAt'>
): Promise<Notification> {
  const [notification] = await db
    .insert(notifications)
    .values(data)
    .returning();

  if (!notification) {
    throw new Error('Failed to create notification');
  }

  // Emit via socket for real-time notification
  try {
    const io = getIO();
    io.to(`user:${data.userId}`).emit('notification:new', notification);
  } catch (error) {
    logger.debug(`${LOG_PREFIX} Socket not available for real-time notification`);
  }

  logger.info(`${LOG_PREFIX} Notification created`, { 
    notificationId: notification.id, 
    userId: data.userId,
    category: data.category,
  });

  return notification;
}

/**
 * Mark notification as read
 */
export async function markAsRead(notificationId: string, userId: string): Promise<Notification | null> {
  const [notification] = await db
    .update(notifications)
    .set({
      isRead: true,
      readAt: new Date(),
    })
    .where(
      and(
        eq(notifications.id, notificationId),
        eq(notifications.userId, userId)
      )
    )
    .returning();

  if (notification) {
    // Emit updated count via socket
    try {
      const unreadCount = await getUnreadCount(userId);
      const io = getIO();
      io.to(`user:${userId}`).emit('notification:unread_count', { count: unreadCount });
    } catch (error) {
      logger.debug(`${LOG_PREFIX} Socket not available`);
    }
  }

  return notification ?? null;
}

/**
 * Mark all notifications as read for a user
 */
export async function markAllAsRead(userId: string): Promise<number> {
  const result = await db
    .update(notifications)
    .set({
      isRead: true,
      readAt: new Date(),
    })
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false)
      )
    )
    .returning({ id: notifications.id });

  // Emit updated count via socket
  try {
    const io = getIO();
    io.to(`user:${userId}`).emit('notification:unread_count', { count: 0 });
  } catch (error) {
    logger.debug(`${LOG_PREFIX} Socket not available`);
  }

  return result.length;
}

/**
 * Delete a notification
 */
export async function deleteNotification(notificationId: string, userId: string): Promise<boolean> {
  const result = await db
    .delete(notifications)
    .where(
      and(
        eq(notifications.id, notificationId),
        eq(notifications.userId, userId)
      )
    )
    .returning({ id: notifications.id });

  return result.length > 0;
}

/**
 * Delete all notifications for a user
 */
export async function deleteAllNotifications(userId: string): Promise<number> {
  const result = await db
    .delete(notifications)
    .where(eq(notifications.userId, userId))
    .returning({ id: notifications.id });

  return result.length;
}

// ==========================================
// Bulk Notification Operations
// ==========================================

/**
 * Send notification to multiple users
 */
export async function sendBulkNotification(
  userIds: string[],
  data: Omit<NewNotification, 'id' | 'createdAt' | 'userId'>
): Promise<number> {
  const notificationsToCreate = userIds.map(userId => ({
    ...data,
    userId,
  }));

  const result = await db
    .insert(notifications)
    .values(notificationsToCreate)
    .returning({ id: notifications.id });

  // Emit via socket for each user
  try {
    const io = getIO();
    for (const userId of userIds) {
      io.to(`user:${userId}`).emit('notification:new', { ...data, userId });
    }
  } catch (error) {
    logger.debug(`${LOG_PREFIX} Socket not available for bulk notification`);
  }

  logger.info(`${LOG_PREFIX} Bulk notification sent`, { count: result.length });

  return result.length;
}

/**
 * Send notification to all users
 */
export async function sendNotificationToAll(
  data: Omit<NewNotification, 'id' | 'createdAt' | 'userId'>
): Promise<number> {
  // Get all active users
  const allUsers = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.isActive, true),
        eq(users.isBlocked, false)
      )
    );

  const userIds = allUsers.map(u => u.id);
  return sendBulkNotification(userIds, data);
}

// ==========================================
// Template Operations
// ==========================================

/**
 * Get all notification templates
 */
export async function getTemplates(
  filters: { channel?: string; isActive?: boolean } = {}
): Promise<NotificationTemplate[]> {
  const conditions: ReturnType<typeof eq>[] = [];

  if (filters.channel) {
    conditions.push(eq(notificationTemplates.channel, filters.channel as any));
  }

  if (filters.isActive !== undefined) {
    conditions.push(eq(notificationTemplates.isActive, filters.isActive));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const result = await db
    .select()
    .from(notificationTemplates)
    .where(whereClause)
    .orderBy(asc(notificationTemplates.name));

  return result;
}

/**
 * Get template by key
 */
export async function getTemplateByKey(key: string): Promise<NotificationTemplate | null> {
  const cacheKey = `notification:template:${key}`;

  return getOrSet(
    CACHE_KEYS.NOTIFICATIONS,
    `template:${key}`,
    async () => {
      const [template] = await db
        .select()
        .from(notificationTemplates)
        .where(eq(notificationTemplates.key, key));

      return template ?? null;
    },
    TTL.LONG
  );
}

/**
 * Get template by ID
 */
export async function getTemplateById(templateId: string): Promise<NotificationTemplate | null> {
  const [template] = await db
    .select()
    .from(notificationTemplates)
    .where(eq(notificationTemplates.id, templateId));

  return template ?? null;
}

/**
 * Create a notification template
 */
export async function createTemplate(
  data: Omit<typeof notificationTemplates.$inferInsert, 'id' | 'createdAt' | 'updatedAt'>
): Promise<NotificationTemplate> {
  const [template] = await db
    .insert(notificationTemplates)
    .values(data)
    .returning();

  if (!template) {
    throw new Error('Failed to create template');
  }

  logger.info(`${LOG_PREFIX} Template created`, { templateId: template.id, key: template.key });

  return template;
}

/**
 * Update a notification template
 */
export async function updateTemplate(
  templateId: string,
  data: Partial<typeof notificationTemplates.$inferInsert>
): Promise<NotificationTemplate | null> {
  const [template] = await db
    .update(notificationTemplates)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(notificationTemplates.id, templateId))
    .returning();

  if (template) {
    // Invalidate cache
    await deleteFromCache(CACHE_KEYS.NOTIFICATIONS, `template:${template.key}`);
  }

  return template ?? null;
}

/**
 * Delete a notification template
 */
export async function deleteTemplate(templateId: string): Promise<boolean> {
  const [existing] = await db
    .select({ key: notificationTemplates.key })
    .from(notificationTemplates)
    .where(eq(notificationTemplates.id, templateId));

  if (!existing) return false;

  await db
    .delete(notificationTemplates)
    .where(eq(notificationTemplates.id, templateId));

  // Invalidate cache
  await deleteFromCache(CACHE_KEYS.NOTIFICATIONS, `template:${existing.key}`);

  logger.info(`${LOG_PREFIX} Template deleted`, { templateId });

  return true;
}

// ==========================================
// Send Notifications Using Templates
// ==========================================

/**
 * Render template with variables
 */
export function renderTemplate(template: string, variables: Record<string, string>): string {
  let rendered = template;
  for (const [key, value] of Object.entries(variables)) {
    rendered = rendered.replace(new RegExp(`{{${key}}}`, 'g'), value);
  }
  return rendered;
}

/**
 * Send notification using template
 */
export async function sendNotificationFromTemplate(
  userId: string,
  templateKey: string,
  variables: Record<string, string>,
  options: {
    email?: string;
    actionUrl?: string;
    data?: Record<string, any>;
  } = {}
): Promise<Notification | null> {
  const template = await getTemplateByKey(templateKey);

  if (!template || !template.isActive) {
    logger.warn(`${LOG_PREFIX} Template not found or inactive`, { templateKey });
    return null;
  }

  const title = template.subject ? renderTemplate(template.subject, variables) : undefined;
  const message = renderTemplate(template.body, variables);

  // Create in-app notification
  const notification = await createNotification({
    userId,
    type: template.channel as NotificationType,
    category: 'system',
    title,
    message,
    data: options.data ? JSON.stringify(options.data) : null,
    actionUrl: options.actionUrl,
    isSent: false,
  });

  // Send email if template is email type
  if (template.channel === 'email' && options.email && template.htmlBody) {
    try {
      const htmlContent = renderTemplate(template.htmlBody, variables);
      await sendEmail({
        to: options.email,
        subject: title ?? 'Notification',
        text: htmlContent.replace(/<[^>]*>/g, ''), // Strip HTML tags for text version
        html: htmlContent,
      });

      // Mark as sent
      await db
        .update(notifications)
        .set({
          isSent: true,
          sentAt: new Date(),
        })
        .where(eq(notifications.id, notification.id));

      logger.info(`${LOG_PREFIX} Email notification sent`, { notificationId: notification.id });
    } catch (error) {
      logger.error(`${LOG_PREFIX} Failed to send email notification`, { error });

      await db
        .update(notifications)
        .set({
          failedAt: new Date(),
          failureReason: error instanceof Error ? error.message : 'Unknown error',
        })
        .where(eq(notifications.id, notification.id));
    }
  }

  return notification;
}

// ==========================================
// Cleanup Operations
// ==========================================

/**
 * Delete expired notifications
 */
export async function deleteExpiredNotifications(): Promise<number> {
  const result = await db
    .delete(notifications)
    .where(lte(notifications.expiresAt, new Date()))
    .returning({ id: notifications.id });

  if (result.length > 0) {
    logger.info(`${LOG_PREFIX} Deleted ${result.length} expired notifications`);
  }

  return result.length;
}

/**
 * Delete old read notifications (older than 30 days)
 */
export async function deleteOldNotifications(daysOld: number = 30): Promise<number> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysOld);

  const result = await db
    .delete(notifications)
    .where(
      and(
        eq(notifications.isRead, true),
        lte(notifications.createdAt, cutoffDate)
      )
    )
    .returning({ id: notifications.id });

  return result.length;
}

/**
 * Send payment receipt (stub - needs implementation)
 */
export async function sendPaymentReceipt(...args: any[]): Promise<boolean> {
  logger.warn(`${LOG_PREFIX} sendPaymentReceipt not implemented`, { args });
  return true;
}

/**
 * Send notification (stub - needs implementation)
 */
export async function sendNotification(params: any): Promise<boolean> {
  logger.warn(`${LOG_PREFIX} sendNotification not implemented`, { params });
  return true;
}

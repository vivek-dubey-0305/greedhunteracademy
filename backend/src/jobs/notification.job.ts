/**
 * Notification Job
 * Handles scheduled notifications and announcement delivery
 */

import { db } from '../config/db';
import { announcements, enrollments, notifications, users } from '../db/schema';
import { eq, and, lte, lt, or, isNull, sql } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { broadcastCourseAnnouncement, broadcastBatchAnnouncement } from '../sockets/announcements.socket';

const LOG_PREFIX = '[NotificationJob]';

// Job interval: every 5 minutes
export const NOTIFICATION_JOB_INTERVAL = 5 * 60 * 1000;

/**
 * Process scheduled announcements
 * Sends notifications to enrolled users when scheduled time arrives
 */
export async function processScheduledAnnouncements(): Promise<{
  processed: number;
  failed: number;
}> {
  logger.info(`${LOG_PREFIX}/processScheduledAnnouncements: Starting`);

  try {
    const now = new Date();
    let processed = 0;
    let failed = 0;

    // Find announcements scheduled for now or earlier that are active
    // Using publishAt (scheduled publish time) and isActive
    const scheduledAnnouncements = await db
      .select()
      .from(announcements)
      .where(
        and(
          eq(announcements.isActive, true),
          or(
            isNull(announcements.publishAt),
            lte(announcements.publishAt, now)
          ),
          // expiresAt should be in the future or null
          or(
            isNull(announcements.expiresAt),
            lt(sql`${now}`, announcements.expiresAt)
          )
        )
      )
      .limit(50);

    for (const announcement of scheduledAnnouncements) {
      try {
        // Get target users based on announcement scope
        let targetUserIds: string[] = [];

        if (announcement.courseId) {
          // Get users enrolled in the course
          const enrolledUsers = await db
            .select({ userId: enrollments.userId })
            .from(enrollments)
            .where(
              and(
                eq(enrollments.courseId, announcement.courseId),
                eq(enrollments.status, 'active')
              )
            );
          targetUserIds = enrolledUsers.map(e => e.userId);
        } else if (announcement.batchId) {
          // Get users enrolled in the batch
          const enrolledUsers = await db
            .select({ userId: enrollments.userId })
            .from(enrollments)
            .where(
              and(
                eq(enrollments.batchId, announcement.batchId),
                eq(enrollments.status, 'active')
              )
            );
          targetUserIds = enrolledUsers.map(e => e.userId);
        } else {
          // Global announcement - get all active users
          const allUsers = await db
            .select({ id: users.id })
            .from(users)
            .where(
              and(
                eq(users.isActive, true),
                eq(users.isBlocked, false)
              )
            )
            .limit(1000); // Limit for performance
          targetUserIds = allUsers.map(u => u.id);
        }

        // Create notifications for each target user
        if (targetUserIds.length > 0) {
          const notificationData = targetUserIds.map(userId => ({
            userId,
            type: 'inapp' as const,
            category: 'announcement' as const,
            title: announcement.title,
            message: announcement.content,
            data: { announcementId: announcement.id },
            actionUrl: `/announcements/${announcement.id}`,
          }));

          await db.insert(notifications).values(notificationData);
        }

        // Broadcast via Socket.IO
        if (announcement.courseId) {
          broadcastCourseAnnouncement(announcement.courseId, {
            id: announcement.id,
            title: announcement.title,
            content: announcement.content,
            priority: announcement.priority,
            createdAt: announcement.createdAt,
          });
        } else if (announcement.batchId) {
          broadcastBatchAnnouncement(announcement.batchId, {
            id: announcement.id,
            title: announcement.title,
            content: announcement.content,
            priority: announcement.priority,
            createdAt: announcement.createdAt,
          });
        }

        processed++;
        logger.info(`${LOG_PREFIX}/processScheduledAnnouncements: Sent announcement ${announcement.id} to ${targetUserIds.length} users`);
      } catch (error) {
        failed++;
        logger.error(`${LOG_PREFIX}/processScheduledAnnouncements: Failed to process announcement ${announcement.id}`, { error });
      }
    }

    logger.info(`${LOG_PREFIX}/processScheduledAnnouncements: Completed`, { processed, failed });
    return { processed, failed };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/processScheduledAnnouncements: Error`, { error });
    throw error;
  }
}

/**
 * Cleanup old delivered notifications
 * Removes notifications older than 30 days that have been read
 */
export async function cleanupDeliveredNotifications(): Promise<{ deleted: number }> {
  logger.info(`${LOG_PREFIX}/cleanupDeliveredNotifications: Starting`);

  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Delete old read notifications
    const result = await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.isRead, true),
          lte(notifications.createdAt, thirtyDaysAgo)
        )
      )
      .returning({ id: notifications.id });

    const deleted = result.length;
    logger.info(`${LOG_PREFIX}/cleanupDeliveredNotifications: Deleted ${deleted} old notifications`);

    return { deleted };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/cleanupDeliveredNotifications: Error`, { error });
    throw error;
  }
}

/**
 * Main notification job runner
 */
export async function runNotificationJob(): Promise<void> {
  logger.info(`${LOG_PREFIX}: Starting notification job`);

  try {
    // Process scheduled announcements
    await processScheduledAnnouncements();

    // Cleanup old notifications (run less frequently - check if midnight)
    const now = new Date();
    if (now.getHours() === 0 && now.getMinutes() < 10) {
      await cleanupDeliveredNotifications();
    }

    logger.info(`${LOG_PREFIX}: Notification job completed`);
  } catch (error) {
    logger.error(`${LOG_PREFIX}: Notification job failed`, { error });
  }
}

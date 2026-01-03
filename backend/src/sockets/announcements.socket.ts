/**
 * Announcements Socket Utilities
 * Broadcast utilities for course and batch announcements
 */

import { io } from '../config/socket';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[AnnouncementsSocket]';

export interface AnnouncementPayload {
  id: string;
  title: string;
  content: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  author?: {
    id: string;
    name: string | null;
  };
  createdAt: Date | string;
}

/**
 * Broadcast announcement to all users in a course
 */
export function broadcastCourseAnnouncement(
  courseId: string,
  announcement: AnnouncementPayload
): void {
  if (!io) {
    logger.warn(`${LOG_PREFIX}/broadcastCourseAnnouncement: Socket.IO not initialized`);
    return;
  }

  io.to(`course:${courseId}`).emit('announcement:course', {
    courseId,
    announcement,
    timestamp: new Date().toISOString(),
  });

  logger.info(
    `${LOG_PREFIX}/broadcastCourseAnnouncement: Sent announcement to course ${courseId}`
  );
}

/**
 * Broadcast announcement to all users in a batch
 */
export function broadcastBatchAnnouncement(
  batchId: string,
  announcement: AnnouncementPayload
): void {
  if (!io) {
    logger.warn(`${LOG_PREFIX}/broadcastBatchAnnouncement: Socket.IO not initialized`);
    return;
  }

  io.to(`batch:${batchId}`).emit('announcement:batch', {
    batchId,
    announcement,
    timestamp: new Date().toISOString(),
  });

  logger.info(`${LOG_PREFIX}/broadcastBatchAnnouncement: Sent announcement to batch ${batchId}`);
}

/**
 * Broadcast global announcement to all connected users
 */
export function broadcastGlobalAnnouncement(announcement: AnnouncementPayload): void {
  if (!io) {
    logger.warn(`${LOG_PREFIX}/broadcastGlobalAnnouncement: Socket.IO not initialized`);
    return;
  }

  io.emit('announcement:global', {
    announcement,
    timestamp: new Date().toISOString(),
  });

  logger.info(`${LOG_PREFIX}/broadcastGlobalAnnouncement: Sent global announcement`);
}

/**
 * Notify about live class starting soon
 */
export function notifyClassStartingSoon(
  batchId: string,
  classInfo: {
    title: string;
    startsAt: Date | string;
    meetLink?: string;
    minutesUntilStart: number;
  }
): void {
  if (!io) return;

  io.to(`batch:${batchId}`).emit('class:starting-soon', {
    batchId,
    classInfo,
    timestamp: new Date().toISOString(),
  });

  logger.info(
    `${LOG_PREFIX}/notifyClassStartingSoon: Notified batch ${batchId} - class in ${classInfo.minutesUntilStart} mins`
  );
}

/**
 * Notify that live class has started
 */
export function notifyClassStarted(
  batchId: string,
  classInfo: {
    title: string;
    meetLink: string;
  }
): void {
  if (!io) return;

  io.to(`batch:${batchId}`).emit('class:started', {
    batchId,
    classInfo,
    timestamp: new Date().toISOString(),
  });

  logger.info(`${LOG_PREFIX}/notifyClassStarted: Class started for batch ${batchId}`);
}

/**
 * Notify about schedule change
 */
export function notifyScheduleChange(
  batchId: string,
  change: {
    type: 'reschedule' | 'cancel' | 'new';
    originalDate?: Date | string;
    newDate?: Date | string;
    reason?: string;
  }
): void {
  if (!io) return;

  io.to(`batch:${batchId}`).emit('schedule:change', {
    batchId,
    change,
    timestamp: new Date().toISOString(),
  });

  logger.info(`${LOG_PREFIX}/notifyScheduleChange: Schedule ${change.type} for batch ${batchId}`);
}

/**
 * Broadcast new content/material added to course
 */
export function notifyNewContent(
  courseId: string,
  content: {
    type: 'video' | 'document' | 'quiz' | 'assignment';
    title: string;
    moduleTitle?: string;
  }
): void {
  if (!io) return;

  io.to(`course:${courseId}`).emit('content:new', {
    courseId,
    content,
    timestamp: new Date().toISOString(),
  });

  logger.info(`${LOG_PREFIX}/notifyNewContent: New ${content.type} added to course ${courseId}`);
}

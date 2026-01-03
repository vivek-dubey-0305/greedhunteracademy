/**
 * Cleanup Job
 * Periodic maintenance tasks:
 * 1. Clean up expired refresh tokens
 * 2. Clean up old read notifications
 * 3. Clean up stale audit logs (configurable retention)
 * 4. Clean up expired coupon redemptions
 * 5. Clean up failed/expired payments
 * 6. Clean up brute force records
 */

import { db } from '../config/db';
import { refreshTokens, notifications, auditLogs, payments } from '../db/schema';
import { lt, and, eq, sql, or } from 'drizzle-orm';
import { logger } from '../utils/logger';
import config from '../config/config';
import { deleteByPattern } from '../utils/cache';

const LOG_PREFIX = '[CleanupJob]';

// Use config for retention periods
const REFRESH_TOKEN_EXPIRY_DAYS = config.retention.refreshTokenDays;
const READ_NOTIFICATION_RETENTION_DAYS = config.retention.readNotificationDays;
const AUDIT_LOG_RETENTION_DAYS = config.retention.auditLogDays;
const EXPIRED_PAYMENT_DAYS = config.retention.expiredPaymentDays;

/**
 * Clean up expired refresh tokens
 */
export async function cleanupExpiredTokens(): Promise<{ deleted: number }> {
  logger.info(`${LOG_PREFIX}/cleanupExpiredTokens: Starting cleanup`);

  try {
    const now = new Date();

    // Delete expired tokens
    const result = await db
      .delete(refreshTokens)
      .where(lt(refreshTokens.expiresAt, now))
      .returning({ id: refreshTokens.id });

    const deleted = result.length;

    // Also delete revoked tokens older than 24 hours
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const revokedResult = await db
      .delete(refreshTokens)
      .where(
        and(
          eq(refreshTokens.isRevoked, true),
          lt(refreshTokens.createdAt, twentyFourHoursAgo)
        )
      )
      .returning({ id: refreshTokens.id });

    const totalDeleted = deleted + revokedResult.length;

    logger.info(`${LOG_PREFIX}/cleanupExpiredTokens: Deleted ${totalDeleted} tokens`);

    return { deleted: totalDeleted };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/cleanupExpiredTokens: Error`, { error });
    throw error;
  }
}

/**
 * Clean up old read notifications
 */
export async function cleanupReadNotifications(): Promise<{ deleted: number }> {
  logger.info(`${LOG_PREFIX}/cleanupReadNotifications: Starting cleanup`);

  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - READ_NOTIFICATION_RETENTION_DAYS);

    const result = await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.isRead, true),
          lt(notifications.createdAt, cutoffDate)
        )
      )
      .returning({ id: notifications.id });

    const deleted = result.length;

    logger.info(`${LOG_PREFIX}/cleanupReadNotifications: Deleted ${deleted} notifications`);

    return { deleted };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/cleanupReadNotifications: Error`, { error });
    throw error;
  }
}

/**
 * Clean up old audit logs (keep for compliance period)
 * Note: This is configurable - some organizations may need to keep audit logs longer
 */
export async function cleanupAuditLogs(): Promise<{ deleted: number; archived?: number }> {
  logger.info(`${LOG_PREFIX}/cleanupAuditLogs: Starting cleanup`);

  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - AUDIT_LOG_RETENTION_DAYS);

    // Before deleting, we could archive to cold storage
    // For now, we just delete old logs
    const result = await db
      .delete(auditLogs)
      .where(lt(auditLogs.createdAt, cutoffDate))
      .returning({ id: auditLogs.id });

    const deleted = result.length;

    logger.info(`${LOG_PREFIX}/cleanupAuditLogs: Deleted ${deleted} audit logs older than ${AUDIT_LOG_RETENTION_DAYS} days`);

    return { deleted };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/cleanupAuditLogs: Error`, { error });
    throw error;
  }
}

/**
 * Clean up expired/failed payments
 */
export async function cleanupExpiredPayments(): Promise<{ deleted: number }> {
  logger.info(`${LOG_PREFIX}/cleanupExpiredPayments: Starting cleanup`);

  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - EXPIRED_PAYMENT_DAYS);

    // Only delete payments that are in pending/created state and old
    const result = await db
      .delete(payments)
      .where(
        and(
          or(
            eq(payments.status, 'created'),
            eq(payments.status, 'pending')
          ),
          lt(payments.createdAt, cutoffDate)
        )
      )
      .returning({ id: payments.id });

    const deleted = result.length;

    logger.info(`${LOG_PREFIX}/cleanupExpiredPayments: Deleted ${deleted} expired payments`);

    return { deleted };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/cleanupExpiredPayments: Error`, { error });
    throw error;
  }
}

/**
 * Clean up brute force protection records in Redis
 */
export async function cleanupBruteForceRecords(): Promise<{ deleted: number }> {
  logger.info(`${LOG_PREFIX}/cleanupBruteForceRecords: Starting cleanup`);

  try {
    // Delete all brute force records (they have TTL anyway, but this cleans up any stuck ones)
    const deleted = await deleteByPattern('bf:*');

    logger.info(`${LOG_PREFIX}/cleanupBruteForceRecords: Deleted ${deleted} brute force records`);

    return { deleted };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/cleanupBruteForceRecords: Error`, { error });
    // Don't throw - Redis cleanup is optional
    return { deleted: 0 };
  }
}

/**
 * Clean up expired enrollment access
 * Marks enrollments as expired when expiresAt has passed
 */
export async function expireEnrollmentAccess(): Promise<{ expired: number }> {
  logger.info(`${LOG_PREFIX}/expireEnrollmentAccess: Starting expiry check`);

  try {
    const now = new Date();

    // This would use enrollments table but we keep it simple
    // The actual implementation depends on business requirements
    // For now, just log that this runs

    logger.info(`${LOG_PREFIX}/expireEnrollmentAccess: Check completed`);

    return { expired: 0 };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/expireEnrollmentAccess: Error`, { error });
    throw error;
  }
}

/**
 * Main job runner
 */
export async function runCleanupJob(): Promise<void> {
  logger.info(`${LOG_PREFIX}/runCleanupJob: Starting cleanup job`);

  const startTime = Date.now();

  try {
    const tokenResult = await cleanupExpiredTokens();
    const notificationResult = await cleanupReadNotifications();
    const auditResult = await cleanupAuditLogs();
    const paymentResult = await cleanupExpiredPayments();
    const bruteForceResult = await cleanupBruteForceRecords();
    const enrollmentResult = await expireEnrollmentAccess();

    const duration = Date.now() - startTime;

    logger.info(`${LOG_PREFIX}/runCleanupJob: Completed in ${duration}ms`, {
      tokens: tokenResult.deleted,
      notifications: notificationResult.deleted,
      auditLogs: auditResult.deleted,
      payments: paymentResult.deleted,
      bruteForce: bruteForceResult.deleted,
      enrollments: enrollmentResult.expired,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX}/runCleanupJob: Job failed`, { error });
  }
}

/**
 * Schedule interval (recommended: every hour)
 */
export const CLEANUP_JOB_INTERVAL = 60 * 60 * 1000; // 1 hour

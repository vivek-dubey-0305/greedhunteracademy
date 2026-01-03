/**
 * Audit Log Utility
 * Creates audit trail for security and compliance
 */

import { db } from '../config/db';
import { auditLogs } from '../db/schema';
import type { AuditAction, AuditResource } from '../db/schema/auditLogs';
import { logger } from './logger';

export interface AuditLogInput {
  // Actor information
  userId?: string;
  userEmail?: string;
  userRole?: string;
  
  // Action details
  action: AuditAction;
  resource: AuditResource;
  resourceId?: string;
  description?: string;
  
  // Change tracking
  previousData?: Record<string, unknown>;
  newData?: Record<string, unknown>;
  
  // Request context
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
}

/**
 * Create an audit log entry
 * @param input - Audit log data
 * @returns Created audit log ID or null on failure
 */
export async function createAuditLog(input: AuditLogInput): Promise<string | null> {
  try {
    const [result] = await db
      .insert(auditLogs)
      .values({
        userId: input.userId ?? null,
        userEmail: input.userEmail ?? null,
        userRole: input.userRole ?? null,
        action: input.action,
        resource: input.resource,
        resourceId: input.resourceId ?? null,
        description: input.description ?? null,
        previousData: input.previousData ?? null,
        newData: input.newData ?? null,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
        requestId: input.requestId ?? null,
      })
      .returning({ id: auditLogs.id });

    return result?.id ?? null;
  } catch (error) {
    logger.error('Failed to create audit log', {
      error: error instanceof Error ? error.message : 'Unknown error',
      input,
    });
    return null;
  }
}

/**
 * Log user authentication events
 */
export async function logAuthEvent(
  action: 'login' | 'logout' | 'password_reset' | 'password_changed',
  userId: string,
  userEmail: string,
  context: { ipAddress?: string; userAgent?: string; requestId?: string }
): Promise<void> {
  await createAuditLog({
    userId,
    userEmail,
    action,
    resource: 'user',
    resourceId: userId,
    description: `User ${action.replace('_', ' ')}`,
    ...context,
  });
}

/**
 * Log user management events
 */
export async function logUserEvent(
  action: 'user_created' | 'user_updated' | 'user_blocked' | 'user_unblocked',
  targetUserId: string,
  actor: { userId: string; email: string; role: string },
  context: { 
    ipAddress?: string; 
    userAgent?: string; 
    previousData?: Record<string, unknown>;
    newData?: Record<string, unknown>;
  }
): Promise<void> {
  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    userRole: actor.role,
    action,
    resource: 'user',
    resourceId: targetUserId,
    description: `${actor.email} ${action.replace(/_/g, ' ')} user ${targetUserId}`,
    ...context,
  });
}

/**
 * Log course events
 */
export async function logCourseEvent(
  action: 'course_created' | 'course_updated' | 'course_deleted' | 'course_published' | 'course_unpublished',
  courseId: string,
  actor: { userId: string; email: string; role: string },
  context: {
    ipAddress?: string;
    userAgent?: string;
    previousData?: Record<string, unknown>;
    newData?: Record<string, unknown>;
  }
): Promise<void> {
  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    userRole: actor.role,
    action,
    resource: 'course',
    resourceId: courseId,
    description: `${actor.email} ${action.replace(/_/g, ' ')}`,
    ...context,
  });
}

/**
 * Log batch events
 */
export async function logBatchEvent(
  action: 'batch_created' | 'batch_updated' | 'batch_deleted' | 'batch_locked' | 'batch_unlocked' | 'batch_status_changed',
  batchId: string,
  actor: { userId: string; email: string; role: string },
  context: {
    ipAddress?: string;
    userAgent?: string;
    previousData?: Record<string, unknown>;
    newData?: Record<string, unknown>;
  }
): Promise<void> {
  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    userRole: actor.role,
    action,
    resource: 'batch',
    resourceId: batchId,
    description: `${actor.email} ${action.replace(/_/g, ' ')}`,
    ...context,
  });
}

/**
 * Log payment events
 */
export async function logPaymentEvent(
  action: 'payment_created' | 'payment_captured' | 'payment_failed' | 'refund_initiated' | 'refund_processed',
  paymentId: string,
  userId: string,
  userEmail: string,
  context: {
    ipAddress?: string;
    amount?: number;
    currency?: string;
    previousData?: Record<string, unknown>;
    newData?: Record<string, unknown>;
  }
): Promise<void> {
  await createAuditLog({
    userId,
    userEmail,
    action,
    resource: 'payment',
    resourceId: paymentId,
    description: `Payment ${action.replace(/_/g, ' ')}: ${context.amount ?? 'N/A'} ${context.currency ?? 'INR'}`,
    ipAddress: context.ipAddress,
    previousData: context.previousData,
    newData: context.newData,
  });
}

/**
 * Log enrollment events
 */
export async function logEnrollmentEvent(
  action: 'enrollment_created' | 'enrollment_cancelled',
  enrollmentId: string,
  userId: string,
  userEmail: string,
  courseId: string,
  context?: {
    ipAddress?: string;
    batchId?: string;
  }
): Promise<void> {
  await createAuditLog({
    userId,
    userEmail,
    action,
    resource: 'enrollment',
    resourceId: enrollmentId,
    description: `User enrolled in course ${courseId}${context?.batchId ? ` (batch: ${context.batchId})` : ''}`,
    ipAddress: context?.ipAddress,
    newData: { courseId, batchId: context?.batchId },
  });
}

/**
 * Log generic resource events
 */
export async function logResourceEvent(
  action: AuditAction,
  resource: AuditResource,
  resourceId: string,
  actor: { userId?: string; email?: string; role?: string },
  context?: {
    description?: string;
    ipAddress?: string;
    userAgent?: string;
    previousData?: Record<string, unknown>;
    newData?: Record<string, unknown>;
  }
): Promise<void> {
  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    userRole: actor.role,
    action,
    resource,
    resourceId,
    ...context,
  });
}
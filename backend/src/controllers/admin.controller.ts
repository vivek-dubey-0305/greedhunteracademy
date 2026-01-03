/**
 * Admin Controller
 * Handles admin-specific operations like audit logs and system stats
 */

import type { Request, Response } from 'express';
import { db } from '../config/db';
import { auditLogs, users, courses, enrollments, payments } from '../db/schema';
import { eq, and, gte, lte, desc, count, sql } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';
import { successResponse, errorResponse } from '../utils/response';

const LOG_PREFIX = '[AdminController]';

/**
 * GET /admin/audit-logs
 * Get audit logs with pagination and filters
 */
export async function getAuditLogs(req: Request, res: Response): Promise<void> {
  try {
    const {
      page = '1',
      limit = '20',
      userId,
      action,
      entityType,
      entityId,
      startDate,
      endDate,
    } = req.query;

    const pageNum = parseInt(page as string, 10);
    const limitNum = Math.min(parseInt(limit as string, 10), 100);
    const offset = (pageNum - 1) * limitNum;

    // Build conditions
    const conditions = [];
    
    if (userId) conditions.push(eq(auditLogs.userId, userId as string));
    if (action) conditions.push(eq(auditLogs.action, action as any));
    if (entityType) conditions.push(eq(auditLogs.resource, entityType as any));
    if (entityId) conditions.push(eq(auditLogs.resourceId, entityId as string));
    if (startDate) conditions.push(gte(auditLogs.createdAt, new Date(startDate as string)));
    if (endDate) conditions.push(lte(auditLogs.createdAt, new Date(endDate as string)));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get logs with user info
    const [logs, [totalResult]] = await Promise.all([
      db
        .select({
          id: auditLogs.id,
          userId: auditLogs.userId,
          action: auditLogs.action,
          resource: auditLogs.resource,
          resourceId: auditLogs.resourceId,
          description: auditLogs.description,
          previousData: auditLogs.previousData,
          newData: auditLogs.newData,
          ipAddress: auditLogs.ipAddress,
          userAgent: auditLogs.userAgent,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .where(whereClause)
        .orderBy(desc(auditLogs.createdAt))
        .limit(limitNum)
        .offset(offset),
      db
        .select({ count: count() })
        .from(auditLogs)
        .where(whereClause),
    ]);

    const total = totalResult?.count || 0;

    successResponse(res, 'Audit logs retrieved successfully', {
      logs,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get audit logs error`, { error });
    errorResponse(res, 'Failed to get audit logs', 500);
  }
}

/**
 * GET /admin/audit-logs/:id
 * Get single audit log by ID
 */
export async function getAuditLogById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const [log] = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.id, id))
      .limit(1);

    if (!log) {
      errorResponse(res, 'Audit log not found', 404);
      return;
    }

    successResponse(res, 'Audit log retrieved successfully', log);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get audit log by ID error`, { error });
    errorResponse(res, 'Failed to get audit log', 500);
  }
}

/**
 * GET /admin/stats
 * Get system-wide statistics
 */
export async function getSystemStats(req: Request, res: Response): Promise<void> {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      [userStats],
      [courseStats],
      [enrollmentStats],
      [paymentStats],
      recentUsers,
    ] = await Promise.all([
      // User stats
      db
        .select({
          total: count(),
          active: sql<number>`COUNT(*) FILTER (WHERE ${users.isActive} = true)`,
          verified: sql<number>`COUNT(*) FILTER (WHERE ${users.isEmailVerified} = true)`,
          blocked: sql<number>`COUNT(*) FILTER (WHERE ${users.isBlocked} = true)`,
          newThisWeek: sql<number>`COUNT(*) FILTER (WHERE ${users.createdAt} >= ${sevenDaysAgo})`,
          newThisMonth: sql<number>`COUNT(*) FILTER (WHERE ${users.createdAt} >= ${thirtyDaysAgo})`,
        })
        .from(users),

      // Course stats
      db
        .select({
          total: count(),
          published: sql<number>`COUNT(*) FILTER (WHERE ${courses.status} = 'published')`,
          draft: sql<number>`COUNT(*) FILTER (WHERE ${courses.status} = 'draft')`,
          archived: sql<number>`COUNT(*) FILTER (WHERE ${courses.status} = 'archived')`,
          featured: sql<number>`COUNT(*) FILTER (WHERE ${courses.isFeatured} = true)`,
        })
        .from(courses)
        .where(eq(courses.isDeleted, false)),

      // Enrollment stats
      db
        .select({
          total: count(),
          active: sql<number>`COUNT(*) FILTER (WHERE ${enrollments.status} = 'active')`,
          completed: sql<number>`COUNT(*) FILTER (WHERE ${enrollments.status} = 'completed')`,
          expired: sql<number>`COUNT(*) FILTER (WHERE ${enrollments.status} = 'expired')`,
          thisMonth: sql<number>`COUNT(*) FILTER (WHERE ${enrollments.createdAt} >= ${thirtyDaysAgo})`,
        })
        .from(enrollments),

      // Payment stats
      db
        .select({
          total: count(),
          totalRevenue: sql<number>`COALESCE(SUM(${payments.amount}), 0)`,
          captured: sql<number>`COUNT(*) FILTER (WHERE ${payments.status} = 'captured')`,
          refunded: sql<number>`COUNT(*) FILTER (WHERE ${payments.status} = 'refunded')`,
          revenueThisMonth: sql<number>`COALESCE(SUM(${payments.amount}) FILTER (WHERE ${payments.createdAt} >= ${thirtyDaysAgo} AND ${payments.status} = 'captured'), 0)`,
        })
        .from(payments),

      // Recent users
      db
        .select({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt))
        .limit(5),
    ]);

    successResponse(res, 'System stats retrieved successfully', {
      users: userStats,
      courses: courseStats,
      enrollments: enrollmentStats,
      payments: paymentStats,
      recentUsers,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get system stats error`, { error });
    errorResponse(res, 'Failed to get system stats', 500);
  }
}

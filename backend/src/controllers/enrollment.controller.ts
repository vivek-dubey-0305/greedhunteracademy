/**
 * Enrollment Controller
 * HTTP handlers for enrollment endpoints
 */

import type { Request, Response } from 'express';
import * as enrollmentService from '@/services/enrollment.service';
import { successResponse, errorResponse } from '@/utils/response';
import { logger } from '@/utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[EnrollmentController]';

// ==========================================
// User Endpoints
// ==========================================

/**
 * Get current user's enrollments
 */
export async function getMyEnrollments(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const enrollments = await enrollmentService.getUserEnrollments(userId);

    successResponse(res, 'Enrollments retrieved', { enrollments });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get my enrollments error`, { error });
    errorResponse(res, 'Failed to get enrollments', 500);
  }
}

/**
 * Check if current user is enrolled in a course
 */
export async function checkEnrollment(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const courseId = getRequiredParam(req, res, 'courseId');
    if (!courseId) return;

    const isEnrolled = await enrollmentService.isUserEnrolled(userId, courseId);
    const enrollment = isEnrolled
      ? await enrollmentService.getUserEnrollmentForCourse(userId, courseId)
      : null;

    successResponse(res, 'Enrollment status retrieved', { isEnrolled, enrollment });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Check enrollment error`, { error });
    errorResponse(res, 'Failed to check enrollment', 500);
  }
}

// ==========================================
// Admin Endpoints
// ==========================================

/**
 * Get all enrollments (admin)
 */
export async function getEnrollments(req: Request, res: Response): Promise<void> {
  try {
    const filters: enrollmentService.EnrollmentFilters = {
      userId: req.query.userId as string,
      courseId: req.query.courseId as string,
      batchId: req.query.batchId as string,
      status: req.query.status as any,
      search: req.query.search as string,
    };

    const pagination: enrollmentService.PaginationParams = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
      sortBy: req.query.sortBy as string,
      sortOrder: req.query.sortOrder as 'asc' | 'desc',
    };

    const result = await enrollmentService.getEnrollments(filters, pagination);

    successResponse(res, 'Enrollments retrieved', {
      enrollments: result.items,
      total: result.total,
      page: pagination.page,
      limit: pagination.limit,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get enrollments error`, { error });
    errorResponse(res, 'Failed to get enrollments', 500);
  }
}

/**
 * Get enrollment by ID (admin)
 */
export async function getEnrollmentById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const enrollment = await enrollmentService.getEnrollmentWithDetails(id);

    if (!enrollment) {
      errorResponse(res, 'Enrollment not found', 404);
      return;
    }

    successResponse(res, 'Enrollment retrieved', { enrollment });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get enrollment by ID error`, { error, id: req.params.id });
    errorResponse(res, 'Failed to get enrollment', 500);
  }
}

/**
 * Get user's enrollments (admin)
 */
export async function getUserEnrollments(req: Request, res: Response): Promise<void> {
  try {
    const userId = getRequiredParam(req, res, 'userId');
    if (!userId) return;
    const enrollments = await enrollmentService.getUserEnrollments(userId);

    successResponse(res, 'User enrollments retrieved', { enrollments });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get user enrollments error`, { error, userId: req.params.userId });
    errorResponse(res, 'Failed to get user enrollments', 500);
  }
}

/**
 * Get course enrollment stats (admin)
 */
export async function getCourseEnrollmentStats(req: Request, res: Response): Promise<void> {
  try {
    const courseId = getRequiredParam(req, res, 'courseId');
    if (!courseId) return;
    const stats = await enrollmentService.getCourseEnrollmentStats(courseId);

    successResponse(res, 'Course enrollment stats retrieved', stats);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get course stats error`, { error, courseId: req.params.courseId });
    errorResponse(res, 'Failed to get course stats', 500);
  }
}

/**
 * Create manual enrollment (admin)
 */
export async function createManualEnrollment(req: Request, res: Response): Promise<void> {
  try {
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const enrollment = await enrollmentService.createManualEnrollment(req.body, actor);

    successResponse(res, 'Enrollment created successfully', { enrollment }, 201);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to create enrollment';
    logger.error(`${LOG_PREFIX} Create manual enrollment error`, { error });
    errorResponse(res, errorMessage, 400);
  }
}

/**
 * Update enrollment status (admin)
 */
export async function updateEnrollmentStatus(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { status } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const enrollment = await enrollmentService.updateEnrollmentStatus(id, status, actor);

    if (!enrollment) {
      errorResponse(res, 'Enrollment not found', 404);
      return;
    }

    successResponse(res, 'Enrollment status updated', { enrollment });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update enrollment status error`, { error, id: req.params.id });
    errorResponse(res, 'Failed to update enrollment status', 500);
  }
}

/**
 * Extend enrollment expiry (admin)
 */
export async function extendEnrollment(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { expiresAt } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const enrollment = await enrollmentService.extendEnrollment(id, new Date(expiresAt), actor);

    if (!enrollment) {
      errorResponse(res, 'Enrollment not found', 404);
      return;
    }

    successResponse(res, 'Enrollment extended', { enrollment });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Extend enrollment error`, { error, id: req.params.id });
    errorResponse(res, 'Failed to extend enrollment', 500);
  }
}

/**
 * Cancel enrollment (admin)
 */
export async function cancelEnrollment(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const enrollment = await enrollmentService.cancelEnrollment(id, actor);

    if (!enrollment) {
      errorResponse(res, 'Enrollment not found', 404);
      return;
    }

    successResponse(res, 'Enrollment cancelled', { enrollment });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Cancel enrollment error`, { error, id: req.params.id });
    errorResponse(res, 'Failed to cancel enrollment', 500);
  }
}

/**
 * Delete enrollment (admin)
 */
export async function deleteEnrollment(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const deleted = await enrollmentService.deleteEnrollment(id, actor);

    if (!deleted) {
      errorResponse(res, 'Enrollment not found', 404);
      return;
    }

    successResponse(res, 'Enrollment deleted');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete enrollment error`, { error, id: req.params.id });
    errorResponse(res, 'Failed to delete enrollment', 500);
  }
}

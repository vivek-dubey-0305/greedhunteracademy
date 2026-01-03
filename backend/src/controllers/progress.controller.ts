/**
 * Progress Controller
 * Handles user learning progress endpoints
 */

import { Request, Response } from 'express';
import * as progressService from '../services/progress.service';
import * as enrollmentService from '../services/enrollment.service';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[ProgressController]';

// ============ USER ROUTES ============

/**
 * Get my overall learning progress
 */
export async function getMyProgress(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;

    const progress = await progressService.getUserOverallProgress(userId);

    successResponse(res, 'Progress retrieved successfully', progress);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting user progress`, { error });
    errorResponse(res, 'Failed to get progress', 500);
  }
}

/**
 * Get progress for a specific enrollment
 */
export async function getEnrollmentProgress(req: Request, res: Response): Promise<void> {
  try {
    const enrollmentId = getRequiredParam(req, res, 'enrollmentId');
    if (!enrollmentId) return;
    const userId = req.user!.userId;
    const role = req.user!.role;

    // Verify user owns this enrollment (unless admin)
    if (role !== 'admin') {
      const enrollment = await enrollmentService.getEnrollmentById(enrollmentId);
      if (!enrollment || enrollment.userId !== userId) {
        errorResponse(res, 'Enrollment not found', 404);
        return;
      }
    }

    const progress = await progressService.getEnrollmentProgress(enrollmentId);

    successResponse(res, 'Progress retrieved successfully', progress);
  } catch (error: any) {
    if (error.message === 'Enrollment not found') {
      errorResponse(res, error.message, 404);
      return;
    }
    logger.error(`${LOG_PREFIX} Error getting enrollment progress`, { error });
    errorResponse(res, 'Failed to get progress', 500);
  }
}

/**
 * Mark a submodule as complete
 */
export async function markSubmoduleComplete(req: Request, res: Response): Promise<void> {
  try {
    const enrollmentId = getRequiredParam(req, res, 'enrollmentId');
    if (!enrollmentId) return;
    const submoduleId = getRequiredParam(req, res, 'submoduleId');
    if (!submoduleId) return;
    const userId = req.user!.userId;

    // Verify user owns this enrollment
    const enrollment = await enrollmentService.getEnrollmentById(enrollmentId);
    if (!enrollment || enrollment.userId !== userId) {
      errorResponse(res, 'Enrollment not found', 404);
      return;
    }

    const progress = await progressService.markSubmoduleComplete(enrollmentId, submoduleId);

    successResponse(res, 'Submodule marked as complete', progress);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error marking submodule complete`, { error });
    errorResponse(res, 'Failed to update progress', 500);
  }
}

/**
 * Mark a submodule as incomplete
 */
export async function markSubmoduleIncomplete(req: Request, res: Response): Promise<void> {
  try {
    const enrollmentId = getRequiredParam(req, res, 'enrollmentId');
    if (!enrollmentId) return;
    const submoduleId = getRequiredParam(req, res, 'submoduleId');
    if (!submoduleId) return;
    const userId = req.user!.userId;

    // Verify user owns this enrollment
    const enrollment = await enrollmentService.getEnrollmentById(enrollmentId);
    if (!enrollment || enrollment.userId !== userId) {
      errorResponse(res, 'Enrollment not found', 404);
      return;
    }

    const progress = await progressService.markSubmoduleIncomplete(enrollmentId, submoduleId);

    successResponse(res, 'Submodule marked as incomplete', progress);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error marking submodule incomplete`, { error });
    errorResponse(res, 'Failed to update progress', 500);
  }
}

/**
 * Update submodule progress (partial completion)
 */
export async function updateSubmoduleProgress(req: Request, res: Response): Promise<void> {
  try {
    const enrollmentId = getRequiredParam(req, res, 'enrollmentId');
    if (!enrollmentId) return;
    const submoduleId = getRequiredParam(req, res, 'submoduleId');
    if (!submoduleId) return;
    const { progressPercentage } = req.body;
    const userId = req.user!.userId;

    // Verify user owns this enrollment
    const enrollment = await enrollmentService.getEnrollmentById(enrollmentId);
    if (!enrollment || enrollment.userId !== userId) {
      errorResponse(res, 'Enrollment not found', 404);
      return;
    }

    const progress = await progressService.updateSubmoduleProgress(
      enrollmentId,
      submoduleId,
      progressPercentage
    );

    successResponse(res, 'Progress updated successfully', progress);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error updating submodule progress`, { error });
    errorResponse(res, 'Failed to update progress', 500);
  }
}

// ============ ADMIN ROUTES ============

/**
 * Get progress statistics (admin)
 */
export async function getProgressStats(req: Request, res: Response): Promise<void> {
  try {
    const stats = await progressService.getProgressStats();
    successResponse(res, 'Progress stats retrieved successfully', stats);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting progress stats`, { error });
    errorResponse(res, 'Failed to get progress stats', 500);
  }
}

/**
 * Get course leaderboard
 */
export async function getCourseLeaderboard(req: Request, res: Response): Promise<void> {
  try {
    const courseId = getRequiredParam(req, res, 'courseId');
    if (!courseId) return;
    const { limit } = req.query;

    const leaderboard = await progressService.getCourseLeaderboard(
      courseId,
      limit ? parseInt(limit as string, 10) : 10
    );

    successResponse(res, 'Leaderboard retrieved successfully', leaderboard);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting leaderboard`, { error });
    errorResponse(res, 'Failed to get leaderboard', 500);
  }
}

/**
 * Get user's progress (admin view)
 */
export async function getUserProgress(req: Request, res: Response): Promise<void> {
  try {
    const userId = getRequiredParam(req, res, 'userId');
    if (!userId) return;

    const progress = await progressService.getUserOverallProgress(userId);

    successResponse(res, 'User progress retrieved successfully', progress);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting user progress (admin)`, { error });
    errorResponse(res, 'Failed to get user progress', 500);
  }
}

/**
 * Reset enrollment progress (admin)
 */
export async function resetEnrollmentProgress(req: Request, res: Response): Promise<void> {
  try {
    const enrollmentId = getRequiredParam(req, res, 'enrollmentId');
    if (!enrollmentId) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    await progressService.resetEnrollmentProgress(enrollmentId, actor);

    successResponse(res, 'Progress reset successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error resetting progress`, { error });
    errorResponse(res, 'Failed to reset progress', 500);
  }
}

/**
 * Review Controller
 * Handles review CRUD endpoints
 */

import { Request, Response } from 'express';
import * as reviewService from '../services/review.service';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { getRequiredParam } from '../utils/requestHelpers';

const LOG_PREFIX = '[ReviewController]';

// ============ PUBLIC ROUTES ============

/**
 * Get reviews for a course (public)
 */
export async function getCourseReviews(req: Request, res: Response): Promise<void> {
  try {
    const courseId = getRequiredParam(req, res, 'courseId');
    if (!courseId) return;

    const { page, limit } = req.query;

    const result = await reviewService.getCourseReviews(courseId, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Reviews retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting course reviews`, { error });
    errorResponse(res, 'Failed to get reviews', 500);
  }
}

/**
 * Get single review with replies
 */
export async function getReviewById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const review = await reviewService.getReviewWithReplies(id);

    if (!review) {
      errorResponse(res, 'Review not found', 404);
      return;
    }

    successResponse(res, 'Review retrieved successfully', review);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting review`, { error });
    errorResponse(res, 'Failed to get review', 500);
  }
}

// ============ USER ROUTES ============

/**
 * Get user's own reviews
 */
export async function getMyReviews(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const { page, limit } = req.query;

    const result = await reviewService.getUserReviews(userId, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Reviews retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting user reviews`, { error });
    errorResponse(res, 'Failed to get reviews', 500);
  }
}

/**
 * Create a review
 */
export async function createReview(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const { courseId, rating, comment } = req.body;

    // Check if user already reviewed this course
    const hasReviewed = await reviewService.hasUserReviewedCourse(userId, courseId);
    if (hasReviewed) {
      errorResponse(res, 'You have already reviewed this course', 400);
      return;
    }

    // Check if rating is valid
    if (rating < 1 || rating > 5) {
      errorResponse(res, 'Rating must be between 1 and 5', 400);
      return;
    }

    const review = await reviewService.createReview({
      userId,
      courseId,
      rating,
      comment,
    });

    successResponse(res, 'Review created successfully', review, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error creating review`, { error });
    errorResponse(res, 'Failed to create review', 500);
  }
}

/**
 * Reply to a review
 */
export async function replyToReview(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const userId = req.user!.userId;
    const { comment } = req.body;

    const reply = await reviewService.createReviewReply(id, userId, comment);

    if (!reply) {
      errorResponse(res, 'Review not found', 404);
      return;
    }

    successResponse(res, 'Reply created successfully', reply, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error replying to review`, { error });
    errorResponse(res, 'Failed to reply to review', 500);
  }
}

/**
 * Update a review (author only)
 */
export async function updateReview(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };
    const { rating, comment } = req.body;

    // Validate rating if provided
    if (rating !== undefined && (rating < 1 || rating > 5)) {
      errorResponse(res, 'Rating must be between 1 and 5', 400);
      return;
    }

    const review = await reviewService.updateReview(id, { rating, comment }, actor);

    if (!review) {
      errorResponse(res, 'Review not found', 404);
      return;
    }

    successResponse(res, 'Review updated successfully', review);
  } catch (error: any) {
    if (error.message === 'Not authorized to update this review') {
      errorResponse(res, error.message, 403);
      return;
    }
    logger.error(`${LOG_PREFIX} Error updating review`, { error });
    errorResponse(res, 'Failed to update review', 500);
  }
}

/**
 * Delete a review (author or admin)
 */
export async function deleteReview(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const deleted = await reviewService.deleteReview(id, actor);

    if (!deleted) {
      errorResponse(res, 'Review not found', 404);
      return;
    }

    successResponse(res, 'Review deleted successfully');
  } catch (error: any) {
    if (error.message === 'Not authorized to delete this review') {
      errorResponse(res, error.message, 403);
      return;
    }
    logger.error(`${LOG_PREFIX} Error deleting review`, { error });
    errorResponse(res, 'Failed to delete review', 500);
  }
}

// ============ ADMIN ROUTES ============

/**
 * Get all reviews (admin)
 */
export async function getReviews(req: Request, res: Response): Promise<void> {
  try {
    const { userId, courseId, rating, isVerified, search, page, limit } = req.query;

    const filters: any = {};
    if (userId) filters.userId = userId as string;
    if (courseId) filters.courseId = courseId as string;
    if (rating) filters.rating = parseInt(rating as string, 10);
    if (isVerified !== undefined) filters.isVerified = isVerified === 'true';
    if (search) filters.search = search as string;

    const result = await reviewService.getReviews(filters, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Reviews retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting reviews (admin)`, { error });
    errorResponse(res, 'Failed to get reviews', 500);
  }
}

/**
 * Get review statistics (admin)
 */
export async function getReviewStats(req: Request, res: Response): Promise<void> {
  try {
    const stats = await reviewService.getReviewStats();
    successResponse(res, 'Review stats retrieved successfully', stats);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting review stats`, { error });
    errorResponse(res, 'Failed to get review stats', 500);
  }
}

/**
 * Admin delete review
 */
export async function adminDeleteReview(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const deleted = await reviewService.deleteReview(id, actor);

    if (!deleted) {
      errorResponse(res, 'Review not found', 404);
      return;
    }

    successResponse(res, 'Review deleted successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error deleting review (admin)`, { error });
    errorResponse(res, 'Failed to delete review', 500);
  }
}

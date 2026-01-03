/**
 * Quiz Controller
 * HTTP handlers for quiz endpoints
 */

import type { Request, Response } from 'express';
import * as quizService from '@/services/quiz.service';
import { successResponse, errorResponse } from '@/utils/response';
import { logger } from '@/utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[QuizController]';

// ==========================================
// Public/User Endpoints
// ==========================================

/**
 * Get published quizzes
 */
export async function getQuizzes(req: Request, res: Response): Promise<void> {
  try {
    const filters: quizService.QuizFilters = {
      type: req.query.type as any,
      courseId: req.query.courseId as string,
      mode: req.query.mode as string,
      difficulty: req.query.difficulty as string,
      isFree: req.query.isFree === 'true',
      isFeatured: req.query.isFeatured === 'true' ? true : undefined,
      search: req.query.search as string,
    };

    const pagination: quizService.PaginationParams = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
      sortBy: req.query.sortBy as string,
      sortOrder: req.query.sortOrder as 'asc' | 'desc',
    };

    const result = await quizService.getPublishedQuizzes(filters, pagination);

    successResponse(res, 'Quizzes retrieved', {
      quizzes: result.items,
      total: result.total,
      page: pagination.page,
      limit: pagination.limit,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get quizzes error`, { error });
    errorResponse(res, 'Failed to get quizzes', 500);
  }
}

/**
 * Get quiz by slug (public)
 */
export async function getQuizBySlug(req: Request, res: Response): Promise<void> {
  try {
    const slug = getRequiredParam(req, res, 'slug');
    if (!slug) return;

    const quiz = await quizService.getQuizBySlug(slug);

    if (!quiz || quiz.status !== 'published') {
      errorResponse(res, 'Quiz not found', 404);
      return;
    }

    successResponse(res, 'Quiz retrieved', { quiz });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get quiz by slug error`, { error });
    errorResponse(res, 'Failed to get quiz', 500);
  }
}

/**
 * Get quiz for taking (authenticated)
 */
export async function getQuizForTaking(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const quiz = await quizService.getQuizForTaking(id);

    if (!quiz) {
      errorResponse(res, 'Quiz not found', 404);
      return;
    }

    if (quiz.status !== 'published') {
      errorResponse(res, 'Quiz is not available', 400);
      return;
    }

    successResponse(res, 'Quiz retrieved', { quiz });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get quiz for taking error`, { error });
    errorResponse(res, 'Failed to get quiz', 500);
  }
}

/**
 * Start quiz attempt
 */
export async function startAttempt(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const userId = req.user!.userId;

    const attempt = await quizService.startAttempt(
      id,
      userId,
      req.ip,
      req.get('User-Agent')
    );

    // Get quiz for taking
    const quiz = await quizService.getQuizForTaking(id);

    successResponse(res, 'Quiz attempt started', { attempt, quiz }, 201);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to start attempt';
    logger.error(`${LOG_PREFIX} Start attempt error`, { error });
    errorResponse(res, errorMessage, 400);
  }
}

/**
 * Submit quiz attempt
 */
export async function submitAttempt(req: Request, res: Response): Promise<void> {
  try {
    const attemptId = getRequiredParam(req, res, 'attemptId');
    if (!attemptId) return;

    const { answers } = req.body;
    const userId = req.user!.userId;

    // Verify ownership
    const attempt = await quizService.getAttemptById(attemptId);
    if (!attempt || attempt.userId !== userId) {
      errorResponse(res, 'Attempt not found', 404);
      return;
    }

    const result = await quizService.submitAttempt(attemptId, answers);

    successResponse(res, 'Quiz submitted successfully', { result });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to submit attempt';
    logger.error(`${LOG_PREFIX} Submit attempt error`, { error });
    errorResponse(res, errorMessage, 400);
  }
}

/**
 * Get user's attempts for a quiz
 */
export async function getMyAttempts(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const userId = req.user!.userId;

    const attempts = await quizService.getUserAttempts(id, userId);

    successResponse(res, 'Attempts retrieved', { attempts });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get my attempts error`, { error });
    errorResponse(res, 'Failed to get attempts', 500);
  }
}

/**
 * Get quiz leaderboard
 */
export async function getLeaderboard(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const limit = parseInt(req.query.limit as string) || 10;

    const leaderboard = await quizService.getQuizLeaderboard(id, limit);

    successResponse(res, 'Leaderboard retrieved', { leaderboard });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get leaderboard error`, { error });
    errorResponse(res, 'Failed to get leaderboard', 500);
  }
}

// ==========================================
// Admin/Instructor Endpoints
// ==========================================

/**
 * Get all quizzes (admin)
 */
export async function getQuizzesAdmin(req: Request, res: Response): Promise<void> {
  try {
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const filters: quizService.QuizFilters = {
      type: req.query.type as any,
      courseId: req.query.courseId as string,
      status: req.query.status as any,
      mode: req.query.mode as string,
      difficulty: req.query.difficulty as string,
      isFree: req.query.isFree === 'true' ? true : req.query.isFree === 'false' ? false : undefined,
      search: req.query.search as string,
      createdBy: actor.role === 'instructor' ? actor.userId : undefined,
    };

    const pagination: quizService.PaginationParams = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
    };

    const result = await quizService.getQuizzes(filters, pagination);

    successResponse(res, 'Quizzes retrieved', {
      quizzes: result.items,
      total: result.total,
      page: pagination.page,
      limit: pagination.limit,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get quizzes admin error`, { error });
    errorResponse(res, 'Failed to get quizzes', 500);
  }
}

/**
 * Get quiz by ID with questions (admin)
 */
export async function getQuizById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const actor = { userId: req.user!.userId, role: req.user!.role };

    const quiz = await quizService.getQuizWithQuestions(id);

    if (!quiz) {
      errorResponse(res, 'Quiz not found', 404);
      return;
    }

    // Instructors can only view their own quizzes
    if (actor.role === 'instructor' && quiz.createdBy !== actor.userId) {
      errorResponse(res, 'Not authorized', 403);
      return;
    }

    successResponse(res, 'Quiz retrieved', { quiz });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get quiz by ID error`, { error });
    errorResponse(res, 'Failed to get quiz', 500);
  }
}

/**
 * Create a quiz
 */
export async function createQuiz(req: Request, res: Response): Promise<void> {
  try {
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const quiz = await quizService.createQuiz(req.body, actor);

    successResponse(res, 'Quiz created successfully', { quiz }, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Create quiz error`, { error });
    errorResponse(res, 'Failed to create quiz', 500);
  }
}

/**
 * Update a quiz
 */
export async function updateQuiz(req: Request, res: Response): Promise<void> {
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

    // Verify ownership for instructors
    if (actor.role === 'instructor') {
      const existing = await quizService.getQuizById(id);
      if (!existing || existing.createdBy !== actor.userId) {
        errorResponse(res, 'Not authorized', 403);
        return;
      }
    }

    const quiz = await quizService.updateQuiz(id, req.body, actor);

    if (!quiz) {
      errorResponse(res, 'Quiz not found', 404);
      return;
    }

    successResponse(res, 'Quiz updated successfully', { quiz });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update quiz error`, { error });
    errorResponse(res, 'Failed to update quiz', 500);
  }
}

/**
 * Publish/unpublish a quiz
 */
export async function publishQuiz(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { publish } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    // Verify ownership for instructors
    if (actor.role === 'instructor') {
      const existing = await quizService.getQuizById(id);
      if (!existing || existing.createdBy !== actor.userId) {
        errorResponse(res, 'Not authorized', 403);
        return;
      }
    }

    const quiz = await quizService.publishQuiz(id, publish, actor);

    if (!quiz) {
      errorResponse(res, 'Quiz not found', 404);
      return;
    }

    successResponse(res, `Quiz ${publish ? 'published' : 'unpublished'} successfully`, { quiz });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Publish quiz error`, { error });
    errorResponse(res, 'Failed to publish quiz', 500);
  }
}

/**
 * Delete a quiz
 */
export async function deleteQuiz(req: Request, res: Response): Promise<void> {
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

    const deleted = await quizService.deleteQuiz(id, actor);

    if (!deleted) {
      errorResponse(res, 'Quiz not found', 404);
      return;
    }

    successResponse(res, 'Quiz deleted successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete quiz error`, { error });
    errorResponse(res, 'Failed to delete quiz', 500);
  }
}

// ==========================================
// Question Management
// ==========================================

/**
 * Get questions for a quiz
 */
export async function getQuestions(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const questions = await quizService.getQuestionsByQuiz(id);

    successResponse(res, 'Questions retrieved', { questions });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get questions error`, { error });
    errorResponse(res, 'Failed to get questions', 500);
  }
}

/**
 * Add a question
 */
export async function addQuestion(req: Request, res: Response): Promise<void> {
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

    const question = await quizService.addQuestion(
      { ...req.body, quizId: id },
      actor
    );

    successResponse(res, 'Question added successfully', { question }, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Add question error`, { error });
    errorResponse(res, 'Failed to add question', 500);
  }
}

/**
 * Update a question
 */
export async function updateQuestion(req: Request, res: Response): Promise<void> {
  try {
    const questionId = getRequiredParam(req, res, 'questionId');
    if (!questionId) return;

    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const question = await quizService.updateQuestion(questionId, req.body, actor);

    if (!question) {
      errorResponse(res, 'Question not found', 404);
      return;
    }

    successResponse(res, 'Question updated successfully', { question });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update question error`, { error });
    errorResponse(res, 'Failed to update question', 500);
  }
}

/**
 * Delete a question
 */
export async function deleteQuestion(req: Request, res: Response): Promise<void> {
  try {
    const questionId = getRequiredParam(req, res, 'questionId');
    if (!questionId) return;

    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const deleted = await quizService.deleteQuestion(questionId, actor);

    if (!deleted) {
      errorResponse(res, 'Question not found', 404);
      return;
    }

    successResponse(res, 'Question deleted successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete question error`, { error });
    errorResponse(res, 'Failed to delete question', 500);
  }
}

/**
 * Reorder questions
 */
export async function reorderQuestions(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const { orders } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    await quizService.reorderQuestions(id, orders, actor);

    successResponse(res, 'Questions reordered successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Reorder questions error`, { error });
    errorResponse(res, 'Failed to reorder questions', 500);
  }
}

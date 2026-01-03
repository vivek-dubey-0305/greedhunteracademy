/**
 * Quiz Routes
 * Quiz management endpoints
 */

import { Router } from 'express';
import * as quizController from '../controllers/quiz.controller';
import { authenticate, requireAdmin, requireAdminOrInstructor, optionalAuth } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { createQuizSchema, updateQuizSchema, publishQuizSchema, addQuizQuestionSchema, updateQuizQuestionSchema } from '../validators/quiz.schema';
import { idParamSchema, paginationSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Quiz filters schema
const quizFiltersSchema = paginationSchema.extend({
  type: z.enum(['global', 'course']).optional(),
  courseId: z.string().uuid().optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  mode: z.enum(['practice', 'exam', 'live', 'timed']).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard', 'expert']).optional(),
  isFree: z.string().optional(),
  isFeatured: z.string().optional(),
  search: z.string().optional(),
});

// Slug param schema
const slugParamSchema = z.object({
  slug: z.string().min(1),
});

// Attempt param schema
const attemptParamSchema = z.object({
  attemptId: z.string().uuid(),
});

// Question param schema
const questionParamSchema = z.object({
  questionId: z.string().uuid(),
});

// Submit attempt schema
const submitAttemptSchema = z.object({
  answers: z.array(z.object({
    questionId: z.string().uuid(),
    answer: z.union([z.string(), z.array(z.string())]),
  })),
});

// Reorder questions schema
const reorderQuestionsSchema = z.object({
  orders: z.array(z.object({
    questionId: z.string().uuid(),
    order: z.number().int().min(0),
  })),
});

// Public routes
router.get('/', optionalAuth, validateQuery(quizFiltersSchema), quizController.getQuizzes);
router.get('/slug/:slug', validateParams(slugParamSchema), quizController.getQuizBySlug);
router.get('/:id/leaderboard', validateParams(idParamSchema), quizController.getLeaderboard);

// User routes (authenticated)
router.get('/:id/take', authenticate, validateParams(idParamSchema), quizController.getQuizForTaking);
router.post('/:id/attempt', authenticate, validateParams(idParamSchema), quizController.startAttempt);
router.post('/attempt/:attemptId/submit', authenticate, validateParams(attemptParamSchema), validateBody(submitAttemptSchema), quizController.submitAttempt);
router.get('/:id/my-attempts', authenticate, validateParams(idParamSchema), quizController.getMyAttempts);

// Admin/Instructor routes
router.get('/admin/all', authenticate, requireAdminOrInstructor, validateQuery(quizFiltersSchema), quizController.getQuizzesAdmin);
router.get('/:id/admin', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), quizController.getQuizById);
router.post('/', authenticate, requireAdminOrInstructor, validateBody(createQuizSchema), quizController.createQuiz);
router.put('/:id', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), validateBody(updateQuizSchema), quizController.updateQuiz);
router.patch('/:id/publish', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), validateBody(publishQuizSchema), quizController.publishQuiz);

// Admin only
router.delete('/:id', authenticate, requireAdmin, validateParams(idParamSchema), quizController.deleteQuiz);

// Question management
router.get('/:id/questions', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), quizController.getQuestions);
router.post('/:id/questions', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), validateBody(addQuizQuestionSchema), quizController.addQuestion);
router.put('/:id/questions/:questionId', authenticate, requireAdminOrInstructor, validateParams(idParamSchema.extend({ questionId: z.string().uuid() })), validateBody(updateQuizQuestionSchema), quizController.updateQuestion);
router.delete('/:id/questions/:questionId', authenticate, requireAdminOrInstructor, validateParams(idParamSchema.extend({ questionId: z.string().uuid() })), quizController.deleteQuestion);
router.post('/:id/questions/reorder', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), validateBody(reorderQuestionsSchema), quizController.reorderQuestions);

export default router;

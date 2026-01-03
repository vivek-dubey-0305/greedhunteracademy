/**
 * Quiz Validators
 * Zod schemas for quiz endpoints
 */

import { z } from 'zod';
import { QUIZ_TYPES, QUIZ_MODES, QUIZ_DIFFICULTIES } from '../utils/constants';

// UUID regex pattern
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// ==========================================
// Quiz Management Schemas
// ==========================================

/**
 * Create quiz schema
 */
export const createQuizSchema = z.object({
  title: z.string()
    .min(3, 'Title must be at least 3 characters')
    .max(255, 'Title must be less than 255 characters'),
  slug: z.string()
    .min(3, 'Slug must be at least 3 characters')
    .max(255, 'Slug must be less than 255 characters')
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'),
  description: z.string()
    .max(5000, 'Description must be less than 5000 characters')
    .optional(),
  instructions: z.string()
    .max(5000, 'Instructions must be less than 5000 characters')
    .optional(),
  type: z.enum([QUIZ_TYPES.GLOBAL, QUIZ_TYPES.COURSE]),
  courseId: z.string()
    .regex(UUID_REGEX, 'Invalid course ID format')
    .optional(),
  lessonId: z.string()
    .max(100, 'Lesson ID must be less than 100 characters')
    .optional(),
  isFree: z.boolean().default(true),
  price: z.number()
    .nonnegative('Price must be non-negative')
    .max(100000, 'Price cannot exceed 100,000')
    .optional(),
  mode: z.enum([QUIZ_MODES.PRACTICE, QUIZ_MODES.EXAM, QUIZ_MODES.LIVE, QUIZ_MODES.TIMED])
    .default(QUIZ_MODES.PRACTICE),
  difficulty: z.enum([QUIZ_DIFFICULTIES.EASY, QUIZ_DIFFICULTIES.MEDIUM, QUIZ_DIFFICULTIES.HARD, QUIZ_DIFFICULTIES.EXPERT])
    .default(QUIZ_DIFFICULTIES.MEDIUM),
  settings: z.object({
    randomizeQuestions: z.boolean().default(false),
    randomizeOptions: z.boolean().default(false),
    showCorrectAnswers: z.boolean().default(true),
    showExplanations: z.boolean().default(true),
    allowReview: z.boolean().default(true),
    passingScore: z.number().int().min(0).max(100).default(40),
    maxAttempts: z.number().int().positive().max(10).optional(),
    showLeaderboard: z.boolean().default(true),
    enableNegativeMarking: z.boolean().default(false),
    negativeMarkingRatio: z.number().min(0).max(1).optional(),
  }).optional(),
  timeLimitMinutes: z.number()
    .int()
    .positive('Time limit must be positive')
    .max(180, 'Time limit cannot exceed 3 hours')
    .optional(),
  timePerQuestion: z.number()
    .int()
    .positive('Time per question must be positive')
    .max(600, 'Time per question cannot exceed 10 minutes')
    .optional(),
  scheduledAt: z.string().datetime().optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  thumbnailUrl: z.string().url().max(500).optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
  category: z.string().max(100).optional(),
  certificateOffered: z.boolean().default(false),
  certificateThreshold: z.number().int().min(0).max(100).optional(),
});

export type CreateQuizInput = z.infer<typeof createQuizSchema>;

/**
 * Update quiz schema
 */
export const updateQuizSchema = createQuizSchema.partial().extend({
  status: z.enum(['draft', 'published', 'archived']).optional(),
});

export type UpdateQuizInput = z.infer<typeof updateQuizSchema>;

/**
 * Publish/unpublish quiz schema
 */
export const publishQuizSchema = z.object({
  publish: z.boolean(),
});

export type PublishQuizInput = z.infer<typeof publishQuizSchema>;

// ==========================================
// Quiz Question Schemas
// ==========================================

/**
 * Add question to quiz schema
 */
export const addQuizQuestionSchema = z.object({
  quizId: z.string().regex(UUID_REGEX, 'Invalid quiz ID format'),
  type: z.enum(['multiple_choice', 'true_false', 'short_answer', 'essay', 'fill_blank', 'matching']),
  data: z.object({
    question: z.string().min(5, 'Question must be at least 5 characters').max(2000),
    options: z.array(z.string().max(500)).min(2).max(10).optional(),
    correctAnswer: z.union([z.string(), z.array(z.string())]).optional(),
    correctIndex: z.union([z.number().int(), z.array(z.number().int())]).optional(),
    explanation: z.string().max(2000).optional(),
    hints: z.array(z.string().max(500)).max(5).optional(),
    imageUrl: z.string().url().optional(),
    codeSnippet: z.string().max(5000).optional(),
    codeLanguage: z.string().max(50).optional(),
  }),
  points: z.number().int().positive().max(100).default(1),
  difficulty: z.string().max(20).optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
});

export type AddQuizQuestionInput = z.infer<typeof addQuizQuestionSchema>;

/**
 * Update question schema
 */
export const updateQuizQuestionSchema = addQuizQuestionSchema.omit({ quizId: true }).partial();

export type UpdateQuizQuestionInput = z.infer<typeof updateQuizQuestionSchema>;

// ==========================================
// Quiz Attempt Schemas
// ==========================================

/**
 * Start quiz attempt schema
 */
export const startQuizAttemptSchema = z.object({
  quizId: z.string().regex(UUID_REGEX, 'Invalid quiz ID format'),
  roomId: z.string().max(100).optional(), // For live quizzes
});

export type StartQuizAttemptInput = z.infer<typeof startQuizAttemptSchema>;

/**
 * Submit quiz answer schema
 */
export const submitQuizAnswerSchema = z.object({
  attemptId: z.string().regex(UUID_REGEX, 'Invalid attempt ID format'),
  questionId: z.string().regex(UUID_REGEX, 'Invalid question ID format'),
  answer: z.union([z.string(), z.array(z.string())]),
  timeSpent: z.number().int().nonnegative().optional(),
});

export type SubmitQuizAnswerInput = z.infer<typeof submitQuizAnswerSchema>;

/**
 * Complete quiz attempt schema
 */
export const completeQuizAttemptSchema = z.object({
  attemptId: z.string().regex(UUID_REGEX, 'Invalid attempt ID format'),
  answers: z.array(z.object({
    questionId: z.string().regex(UUID_REGEX),
    answer: z.union([z.string(), z.array(z.string())]),
    timeSpent: z.number().int().nonnegative().optional(),
  })).min(1, 'At least one answer is required'),
});

export type CompleteQuizAttemptInput = z.infer<typeof completeQuizAttemptSchema>;

// ==========================================
// Live Quiz Schemas
// ==========================================

/**
 * Create live quiz session schema
 */
export const createLiveQuizSessionSchema = z.object({
  quizId: z.string().regex(UUID_REGEX, 'Invalid quiz ID format'),
  title: z.string().min(3).max(255),
  description: z.string().max(1000).optional(),
  scheduledStartTime: z.string().datetime(),
  maxParticipants: z.number().int().positive().max(1000).default(1000),
  allowLateJoin: z.boolean().default(false),
  settings: z.object({
    showLiveLeaderboard: z.boolean().default(true),
    showCorrectAnswers: z.boolean().default(false),
    allowChatting: z.boolean().default(true),
    recordSession: z.boolean().default(false),
  }).optional(),
});

export type CreateLiveQuizSessionInput = z.infer<typeof createLiveQuizSessionSchema>;

/**
 * Join live quiz schema
 */
export const joinLiveQuizSchema = z.object({
  roomId: z.string().max(100, 'Invalid room ID'),
});

export type JoinLiveQuizInput = z.infer<typeof joinLiveQuizSchema>;

// ==========================================
// Query Schemas
// ==========================================

/**
 * Quiz list query schema
 */
export const quizListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  type: z.enum([QUIZ_TYPES.GLOBAL, QUIZ_TYPES.COURSE]).optional(),
  courseId: z.string().regex(UUID_REGEX).optional(),
  mode: z.enum([QUIZ_MODES.PRACTICE, QUIZ_MODES.EXAM, QUIZ_MODES.LIVE, QUIZ_MODES.TIMED]).optional(),
  difficulty: z.enum([QUIZ_DIFFICULTIES.EASY, QUIZ_DIFFICULTIES.MEDIUM, QUIZ_DIFFICULTIES.HARD, QUIZ_DIFFICULTIES.EXPERT]).optional(),
  isFree: z.coerce.boolean().optional(),
  isFeatured: z.coerce.boolean().optional(),
  search: z.string().max(100).optional(),
});

export type QuizListQuery = z.infer<typeof quizListQuerySchema>;

/**
 * Quiz attempt list query schema
 */
export const quizAttemptListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  quizId: z.string().regex(UUID_REGEX).optional(),
  userId: z.string().regex(UUID_REGEX).optional(),
  status: z.enum(['in_progress', 'submitted', 'abandoned', 'timed_out']).optional(),
});

export type QuizAttemptListQuery = z.infer<typeof quizAttemptListQuerySchema>;

// ==========================================
// UUID Param Schemas
// ==========================================

export const quizIdParamSchema = z.object({
  quizId: z.string().regex(UUID_REGEX, 'Invalid quiz ID format'),
});

export const questionIdParamSchema = z.object({
  questionId: z.string().regex(UUID_REGEX, 'Invalid question ID format'),
});

export const attemptIdParamSchema = z.object({
  attemptId: z.string().regex(UUID_REGEX, 'Invalid attempt ID format'),
});

export const roomIdParamSchema = z.object({
  roomId: z.string().max(100, 'Invalid room ID'),
});

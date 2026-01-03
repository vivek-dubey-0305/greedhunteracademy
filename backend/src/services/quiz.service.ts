/**
 * Quiz Service
 * Business logic for quiz management
 */

import { db } from '@/config/db';
import { quizzes, quizQuestions, quizAttempts, users } from '@/db/schema';
import type { Quiz, NewQuiz, QuizStatus, QuizQuestion, NewQuizQuestion, QuizAttempt } from '@/db/schema';
import { eq, and, sql, ilike, desc, asc, count, ne } from 'drizzle-orm';
import { logger } from '@/utils/logger';
import { getOrSet, deleteFromCache, TTL } from '@/utils/cache';
import { createAuditLog } from '@/utils/auditLog';

const LOG_PREFIX = '[QuizService]';

// Types
export interface QuizFilters {
  type?: 'global' | 'course';
  courseId?: string;
  status?: QuizStatus;
  mode?: string;
  difficulty?: string;
  isFree?: boolean;
  isFeatured?: boolean;
  search?: string;
  createdBy?: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface Actor {
  userId: string;
  email: string;
  role: string;
  ipAddress?: string;
  userAgent?: string;
}

// ==========================================
// Quiz Read Operations
// ==========================================

/**
 * Get all quizzes with filters
 */
export async function getQuizzes(
  filters: QuizFilters = {},
  pagination: PaginationParams = {}
): Promise<{ items: Quiz[]; total: number }> {
  const { type, courseId, status, mode, difficulty, isFree, isFeatured, search, createdBy } = filters;
  const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = pagination;
  const offset = (page - 1) * limit;

  const conditions: ReturnType<typeof eq>[] = [];

  if (type) conditions.push(eq(quizzes.type, type));
  if (courseId) conditions.push(eq(quizzes.courseId, courseId));
  if (status) conditions.push(eq(quizzes.status, status));
  if (mode) conditions.push(eq(quizzes.mode, mode as any));
  if (difficulty) conditions.push(eq(quizzes.difficulty, difficulty as any));
  if (isFree !== undefined) conditions.push(eq(quizzes.isFree, isFree));
  if (isFeatured !== undefined) conditions.push(eq(quizzes.isFeatured, isFeatured));
  if (createdBy) conditions.push(eq(quizzes.createdBy, createdBy));
  if (search) conditions.push(ilike(quizzes.title, `%${search}%`));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult] = await db
    .select({ count: count() })
    .from(quizzes)
    .where(whereClause);

  const items = await db
    .select()
    .from(quizzes)
    .where(whereClause)
    .orderBy(sortOrder === 'asc' ? asc(quizzes.createdAt) : desc(quizzes.createdAt))
    .limit(limit)
    .offset(offset);

  return { items, total: countResult?.count ?? 0 };
}

/**
 * Get published quizzes (public)
 */
export async function getPublishedQuizzes(
  filters: Omit<QuizFilters, 'status'> = {},
  pagination: PaginationParams = {}
): Promise<{ items: Quiz[]; total: number }> {
  return getQuizzes({ ...filters, status: 'published' }, pagination);
}

/**
 * Get quiz by ID
 */
export async function getQuizById(quizId: string): Promise<Quiz | null> {
  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(eq(quizzes.id, quizId));

  return quiz ?? null;
}

/**
 * Get quiz by slug
 */
export async function getQuizBySlug(slug: string): Promise<Quiz | null> {
  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(eq(quizzes.slug, slug));

  return quiz ?? null;
}

/**
 * Get quiz with questions
 */
export async function getQuizWithQuestions(quizId: string): Promise<any | null> {
  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(eq(quizzes.id, quizId));

  if (!quiz) return null;

  const questions = await db
    .select()
    .from(quizQuestions)
    .where(
      and(
        eq(quizQuestions.quizId, quizId),
        eq(quizQuestions.isActive, true)
      )
    )
    .orderBy(asc(quizQuestions.order));

  return { ...quiz, questions };
}

/**
 * Get quiz with questions for taking (hide correct answers)
 */
export async function getQuizForTaking(quizId: string): Promise<any | null> {
  const result = await getQuizWithQuestions(quizId);
  if (!result) return null;

  // Hide correct answers
  const sanitizedQuestions = result.questions.map((q: QuizQuestion) => ({
    id: q.id,
    type: q.type,
    points: q.points,
    order: q.order,
    data: {
      question: q.data.question,
      options: q.data.options,
      imageUrl: q.data.imageUrl,
      codeSnippet: q.data.codeSnippet,
      codeLanguage: q.data.codeLanguage,
      hints: q.data.hints,
      // Exclude: correctAnswer, correctIndex, explanation
    },
  }));

  return { ...result, questions: sanitizedQuestions };
}

// ==========================================
// Quiz Write Operations
// ==========================================

/**
 * Generate unique slug
 */
async function generateSlug(title: string, excludeId?: string): Promise<string> {
  let slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  let counter = 0;
  let finalSlug = slug;

  while (true) {
    const conditions = [eq(quizzes.slug, finalSlug)];
    if (excludeId) {
      conditions.push(ne(quizzes.id, excludeId));
    }

    const [existing] = await db
      .select({ id: quizzes.id })
      .from(quizzes)
      .where(and(...conditions));

    if (!existing) break;

    counter++;
    finalSlug = `${slug}-${counter}`;
  }

  return finalSlug;
}

/**
 * Create a quiz
 */
export async function createQuiz(
  data: Omit<NewQuiz, 'id' | 'slug' | 'createdAt' | 'updatedAt' | 'totalQuestions' | 'totalPoints' | 'totalAttempts' | 'averageScore'>,
  actor: Actor
): Promise<Quiz> {
  const slug = await generateSlug(data.title);

  const [quiz] = await db
    .insert(quizzes)
    .values({
      ...data,
      slug,
      createdBy: actor.userId,
      totalQuestions: 0,
      totalPoints: 0,
      totalAttempts: 0,
      averageScore: '0',
    })
    .returning();

  if (!quiz) throw new Error('Failed to create quiz');

  await createAuditLog({
    userId: actor.userId,
    action: 'create',
    resource: 'quiz',
    resourceId: quiz.id,
    description: `Created quiz "${quiz.title}"`,
    newData: quiz,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Quiz created`, { quizId: quiz.id, title: quiz.title });

  return quiz;
}

/**
 * Update a quiz
 */
export async function updateQuiz(
  quizId: string,
  data: Partial<NewQuiz>,
  actor: Actor
): Promise<Quiz | null> {
  const [existing] = await db
    .select()
    .from(quizzes)
    .where(eq(quizzes.id, quizId));

  if (!existing) return null;

  // Update slug if title changed
  let slug = existing.slug;
  if (data.title && data.title !== existing.title) {
    slug = await generateSlug(data.title, quizId);
  }

  const [quiz] = await db
    .update(quizzes)
    .set({
      ...data,
      slug,
      updatedAt: new Date(),
    })
    .where(eq(quizzes.id, quizId))
    .returning();

  if (!quiz) return null;

  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'quiz',
    resourceId: quiz.id,
    description: `Updated quiz "${quiz.title}"`,
    previousData: existing,
    newData: quiz,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Quiz updated`, { quizId: quiz.id });

  return quiz;
}

/**
 * Publish a quiz
 */
export async function publishQuiz(
  quizId: string,
  publish: boolean,
  actor: Actor
): Promise<Quiz | null> {
  const status: QuizStatus = publish ? 'published' : 'draft';

  const [quiz] = await db
    .update(quizzes)
    .set({
      status,
      isPublished: publish,
      publishedAt: publish ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(quizzes.id, quizId))
    .returning();

  if (!quiz) return null;

  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'quiz',
    resourceId: quiz.id,
    description: `${publish ? 'Published' : 'Unpublished'} quiz "${quiz.title}"`,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Quiz ${publish ? 'published' : 'unpublished'}`, { quizId });

  return quiz;
}

/**
 * Delete a quiz
 */
export async function deleteQuiz(quizId: string, actor: Actor): Promise<boolean> {
  const [existing] = await db
    .select()
    .from(quizzes)
    .where(eq(quizzes.id, quizId));

  if (!existing) return false;

  await db.delete(quizzes).where(eq(quizzes.id, quizId));

  await createAuditLog({
    userId: actor.userId,
    action: 'delete',
    resource: 'quiz',
    resourceId: quizId,
    description: `Deleted quiz "${existing.title}"`,
    previousData: existing,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Quiz deleted`, { quizId });

  return true;
}

// ==========================================
// Question Operations
// ==========================================

/**
 * Get questions for a quiz
 */
export async function getQuestionsByQuiz(quizId: string): Promise<QuizQuestion[]> {
  const questions = await db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.quizId, quizId))
    .orderBy(asc(quizQuestions.order));

  return questions;
}

/**
 * Get question by ID
 */
export async function getQuestionById(questionId: string): Promise<QuizQuestion | null> {
  const [question] = await db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.id, questionId));

  return question ?? null;
}

/**
 * Add a question to quiz
 */
export async function addQuestion(
  data: Omit<NewQuizQuestion, 'id' | 'createdAt' | 'updatedAt'>,
  actor: Actor
): Promise<QuizQuestion> {
  const [question] = await db
    .insert(quizQuestions)
    .values(data)
    .returning();

  if (!question) throw new Error('Failed to add question');

  // Update quiz stats
  await updateQuizStats(data.quizId);

  await createAuditLog({
    userId: actor.userId,
    action: 'create',
    resource: 'quiz_question',
    resourceId: question.id,
    description: `Added question to quiz ${data.quizId}`,
    newData: question,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Question added`, { questionId: question.id, quizId: data.quizId });

  return question;
}

/**
 * Update a question
 */
export async function updateQuestion(
  questionId: string,
  data: Partial<NewQuizQuestion>,
  actor: Actor
): Promise<QuizQuestion | null> {
  const [existing] = await db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.id, questionId));

  if (!existing) return null;

  const [question] = await db
    .update(quizQuestions)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(quizQuestions.id, questionId))
    .returning();

  if (!question) return null;

  // Update quiz stats if points changed
  if (data.points !== undefined) {
    await updateQuizStats(question.quizId);
  }

  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'quiz_question',
    resourceId: question.id,
    description: `Updated question in quiz ${question.quizId}`,
    previousData: existing,
    newData: question,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Question updated`, { questionId });

  return question;
}

/**
 * Delete a question
 */
export async function deleteQuestion(questionId: string, actor: Actor): Promise<boolean> {
  const [existing] = await db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.id, questionId));

  if (!existing) return false;

  await db.delete(quizQuestions).where(eq(quizQuestions.id, questionId));

  // Update quiz stats
  await updateQuizStats(existing.quizId);

  await createAuditLog({
    userId: actor.userId,
    action: 'delete',
    resource: 'quiz_question',
    resourceId: questionId,
    description: `Deleted question from quiz ${existing.quizId}`,
    previousData: existing,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Question deleted`, { questionId, quizId: existing.quizId });

  return true;
}

/**
 * Reorder questions
 */
export async function reorderQuestions(
  quizId: string,
  questionOrders: { questionId: string; order: number }[],
  actor: Actor
): Promise<void> {
  for (const { questionId, order } of questionOrders) {
    await db
      .update(quizQuestions)
      .set({ order })
      .where(eq(quizQuestions.id, questionId));
  }

  logger.info(`${LOG_PREFIX} Questions reordered`, { quizId, count: questionOrders.length });
}

/**
 * Update quiz stats
 */
async function updateQuizStats(quizId: string): Promise<void> {
  const [stats] = await db
    .select({
      totalQuestions: count(),
      totalPoints: sql<number>`COALESCE(SUM(${quizQuestions.points}), 0)`,
    })
    .from(quizQuestions)
    .where(
      and(
        eq(quizQuestions.quizId, quizId),
        eq(quizQuestions.isActive, true)
      )
    );

  await db
    .update(quizzes)
    .set({
      totalQuestions: stats?.totalQuestions ?? 0,
      totalPoints: stats?.totalPoints ?? 0,
      updatedAt: new Date(),
    })
    .where(eq(quizzes.id, quizId));
}

// ==========================================
// Attempt Operations
// ==========================================

/**
 * Start a quiz attempt
 */
export async function startAttempt(
  quizId: string,
  userId: string,
  ipAddress?: string,
  userAgent?: string
): Promise<QuizAttempt> {
  // Get quiz details
  const quiz = await getQuizById(quizId);
  if (!quiz) throw new Error('Quiz not found');
  if (quiz.status !== 'published') throw new Error('Quiz is not available');

  // Check max attempts
  const [attemptCount] = await db
    .select({ count: count() })
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.quizId, quizId),
        eq(quizAttempts.userId, userId)
      )
    );

  const maxAttempts = quiz.settings?.maxAttempts;
  if (maxAttempts && (attemptCount?.count ?? 0) >= maxAttempts) {
    throw new Error(`Maximum attempts (${maxAttempts}) reached`);
  }

  const attemptNumber = (attemptCount?.count ?? 0) + 1;

  const [attempt] = await db
    .insert(quizAttempts)
    .values({
      quizId,
      userId,
      attemptNumber,
      status: 'in_progress',
      totalQuestions: quiz.totalQuestions,
      answers: [],
      ipAddress: ipAddress ?? null,
      userAgent: userAgent ?? null,
    })
    .returning();

  if (!attempt) throw new Error('Failed to start attempt');

  logger.info(`${LOG_PREFIX} Quiz attempt started`, { attemptId: attempt.id, quizId, userId });

  return attempt;
}

/**
 * Submit quiz attempt
 */
export async function submitAttempt(
  attemptId: string,
  answers: { questionId: string; answer: string | string[] }[]
): Promise<QuizAttempt> {
  const [attempt] = await db
    .select()
    .from(quizAttempts)
    .where(eq(quizAttempts.id, attemptId));

  if (!attempt) throw new Error('Attempt not found');
  if (attempt.status !== 'in_progress') throw new Error('Attempt already submitted');

  // Get quiz questions
  const questions = await getQuestionsByQuiz(attempt.quizId);
  const questionMap = new Map(questions.map(q => [q.id, q]));

  // Grade answers
  let score = 0;
  let correctAnswers = 0;
  let wrongAnswers = 0;
  let skippedQuestions = 0;

  const gradedAnswers = answers.map(a => {
    const question = questionMap.get(a.questionId);
    if (!question) return { ...a, isCorrect: false, pointsEarned: 0 };

    // Check if answer is correct
    let isCorrect = false;
    const correctAnswer = question.data.correctAnswer;
    const correctIndex = question.data.correctIndex;

    if (Array.isArray(a.answer)) {
      // Multiple answer comparison
      if (Array.isArray(correctAnswer)) {
        isCorrect = a.answer.sort().join(',') === correctAnswer.sort().join(',');
      }
    } else if (correctIndex !== undefined) {
      // Index-based answer
      isCorrect = parseInt(a.answer) === correctIndex;
    } else {
      // String comparison
      isCorrect = a.answer.toLowerCase().trim() === String(correctAnswer).toLowerCase().trim();
    }

    const pointsEarned = isCorrect ? question.points : 0;
    score += pointsEarned;

    if (!a.answer || (Array.isArray(a.answer) && a.answer.length === 0)) {
      skippedQuestions++;
    } else if (isCorrect) {
      correctAnswers++;
    } else {
      wrongAnswers++;
    }

    return { ...a, isCorrect, pointsEarned };
  });

  // Get quiz for passing score
  const quiz = await getQuizById(attempt.quizId);
  const totalPoints = quiz?.totalPoints ?? 0;
  const percentage = totalPoints > 0 ? (score / totalPoints) * 100 : 0;
  const passingScore = quiz?.settings?.passingScore ?? 50;
  const isPassed = percentage >= passingScore;

  // Calculate time spent
  const timeSpent = Math.floor((Date.now() - attempt.startedAt.getTime()) / 1000);

  // Update attempt
  const [updatedAttempt] = await db
    .update(quizAttempts)
    .set({
      status: 'submitted',
      answers: gradedAnswers,
      score: String(score),
      percentage: String(percentage.toFixed(2)),
      correctAnswers,
      wrongAnswers,
      skippedQuestions,
      submittedAt: new Date(),
      timeSpent,
      isPassed,
      updatedAt: new Date(),
    })
    .where(eq(quizAttempts.id, attemptId))
    .returning();

  // Update quiz stats
  await db
    .update(quizzes)
    .set({
      totalAttempts: sql`${quizzes.totalAttempts} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(quizzes.id, attempt.quizId));

  logger.info(`${LOG_PREFIX} Quiz attempt submitted`, {
    attemptId,
    score,
    percentage,
    isPassed,
  });

  return updatedAttempt!;
}

/**
 * Get user's attempts for a quiz
 */
export async function getUserAttempts(quizId: string, userId: string): Promise<QuizAttempt[]> {
  const attempts = await db
    .select()
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.quizId, quizId),
        eq(quizAttempts.userId, userId)
      )
    )
    .orderBy(desc(quizAttempts.createdAt));

  return attempts;
}

/**
 * Get attempt by ID
 */
export async function getAttemptById(attemptId: string): Promise<QuizAttempt | null> {
  const [attempt] = await db
    .select()
    .from(quizAttempts)
    .where(eq(quizAttempts.id, attemptId));

  return attempt ?? null;
}

/**
 * Get quiz leaderboard
 */
export async function getQuizLeaderboard(quizId: string, limit: number = 10): Promise<any[]> {
  const leaderboard = await db
    .select({
      id: quizAttempts.id,
      userId: quizAttempts.userId,
      score: quizAttempts.score,
      percentage: quizAttempts.percentage,
      timeSpent: quizAttempts.timeSpent,
      submittedAt: quizAttempts.submittedAt,
      user: {
        id: users.id,
        name: users.name,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(quizAttempts)
    .leftJoin(users, eq(quizAttempts.userId, users.id))
    .where(
      and(
        eq(quizAttempts.quizId, quizId),
        eq(quizAttempts.status, 'submitted')
      )
    )
    .orderBy(desc(quizAttempts.percentage), asc(quizAttempts.timeSpent))
    .limit(limit);

  return leaderboard.map((entry, index) => ({
    ...entry,
    rank: index + 1,
  }));
}

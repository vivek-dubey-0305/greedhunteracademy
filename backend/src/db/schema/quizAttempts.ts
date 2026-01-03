/**
 * Quiz Attempts Schema
 * Tracks user attempts on quizzes
 */

import {
  pgTable,
  uuid,
  integer,
  text,
  timestamp,
  boolean as bool,
  jsonb,
  varchar,
  decimal,
} from 'drizzle-orm/pg-core';
import { quizzes } from './quizzes';
import { users } from './users';

export type AttemptStatus = 'in_progress' | 'submitted' | 'abandoned' | 'timed_out';

export const quizAttempts = pgTable('quiz_attempts', {
  id: uuid('id').defaultRandom().primaryKey(),

  // References
  quizId: uuid('quiz_id')
    .references(() => quizzes.id, { onDelete: 'cascade' })
    .notNull(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Attempt metadata
  attemptNumber: integer('attempt_number').notNull(), // 1st, 2nd, 3rd attempt
  status: varchar('status', { length: 20 }).$type<AttemptStatus>().default('in_progress').notNull(),

  // Answers (stored as JSON for flexibility)
  answers: jsonb('answers').$type<{
    questionId: string;
    answer: string | string[];
    isCorrect?: boolean;
    pointsEarned?: number;
    timeSpent?: number; // seconds spent on this question
  }[]>(),

  // Scoring
  score: decimal('score', { precision: 10, scale: 2 }).default('0'),
  percentage: decimal('percentage', { precision: 5, scale: 2 }).default('0'),
  totalQuestions: integer('total_questions').default(0),
  correctAnswers: integer('correct_answers').default(0),
  wrongAnswers: integer('wrong_answers').default(0),
  skippedQuestions: integer('skipped_questions').default(0),

  // Timing
  startedAt: timestamp('started_at').defaultNow().notNull(),
  submittedAt: timestamp('submitted_at'),
  timeSpent: integer('time_spent'), // Total time in seconds
  timeRemaining: integer('time_remaining'), // Remaining time when submitted

  // Live quiz data
  roomId: varchar('room_id', { length: 100 }), // For live quiz sessions
  rank: integer('rank'), // Real-time rank in live quiz

  // Device info (for security)
  ipAddress: varchar('ip_address', { length: 50 }),
  userAgent: text('user_agent'),

  // Flags
  isPassed: bool('is_passed').default(false),
  isCertificateIssued: bool('is_certificate_issued').default(false),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type QuizAttempt = typeof quizAttempts.$inferSelect;
export type NewQuizAttempt = typeof quizAttempts.$inferInsert;

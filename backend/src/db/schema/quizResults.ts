/**
 * Quiz Results Schema
 * Stores final results and rankings for quizzes (especially global quizzes)
 */

import {
  pgTable,
  uuid,
  integer,
  timestamp,
  jsonb,
  decimal,
  boolean as bool,
  text,
} from 'drizzle-orm/pg-core';
import { quizzes } from './quizzes';
import { users } from './users';
import { quizAttempts } from './quizAttempts';

export const quizResults = pgTable('quiz_results', {
  id: uuid('id').defaultRandom().primaryKey(),

  // References
  quizId: uuid('quiz_id')
    .references(() => quizzes.id, { onDelete: 'cascade' })
    .notNull(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  attemptId: uuid('attempt_id')
    .references(() => quizAttempts.id, { onDelete: 'cascade' }),

  // Best score tracking (for users with multiple attempts)
  bestScore: decimal('best_score', { precision: 10, scale: 2 }).notNull(),
  bestPercentage: decimal('best_percentage', { precision: 5, scale: 2 }).notNull(),
  bestAttemptNumber: integer('best_attempt_number').notNull(),

  // Rankings (for global quizzes)
  globalRank: integer('global_rank'), // Overall rank among all participants
  percentileRank: decimal('percentile_rank', { precision: 5, scale: 2 }), // Percentile

  // Statistics
  totalAttempts: integer('total_attempts').default(1).notNull(),
  averageScore: decimal('average_score', { precision: 10, scale: 2 }),
  totalTimeSpent: integer('total_time_spent'), // Total time across all attempts in seconds

  // Achievements
  isPassed: bool('is_passed').default(false),
  achievements: jsonb('achievements').$type<{
    firstAttempt?: boolean;
    perfectScore?: boolean;
    speedster?: boolean; // Completed very quickly
    persistent?: boolean; // Many attempts
  }>(),

  // Certificate
  certificateIssued: bool('certificate_issued').default(false),
  certificateId: text('certificate_id'),
  certificateUrl: text('certificate_url'),
  certificateData: jsonb('certificate_data').$type<{
    score: number;
    rank?: number;
    issuedAt: string;
    validUntil?: string;
  }>(),

  // Analytics (for performance insights)
  analyticsData: jsonb('analytics_data').$type<{
    strongAreas?: string[];
    weakAreas?: string[];
    averageTimePerQuestion?: number;
    accuracyByDifficulty?: {
      easy?: number;
      medium?: number;
      hard?: number;
    };
  }>(),

  // Timestamps
  firstAttemptAt: timestamp('first_attempt_at').notNull(),
  lastAttemptAt: timestamp('last_attempt_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type QuizResult = typeof quizResults.$inferSelect;
export type NewQuizResult = typeof quizResults.$inferInsert;

/**
 * Quizzes Schema
 * Supports both global (standalone) and course-related quizzes
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  decimal,
  integer,
  timestamp,
  boolean as bool,
  jsonb,
} from 'drizzle-orm/pg-core';
import { courses } from './courses';
import { users } from './users';

// Type definitions
export type QuizType = 'global' | 'course';
export type QuizMode = 'practice' | 'exam' | 'live' | 'timed';
export type QuizDifficulty = 'easy' | 'medium' | 'hard' | 'expert';
export type QuizStatus = 'draft' | 'published' | 'archived';

export const quizzes = pgTable('quizzes', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Basic info
  title: varchar('title', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).unique().notNull(),
  description: text('description'),
  instructions: text('instructions'),

  // Quiz type: global (standalone) or course-related
  type: varchar('type', { length: 20 }).$type<QuizType>().notNull(),
  
  // Course reference (null for global quizzes)
  courseId: uuid('course_id').references(() => courses.id, { onDelete: 'cascade' }),
  lessonId: varchar('lesson_id', { length: 100 }), // Reference to specific lesson in course

  // Creator
  createdBy: uuid('created_by').references(() => users.id).notNull(),

  // Pricing (for paid quizzes)
  isFree: bool('is_free').default(true).notNull(),
  price: decimal('price', { precision: 10, scale: 2 }).default('0'),
  currency: varchar('currency', { length: 10 }).default('INR'),

  // Quiz configuration
  mode: varchar('mode', { length: 20 }).$type<QuizMode>().default('practice').notNull(),
  difficulty: varchar('difficulty', { length: 20 }).$type<QuizDifficulty>().default('medium'),
  
  // Quiz settings (flexible JSON for advanced settings)
  settings: jsonb('settings').$type<{
    randomizeQuestions?: boolean;
    randomizeOptions?: boolean;
    showCorrectAnswers?: boolean;
    showExplanations?: boolean;
    allowReview?: boolean;
    passingScore?: number; // Percentage
    maxAttempts?: number;
    showLeaderboard?: boolean;
    enableNegativeMarking?: boolean;
    negativeMarkingRatio?: number; // e.g., 0.25 for -1/4
  }>(),

  // Timing
  timeLimitMinutes: integer('time_limit_minutes'), // null for untimed
  timePerQuestion: integer('time_per_question'), // seconds per question for live mode

  // Scheduling (for live quizzes)
  scheduledAt: timestamp('scheduled_at'),
  startsAt: timestamp('starts_at'),
  endsAt: timestamp('ends_at'),

  // Statistics
  totalQuestions: integer('total_questions').default(0),
  totalPoints: integer('total_points').default(0),
  totalAttempts: integer('total_attempts').default(0),
  averageScore: decimal('average_score', { precision: 5, scale: 2 }).default('0'),

  // Media
  thumbnailUrl: varchar('thumbnail_url', { length: 500 }),
  
  // Status and visibility
  status: varchar('status', { length: 20 }).$type<QuizStatus>().default('draft').notNull(),
  isPublished: bool('is_published').default(false).notNull(),
  isFeatured: bool('is_featured').default(false).notNull(),

  // Tags and categorization
  tags: jsonb('tags').$type<string[]>(),
  category: varchar('category', { length: 100 }),

  // Certificates (for global quizzes with high scores)
  certificateOffered: bool('certificate_offered').default(false),
  certificateThreshold: integer('certificate_threshold'), // Minimum score % for certificate

  // Timestamps
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type Quiz = typeof quizzes.$inferSelect;
export type NewQuiz = typeof quizzes.$inferInsert;

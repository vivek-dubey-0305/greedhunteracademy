/**
 * Quiz Questions Schema
 * Questions belonging to quizzes
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  jsonb,
  serial,
  timestamp,
  boolean as bool,
} from 'drizzle-orm/pg-core';
import { quizzes } from './quizzes';

// Type definitions
export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer' | 'essay' | 'fill_blank' | 'matching';

// Question data structure (flexible for different question types)
export type QuestionData = {
  question: string;
  options?: string[]; // For multiple choice
  correctAnswer?: string | string[]; // Answer key
  correctIndex?: number | number[]; // Index of correct option(s)
  explanation?: string;
  hints?: string[];
  imageUrl?: string;
  codeSnippet?: string;
  codeLanguage?: string;
};

export const quizQuestions = pgTable('quiz_questions', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Quiz reference
  quizId: uuid('quiz_id')
    .references(() => quizzes.id, { onDelete: 'cascade' })
    .notNull(),

  // Question details
  type: varchar('type', { length: 20 }).$type<QuestionType>().notNull(),
  data: jsonb('data').$type<QuestionData>().notNull(),

  // Configuration
  points: integer('points').default(1).notNull(),
  order: serial('order').notNull(), // Auto-incrementing order
  isActive: bool('is_active').default(true).notNull(),

  // Metadata
  difficulty: varchar('difficulty', { length: 20 }),
  tags: jsonb('tags').$type<string[]>(),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type QuizQuestion = typeof quizQuestions.$inferSelect;
export type NewQuizQuestion = typeof quizQuestions.$inferInsert;

/**
 * Course Submodules Schema
 * Represents content items within a lesson
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  timestamp,
  boolean as bool,
  jsonb,
} from 'drizzle-orm/pg-core';
import { courseLessons } from './courseLessons';

// Content types for submodules
export type SubmoduleContentType = 'video' | 'article' | 'quiz' | 'assignment' | 'download' | 'link';

export const courseSubmodules = pgTable('course_submodules', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Lesson reference
  lessonId: uuid('lesson_id')
    .references(() => courseLessons.id, { onDelete: 'cascade' })
    .notNull(),

  // Submodule details
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),

  // Content type
  contentType: varchar('content_type', { length: 50 })
    .$type<SubmoduleContentType>()
    .notNull()
    .default('video'),

  // Content URL/data (YouTube link, file URL, etc.)
  contentUrl: varchar('content_url', { length: 500 }),
  
  // For embedded content (quizzes, assignments)
  contentData: jsonb('content_data'),

  // Ordering within lesson
  sortOrder: integer('sort_order').default(0).notNull(),
  submoduleNumber: integer('submodule_number').notNull(),

  // Duration estimate (in minutes)
  durationMinutes: integer('duration_minutes').default(0),

  // Preview access (can view without enrollment)
  isPreview: bool('is_preview').default(false).notNull(),
  
  // Status
  isPublished: bool('is_published').default(false).notNull(),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type CourseSubmodule = typeof courseSubmodules.$inferSelect;
export type NewCourseSubmodule = typeof courseSubmodules.$inferInsert;

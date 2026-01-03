/**
 * Course Lessons Schema
 * Represents main modules/sections within a course
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  timestamp,
  boolean as bool,
} from 'drizzle-orm/pg-core';
import { courses } from './courses';

export const courseLessons = pgTable('course_lessons', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Course reference
  courseId: uuid('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),

  // Lesson details
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),

  // Ordering within course
  sortOrder: integer('sort_order').default(0).notNull(),
  lessonNumber: integer('lesson_number').notNull(),

  // Duration estimate (in minutes)
  durationMinutes: integer('duration_minutes').default(0),

  // Status
  isPublished: bool('is_published').default(false).notNull(),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type CourseLesson = typeof courseLessons.$inferSelect;
export type NewCourseLesson = typeof courseLessons.$inferInsert;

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
import { courseLessons } from './courseLessons';

// Type definitions
export type ResourceType = 'youtube' | 'download' | 'document' | 'link';

export const courseResources = pgTable('course_resources', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Course reference
  courseId: uuid('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),

  // Lesson reference (optional - for better organization)
  lessonId: uuid('lesson_id').references(() => courseLessons.id, { onDelete: 'cascade' }),

  // Resource details
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),

  // Resource type
  type: varchar('type', { length: 20 })
    .$type<ResourceType>()
    .notNull(),

  // URL (YouTube link, download link, etc.)
  url: varchar('url', { length: 500 }).notNull(),

  // For downloads - file info
  fileName: varchar('file_name', { length: 255 }),
  fileSize: integer('file_size'), // In bytes
  mimeType: varchar('mime_type', { length: 100 }),

  // Ordering
  sortOrder: integer('sort_order').default(0).notNull(),

  // Access control
  isPreview: bool('is_preview').default(false).notNull(), // Can be viewed without enrollment

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type CourseResource = typeof courseResources.$inferSelect;
export type NewCourseResource = typeof courseResources.$inferInsert;

/**
 * Assignments Schema
 * Course-related assignments with submission tracking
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
  decimal,
} from 'drizzle-orm/pg-core';
import { courses } from './courses';
import { users } from './users';

export type AssignmentType = 'text' | 'file' | 'both' | 'link' | 'code';
export type AssignmentStatus = 'draft' | 'published' | 'archived';

export const assignments = pgTable('assignments', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Basic info
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  instructions: text('instructions'),

  // Course reference
  courseId: uuid('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),
  lessonId: varchar('lesson_id', { length: 100 }), // Reference to specific lesson

  // Creator
  createdBy: uuid('created_by')
    .references(() => users.id)
    .notNull(),

  // Assignment type
  type: varchar('type', { length: 20 }).$type<AssignmentType>().default('text').notNull(),

  // Grading
  maxPoints: integer('max_points').default(100).notNull(),
  passingScore: integer('passing_score'), // Minimum points to pass
  isRequired: bool('is_required').default(true).notNull(), // Required for course completion

  // Timing
  dueDate: timestamp('due_date'),
  gracePeriod: integer('grace_period'), // Grace period in minutes after due date
  estimatedTime: integer('estimated_time'), // Estimated time to complete in minutes

  // Settings (flexible JSON for various configurations)
  settings: jsonb('settings').$type<{
    allowLateSubmission?: boolean;
    latePenalty?: number; // Percentage penalty per day
    maxFileSize?: number; // MB
    allowedFileTypes?: string[];
    maxFiles?: number;
    requireAllFiles?: boolean;
    plagiarismCheck?: boolean;
    autoGrading?: boolean;
    peerReview?: boolean;
    reviewCount?: number; // Number of peer reviews required
  }>(),

  // Resources and materials
  resources: jsonb('resources').$type<{
    type: 'link' | 'file' | 'video';
    title: string;
    url: string;
  }[]>(),
  sampleSubmission: text('sample_submission'),

  // Grading rubrics
  rubrics: jsonb('rubrics').$type<{
    criterion: string;
    maxPoints: number;
    description?: string;
  }[]>(),

  // Statistics
  totalSubmissions: integer('total_submissions').default(0),
  gradedSubmissions: integer('graded_submissions').default(0),
  averageScore: decimal('average_score', { precision: 5, scale: 2 }).default('0'),

  // Status
  status: varchar('status', { length: 20 }).$type<AssignmentStatus>().default('draft').notNull(),
  isPublished: bool('is_published').default(false).notNull(),

  // Metadata
  tags: jsonb('tags').$type<string[]>(),
  difficulty: varchar('difficulty', { length: 20 }).default('medium'),

  // Timestamps
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type Assignment = typeof assignments.$inferSelect;
export type NewAssignment = typeof assignments.$inferInsert;

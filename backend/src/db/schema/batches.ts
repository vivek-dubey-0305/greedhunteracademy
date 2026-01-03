import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  boolean as bool,
  text,
} from 'drizzle-orm/pg-core';
import { courses } from './courses';
import { users } from './users';

// Type definitions
export type BatchStatus = 'upcoming' | 'ongoing' | 'completed' | 'cancelled';

export const batches = pgTable('batches', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Course reference (only for live courses)
  courseId: uuid('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),

  // Instructor reference
  instructorId: uuid('instructor_id').references(() => users.id),

  // Batch info
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),

  // Schedule
  startDate: timestamp('start_date').notNull(),
  endDate: timestamp('end_date'),

  // Google Meet link (NEVER exposed directly via API)
  meetLink: varchar('meet_link', { length: 500 }),

  // Seat management
  // ⚠️ IMPORTANT: Seat count is DERIVED from enrollments table
  // Never store currentEnrollment - always count via transaction
  seatLimit: integer('seat_limit').default(95).notNull(),

  // Lock status (auto-locked when full, can be manually locked by admin)
  isLocked: bool('is_locked').default(false).notNull(),
  lockedAt: timestamp('locked_at'),
  lockedReason: varchar('locked_reason', { length: 255 }),

  // Batch status
  status: varchar('status', { length: 20 })
    .$type<BatchStatus>()
    .default('upcoming')
    .notNull(),

  // Timing (for class schedule display)
  classTime: varchar('class_time', { length: 50 }), // e.g., "10:00 AM - 12:00 PM"
  classDays: varchar('class_days', { length: 100 }), // e.g., "Mon, Wed, Fri"
  timezone: varchar('timezone', { length: 50 }).default('Asia/Kolkata'),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type Batch = typeof batches.$inferSelect;
export type NewBatch = typeof batches.$inferInsert;

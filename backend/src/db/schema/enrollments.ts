import {
  pgTable,
  uuid,
  timestamp,
  varchar,
  unique,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { courses } from './courses';
import { batches } from './batches';

// Type definitions
export type EnrollmentStatus = 'active' | 'expired' | 'cancelled' | 'refunded';

export const enrollments = pgTable('enrollments', {
  id: uuid('id').defaultRandom().primaryKey(),

  // User reference
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Course reference
  courseId: uuid('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),

  // Batch reference (only for live courses)
  batchId: uuid('batch_id')
    .references(() => batches.id, { onDelete: 'set null' }),

  // Payment reference (for audit trail)
  paymentId: uuid('payment_id'),

  // Enrollment status
  status: varchar('status', { length: 20 })
    .$type<EnrollmentStatus>()
    .default('active')
    .notNull(),

  // Access control
  expiresAt: timestamp('expires_at'), // For time-limited access
  accessGrantedAt: timestamp('access_granted_at').defaultNow().notNull(),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ([
  // Prevent duplicate enrollments for same user-course combination
  unique('unique_user_course').on(t.userId, t.courseId),
]));

export type Enrollment = typeof enrollments.$inferSelect;
export type NewEnrollment = typeof enrollments.$inferInsert;

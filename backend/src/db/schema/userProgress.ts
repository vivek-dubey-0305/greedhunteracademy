import {
  pgTable,
  uuid,
  integer,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import { enrollments } from './enrollments';
import { courseSubmodules } from './courseSubmodules';

export const userProgress = pgTable('user_progress', {
  id: uuid('id').defaultRandom().primaryKey(),
  enrollmentId: uuid('enrollment_id')
    .references(() => enrollments.id, { onDelete: 'cascade' })
    .notNull(),
  submoduleId: uuid('submodule_id')
    .references(() => courseSubmodules.id, { onDelete: 'cascade' })
    .notNull(),
  completedAt: timestamp('completed_at'),
  progressPercentage: integer('progress_percentage').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ([
  unique('unique_enrollment_submodule').on(t.enrollmentId, t.submoduleId),
]));

export type UserProgress = typeof userProgress.$inferSelect;
export type NewUserProgress = typeof userProgress.$inferInsert;
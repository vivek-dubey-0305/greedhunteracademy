import {
  pgTable,
  uuid,
  integer,
  text,
  boolean as bool,
  timestamp,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { courses } from './courses';

export const reviews: any = pgTable('reviews', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  courseId: uuid('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),
  parentId: uuid('parent_id').references(() => reviews.id as any, { onDelete: 'cascade' }), // For nested replies
  rating: integer('rating'), // 1-5, null for replies
  comment: text('comment').notNull(),
  isVerified: bool('is_verified').default(false).notNull(), // Verified purchase
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type Review = typeof reviews.$inferSelect;
export type NewReview = typeof reviews.$inferInsert;
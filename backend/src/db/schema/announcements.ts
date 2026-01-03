import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  boolean as bool,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { courses } from './courses';
import { batches } from './batches';

// Type definitions
export type AnnouncementType = 'general' | 'course' | 'batch' | 'maintenance' | 'update';
export type AnnouncementPriority = 'low' | 'normal' | 'high' | 'urgent';

export const announcements = pgTable('announcements', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Admin who created the announcement
  adminId: uuid('admin_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Content
  title: varchar('title', { length: 255 }).notNull(),
  content: text('content').notNull(),
  excerpt: varchar('excerpt', { length: 500 }), // Short preview

  // Type and priority
  type: varchar('type', { length: 20 })
    .$type<AnnouncementType>()
    .default('general')
    .notNull(),

  priority: varchar('priority', { length: 20 })
    .$type<AnnouncementPriority>()
    .default('normal')
    .notNull(),

  // Targeting (optional - for course/batch specific announcements)
  courseId: uuid('course_id').references(() => courses.id, { onDelete: 'cascade' }),
  batchId: uuid('batch_id').references(() => batches.id, { onDelete: 'cascade' }),

  // Visibility
  isActive: bool('is_active').default(true).notNull(),
  isPinned: bool('is_pinned').default(false).notNull(),

  // Scheduling
  publishAt: timestamp('publish_at'),
  expiresAt: timestamp('expires_at'),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type Announcement = typeof announcements.$inferSelect;
export type NewAnnouncement = typeof announcements.$inferInsert;

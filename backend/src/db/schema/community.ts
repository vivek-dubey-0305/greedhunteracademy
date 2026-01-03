import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  boolean as bool,
  integer,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { courses } from './courses';

// Type definitions
export type PostType = 'discussion' | 'announcement' | 'question' | 'resource';

export const communityPosts = pgTable('community_posts', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Author
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Optional course context (for course-specific discussions)
  courseId: uuid('course_id')
    .references(() => courses.id, { onDelete: 'cascade' }),

  // Post content
  title: varchar('title', { length: 255 }),
  content: text('content').notNull(),

  // Post type
  type: varchar('type', { length: 20 })
    .$type<PostType>()
    .default('discussion')
    .notNull(),

  // Announcement flag (for admin posts)
  isAnnouncement: bool('is_announcement').default(false).notNull(),
  isPinned: bool('is_pinned').default(false).notNull(),

  // Engagement metrics
  likesCount: integer('likes_count').default(0).notNull(),
  commentsCount: integer('comments_count').default(0).notNull(),

  // Moderation
  isHidden: bool('is_hidden').default(false).notNull(),
  hiddenReason: varchar('hidden_reason', { length: 255 }),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const communityComments = pgTable('community_comments', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Post reference
  postId: uuid('post_id')
    .references(() => communityPosts.id, { onDelete: 'cascade' })
    .notNull(),

  // Author
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Parent comment (for nested replies)
  parentId: uuid('parent_id'),

  // Content
  content: text('content').notNull(),

  // Engagement
  likesCount: integer('likes_count').default(0).notNull(),

  // Moderation
  isHidden: bool('is_hidden').default(false).notNull(),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type CommunityPost = typeof communityPosts.$inferSelect;
export type NewCommunityPost = typeof communityPosts.$inferInsert;
export type CommunityComment = typeof communityComments.$inferSelect;
export type NewCommunityComment = typeof communityComments.$inferInsert;

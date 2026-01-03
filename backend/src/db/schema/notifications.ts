import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  boolean as bool,
  jsonb,
} from 'drizzle-orm/pg-core';
import { users } from './users';

// Type definitions
export type NotificationType = 'email' | 'inapp' | 'push' | 'sms';
export type NotificationCategory = 
  | 'enrollment' 
  | 'payment' 
  | 'class_reminder'
  | 'reminder'
  | 'announcement' 
  | 'ticket' 
  | 'community'
  | 'marketing'
  | 'support'
  | 'system';

export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),

  // User reference
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Notification channel
  type: varchar('type', { length: 20 })
    .$type<NotificationType>()
    .notNull(),

  // Categorization
  category: varchar('category', { length: 30 })
    .$type<NotificationCategory>()
    .default('system')
    .notNull(),

  // Content
  title: varchar('title', { length: 255 }),
  message: text('message').notNull(),

  // Rich data (JSON payload for frontend rendering)
  data: jsonb('data'), // e.g., { courseId: "...", batchId: "...", actionUrl: "..." }

  // State
  isRead: bool('is_read').default(false).notNull(),
  readAt: timestamp('read_at'),

  // Delivery tracking (for email/push)
  isSent: bool('is_sent').default(false).notNull(),
  sentAt: timestamp('sent_at'),
  failedAt: timestamp('failed_at'),
  failureReason: text('failure_reason'),

  // Action URL (for click-through)
  actionUrl: varchar('action_url', { length: 500 }),

  // Expiry (optional - auto-hide old notifications)
  expiresAt: timestamp('expires_at'),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

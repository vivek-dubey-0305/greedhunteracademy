import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  boolean as bool,
  jsonb,
} from 'drizzle-orm/pg-core';

// Type definitions
export type TemplateChannel = 'email' | 'push' | 'inapp' | 'sms';

export const notificationTemplates = pgTable('notification_templates', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Unique template key (e.g., 'enrollment_success', 'payment_failed', 'class_reminder')
  key: varchar('key', { length: 100 }).unique().notNull(),

  // Display name for admin UI
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),

  // Channel type
  channel: varchar('channel', { length: 20 })
    .$type<TemplateChannel>()
    .notNull(),

  // Email specific
  subject: varchar('subject', { length: 255 }),

  // Template body (supports variables like {{userName}}, {{courseName}})
  body: text('body').notNull(),

  // HTML version for email
  htmlBody: text('html_body'),

  // Available variables for this template (for documentation)
  variables: jsonb('variables'), // e.g., ["userName", "courseName", "batchName", "meetLink"]

  // Active state
  isActive: bool('is_active').default(true).notNull(),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type NotificationTemplate = typeof notificationTemplates.$inferSelect;
export type NewNotificationTemplate = typeof notificationTemplates.$inferInsert;

// Predefined template keys for type safety
export const TEMPLATE_KEYS = {
  // Enrollment
  ENROLLMENT_SUCCESS: 'enrollment_success',
  ENROLLMENT_FAILED: 'enrollment_failed',

  // Payment
  PAYMENT_SUCCESS: 'payment_success',
  PAYMENT_FAILED: 'payment_failed',
  PAYMENT_REFUNDED: 'payment_refunded',

  // Class reminders
  CLASS_REMINDER_1HR: 'class_reminder_1hr',
  CLASS_REMINDER_24HR: 'class_reminder_24hr',
  CLASS_STARTING: 'class_starting',

  // Announcements
  NEW_ANNOUNCEMENT: 'new_announcement',
  COURSE_UPDATE: 'course_update',

  // Tickets
  TICKET_CREATED: 'ticket_created',
  TICKET_REPLIED: 'ticket_replied',
  TICKET_RESOLVED: 'ticket_resolved',

  // Community
  POST_REPLY: 'post_reply',
  POST_MENTION: 'post_mention',

  // Account
  WELCOME: 'welcome',
  EMAIL_VERIFICATION: 'email_verification',
  PASSWORD_RESET: 'password_reset',
} as const;

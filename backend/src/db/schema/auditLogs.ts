import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
} from 'drizzle-orm/pg-core';
import { users } from './users';

// Type definitions - comprehensive list of audit actions
export type AuditAction = 
  // Generic actions
  | 'create' 
  | 'update' 
  | 'delete' 
  // Auth actions
  | 'login'
  | 'user_login' 
  | 'logout'
  | 'password_reset'
  | 'password_changed'
  // User actions
  | 'user_created'
  | 'user_updated'
  | 'user_blocked'
  | 'user_unblocked'
  | 'settings_changed'
  // Course actions
  | 'course_created'
  | 'course_updated'
  | 'course_deleted'
  | 'course_published'
  | 'course_unpublished'
  // Batch actions
  | 'batch_created'
  | 'batch_updated'
  | 'batch_deleted'
  | 'batch_locked'
  | 'batch_unlocked'
  | 'batch_status_changed'
  // Enrollment actions
  | 'enroll'
  | 'enrollment_created'
  | 'enrollment_cancelled'
  // Payment actions
  | 'payment'
  | 'payment_created'
  | 'payment_captured'
  | 'payment_failed'
  | 'refund'
  | 'refund_initiated'
  | 'refund_processed'
  // Other actions
  | 'lock'
  | 'unlock'
  | 'block'
  | 'unblock';

export type AuditResource = 
  | 'user' 
  | 'course' 
  | 'batch' 
  | 'enrollment' 
  | 'payment' 
  | 'ticket'
  | 'announcement'
  | 'community_post'
  | 'community_comment'
  | 'coupon'
  | 'quiz'
  | 'quiz_question'
  | 'assignment'
  | 'assignment_submission'
  | 'certificate'
  | 'review';

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Actor (who performed the action)
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  userEmail: varchar('user_email', { length: 255 }), // Preserved even if user deleted
  userRole: varchar('user_role', { length: 20 }),

  // Action
  action: varchar('action', { length: 30 })
    .$type<AuditAction>()
    .notNull(),

  // Resource affected
  resource: varchar('resource', { length: 30 })
    .$type<AuditResource>()
    .notNull(),
  resourceId: uuid('resource_id'),

  // Description (human-readable)
  description: text('description'),

  // Change details (before/after for updates)
  previousData: jsonb('previous_data'),
  newData: jsonb('new_data'),

  // Request context
  ipAddress: varchar('ip_address', { length: 45 }), // IPv6 support
  userAgent: text('user_agent'),
  requestId: varchar('request_id', { length: 50 }),

  // Timestamp
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;

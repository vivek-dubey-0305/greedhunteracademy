/**
 * Webhook Processing Schema
 * Tracks webhook processing for idempotency and retry handling
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  integer,
} from 'drizzle-orm/pg-core';

// Type definitions
export type WebhookStatus = 'pending' | 'processing' | 'completed' | 'failed';
export type WebhookSource = 'razorpay' | 'stripe' | 'firebase' | 'other';

export const webhookProcessing = pgTable('webhook_processing', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Webhook identification
  webhookId: varchar('webhook_id', { length: 255 }).notNull().unique(),
  eventType: varchar('event_type', { length: 100 }).notNull(),
  source: varchar('source', { length: 50 }).$type<WebhookSource>().notNull(),

  // Payload tracking
  payloadHash: varchar('payload_hash', { length: 64 }).notNull(), // SHA-256 hash

  // Processing status
  status: varchar('status', { length: 20 })
    .$type<WebhookStatus>()
    .default('pending')
    .notNull(),

  // Retry tracking
  attempts: integer('attempts').default(0).notNull(),
  maxAttempts: integer('max_attempts').default(3).notNull(),
  lastAttemptAt: timestamp('last_attempt_at'),
  nextRetryAt: timestamp('next_retry_at'),

  // Processing result
  processedAt: timestamp('processed_at'),
  resultId: uuid('result_id'), // ID of created resource (e.g., enrollment_id)
  resultType: varchar('result_type', { length: 50 }), // Type of result (e.g., 'enrollment')

  // Error tracking
  errorMessage: text('error_message'),
  errorCode: varchar('error_code', { length: 50 }),
  errorStack: text('error_stack'),

  // Request context
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: text('user_agent'),

  // Timestamps
  receivedAt: timestamp('received_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type WebhookProcessing = typeof webhookProcessing.$inferSelect;
export type NewWebhookProcessing = typeof webhookProcessing.$inferInsert;

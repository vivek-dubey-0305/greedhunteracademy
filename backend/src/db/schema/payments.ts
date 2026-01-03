import {
  pgTable,
  uuid,
  varchar,
  decimal,
  text,
  timestamp,
  integer,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { courses } from './courses';
import { batches } from './batches';

// Type definitions
export type PaymentStatus = 'created' | 'pending' | 'authorized' | 'captured' | 'failed' | 'refunded' | 'expired';
export type PaymentMethod = 'razorpay' | 'upi' | 'card' | 'netbanking' | 'wallet' | 'emi';

export const payments = pgTable('payments', {
  id: uuid('id').defaultRandom().primaryKey(),

  // User reference
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Course reference
  courseId: uuid('course_id')
    .references(() => courses.id, { onDelete: 'cascade' })
    .notNull(),

  // Batch reference (for live courses)
  batchId: uuid('batch_id')
    .references(() => batches.id, { onDelete: 'set null' }),

  // Razorpay identifiers (for idempotency)
  razorpayOrderId: varchar('razorpay_order_id', { length: 255 }).unique(),
  razorpayPaymentId: varchar('razorpay_payment_id', { length: 255 }).unique(),
  razorpaySignature: varchar('razorpay_signature', { length: 500 }),

  // Amount details
  amount: decimal('amount', { precision: 10, scale: 2 }).notNull(),
  currency: varchar('currency', { length: 10 }).default('INR').notNull(),

  // Discount/coupon (if applicable)
  discountAmount: decimal('discount_amount', { precision: 10, scale: 2 }).default('0'),
  couponCode: varchar('coupon_code', { length: 50 }),

  // Payment status
  status: varchar('status', { length: 20 })
    .$type<PaymentStatus>()
    .default('created')
    .notNull(),

  // Payment method (captured from Razorpay webhook)
  method: varchar('method', { length: 20 }).$type<PaymentMethod>(),

  // Failure handling
  failureReason: text('failure_reason'),
  failureCode: varchar('failure_code', { length: 50 }),

  // Refund tracking
  refundId: varchar('refund_id', { length: 255 }),
  refundAmount: decimal('refund_amount', { precision: 10, scale: 2 }),
  refundedAt: timestamp('refunded_at'),
  refundReason: text('refund_reason'),

  // Webhook tracking (for idempotency)
  webhookReceivedAt: timestamp('webhook_received_at'),
  webhookAttempts: integer('webhook_attempts').default(0),

  // Receipt
  receiptNumber: varchar('receipt_number', { length: 50 }),

  // User context at time of payment
  userEmail: varchar('user_email', { length: 255 }),
  userPhone: varchar('user_phone', { length: 20 }),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
  expiresAt: timestamp('expires_at'), // Order expiry time
});

export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;

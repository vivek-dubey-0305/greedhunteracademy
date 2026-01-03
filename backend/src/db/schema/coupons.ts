import {
  pgTable,
  uuid,
  varchar,
  decimal,
  timestamp,
  boolean as bool,
  integer,
} from 'drizzle-orm/pg-core';
import { courses } from './courses';
import { users } from './users';

// Type definitions
export type CouponType = 'percentage' | 'fixed';

export const coupons = pgTable('coupons', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Coupon code (user-visible)
  code: varchar('code', { length: 50 }).unique().notNull(),

  // Description (for admin)
  description: varchar('description', { length: 255 }),

  // Discount type and value
  type: varchar('type', { length: 20 })
    .$type<CouponType>()
    .notNull(),

  value: decimal('value', { precision: 10, scale: 2 }).notNull(), // Percentage or fixed amount

  // Constraints
  minPurchaseAmount: decimal('min_purchase_amount', { precision: 10, scale: 2 }),
  maxDiscountAmount: decimal('max_discount_amount', { precision: 10, scale: 2 }), // Cap for percentage

  // Usage limits
  usageLimit: integer('usage_limit'), // Total uses allowed
  usageCount: integer('usage_count').default(0).notNull(),
  perUserLimit: integer('per_user_limit').default(1).notNull(),

  // Additional safety limits
  maxRedemptionsPerOrder: integer('max_redemptions_per_order').default(1),

  // Track who created the coupon
  createdBy: uuid('created_by').references(() => users.id),

  // Applicability
  courseId: uuid('course_id').references(() => courses.id, { onDelete: 'cascade' }), // null = all courses

  // Validity
  isActive: bool('is_active').default(true).notNull(),
  startsAt: timestamp('starts_at'),
  expiresAt: timestamp('expires_at'),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type Coupon = typeof coupons.$inferSelect;
export type NewCoupon = typeof coupons.$inferInsert;

// Track coupon usage per user
export const couponRedemptions = pgTable('coupon_redemptions', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Coupon reference
  couponId: uuid('coupon_id')
    .references(() => coupons.id, { onDelete: 'cascade' })
    .notNull(),

  // User who redeemed
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Payment where it was applied
  paymentId: uuid('payment_id'),

  // Amount saved
  discountAmount: decimal('discount_amount', { precision: 10, scale: 2 }).notNull(),

  // Timestamp
  redeemedAt: timestamp('redeemed_at').defaultNow().notNull(),
});

export type CouponRedemption = typeof couponRedemptions.$inferSelect;
export type NewCouponRedemption = typeof couponRedemptions.$inferInsert;

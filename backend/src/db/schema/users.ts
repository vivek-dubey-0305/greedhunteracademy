import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  boolean as bool,
} from 'drizzle-orm/pg-core';

// Type definitions for type safety
export type UserRole = 'student' | 'instructor' | 'admin';

export const users = pgTable('users', {
  // UUID for distributed systems & security (prevents enumeration attacks)
  id: uuid('id').defaultRandom().primaryKey(),

  // Contact information
  email: varchar('email', { length: 255 }).unique().notNull(),
  phone: varchar('phone', { length: 20 }).unique(), // For notifications & WhatsApp

  // Authentication
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),

  // Role with type safety
  role: varchar('role', { length: 20 })
    .default('student')
    .$type<UserRole>()
    .notNull(),

  // Verification flags
  isEmailVerified: bool('is_email_verified').default(false).notNull(),
  isPhoneVerified: bool('is_phone_verified').default(false).notNull(),

  // Account state
  isBlocked: bool('is_blocked').default(false).notNull(),
  isActive: bool('is_active').default(true).notNull(),

  // Profile
  name: varchar('name', { length: 255 }),
  avatarUrl: varchar('avatar_url', { length: 500 }),

  // Session tracking
  lastLoginAt: timestamp('last_login_at'),
  lastLoginIp: varchar('last_login_ip', { length: 45 }), // IPv6 support

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

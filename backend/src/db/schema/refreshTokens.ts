import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  boolean as bool,
} from 'drizzle-orm/pg-core';
import { users } from './users';

// Refresh tokens table for JWT token rotation
export const refreshTokens = pgTable('refresh_tokens', {
  id: uuid('id').defaultRandom().primaryKey(),

  // User reference
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Token hash (never store raw token)
  tokenHash: varchar('token_hash', { length: 255 }).notNull(),

  // Token rotation tracking (optional) - self-reference
  rotatedFromTokenId: uuid('rotated_from_token_id'),

  // Device/session info
  deviceId: varchar('device_id', { length: 255 }),
  deviceName: varchar('device_name', { length: 255 }),
  userAgent: text('user_agent'),
  ipAddress: varchar('ip_address', { length: 45 }),

  // State
  isRevoked: bool('is_revoked').default(false).notNull(),
  revokedAt: timestamp('revoked_at'),
  revokedReason: varchar('revoked_reason', { length: 255 }),

  // Expiry
  expiresAt: timestamp('expires_at').notNull(),

  // Last used
  lastUsedAt: timestamp('last_used_at'),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export type RefreshToken = typeof refreshTokens.$inferSelect;
export type NewRefreshToken = typeof refreshTokens.$inferInsert;

import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import { users } from './users';

// Type definitions
export type TicketStatus = 'open' | 'in_progress' | 'awaiting_user' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketCategory = 'payment' | 'access' | 'technical' | 'class' | 'refund' | 'other';
export type SenderRole = 'user' | 'admin';

export const tickets = pgTable('tickets', {
  id: uuid('id').defaultRandom().primaryKey(),

  // User reference
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Ticket details
  subject: varchar('subject', { length: 255 }).notNull(),
  description: text('description').notNull(),

  // Categorization
  category: varchar('category', { length: 20 })
    .$type<TicketCategory>()
    .default('other')
    .notNull(),

  priority: varchar('priority', { length: 20 })
    .$type<TicketPriority>()
    .default('medium')
    .notNull(),

  // Status
  status: varchar('status', { length: 20 })
    .$type<TicketStatus>()
    .default('open')
    .notNull(),

  // Assignment
  assignedTo: uuid('assigned_to').references(() => users.id),

  // Resolution
  resolvedAt: timestamp('resolved_at'),
  resolutionNotes: text('resolution_notes'),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  closedAt: timestamp('closed_at'),
});

export const ticketMessages = pgTable('ticket_messages', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Ticket reference
  ticketId: uuid('ticket_id')
    .references(() => tickets.id, { onDelete: 'cascade' })
    .notNull(),

  // Sender
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Role-based sender identification (replaces isAdminReply)
  senderRole: varchar('sender_role', { length: 20 })
    .$type<SenderRole>()
    .notNull(),

  // Message content
  message: text('message').notNull(),

  // Attachments (JSON array of URLs)
  attachments: text('attachments'),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export type Ticket = typeof tickets.$inferSelect;
export type NewTicket = typeof tickets.$inferInsert;
export type TicketMessage = typeof ticketMessages.$inferSelect;
export type NewTicketMessage = typeof ticketMessages.$inferInsert;

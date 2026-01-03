/**
 * Live Quiz Sessions Schema
 * Manages live quiz sessions with real-time participants
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  boolean as bool,
  integer,
  jsonb,
} from 'drizzle-orm/pg-core';
import { quizzes } from './quizzes';
import { users } from './users';

export type SessionStatus = 'scheduled' | 'waiting' | 'in_progress' | 'completed' | 'cancelled';

export const liveQuizSessions = pgTable('live_quiz_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),

  // References
  quizId: uuid('quiz_id')
    .references(() => quizzes.id, { onDelete: 'cascade' })
    .notNull(),
  hostId: uuid('host_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Session details
  roomId: varchar('room_id', { length: 100 }).unique().notNull(), // Unique room identifier
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),

  // Session configuration
  maxParticipants: integer('max_participants').default(1000),
  allowLateJoin: bool('allow_late_join').default(false),
  
  // Timing
  scheduledStartTime: timestamp('scheduled_start_time').notNull(),
  actualStartTime: timestamp('actual_start_time'),
  endTime: timestamp('end_time'),
  currentQuestionStartTime: timestamp('current_question_start_time'),

  // Session state
  status: varchar('status', { length: 20 }).$type<SessionStatus>().default('scheduled').notNull(),
  currentQuestionIndex: integer('current_question_index').default(0),
  currentQuestionId: uuid('current_question_id'),

  // Participants tracking (real-time JSON for socket updates)
  participants: jsonb('participants').$type<{
    userId: string;
    userName: string;
    avatarUrl?: string;
    joinedAt: string;
    currentScore: number;
    answeredQuestions: number;
    isActive: boolean;
  }[]>().default([]),

  // Real-time statistics
  totalParticipants: integer('total_participants').default(0),
  activeParticipants: integer('active_participants').default(0),

  // Leaderboard (cached for performance)
  leaderboard: jsonb('leaderboard').$type<{
    userId: string;
    userName: string;
    avatarUrl?: string;
    score: number;
    rank: number;
    correctAnswers: number;
    averageTime: number;
  }[]>().default([]),

  // Settings
  settings: jsonb('settings').$type<{
    showLiveLeaderboard?: boolean;
    showCorrectAnswers?: boolean;
    allowChatting?: boolean;
    recordSession?: boolean;
  }>(),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type LiveQuizSession = typeof liveQuizSessions.$inferSelect;
export type NewLiveQuizSession = typeof liveQuizSessions.$inferInsert;

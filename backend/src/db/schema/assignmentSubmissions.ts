/**
 * Assignment Submissions Schema
 * Tracks student submissions and grading
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  timestamp,
  boolean as bool,
  jsonb,
  decimal,
} from 'drizzle-orm/pg-core';
import { assignments } from './assignments';
import { users } from './users';

export type SubmissionStatus = 'draft' | 'submitted' | 'graded' | 'returned' | 'late' | 'resubmitted';

export const assignmentSubmissions = pgTable('assignment_submissions', {
  id: uuid('id').defaultRandom().primaryKey(),

  // References
  assignmentId: uuid('assignment_id')
    .references(() => assignments.id, { onDelete: 'cascade' })
    .notNull(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),

  // Submission data (flexible JSON structure)
  content: jsonb('content').$type<{
    text?: string;
    files?: {
      filename: string;
      originalName: string;
      mimeType: string;
      size: number;
      url: string;
      uploadedAt: string;
    }[];
    links?: string[];
    code?: string;
    language?: string;
  }>(),

  // Submission metadata
  status: varchar('status', { length: 20 }).$type<SubmissionStatus>().default('draft').notNull(),
  isDraft: bool('is_draft').default(false).notNull(),
  submissionNumber: integer('submission_number').default(1).notNull(), // Track resubmissions

  // Grading
  grading: jsonb('grading').$type<{
    pointsEarned?: number;
    feedback?: string;
    rubricScores?: { [criterion: string]: number };
    gradedBy?: string;
    gradedAt?: string;
    comments?: string[];
  }>(),
  pointsEarned: decimal('points_earned', { precision: 10, scale: 2 }),
  percentage: decimal('percentage', { precision: 5, scale: 2 }),
  feedback: text('feedback'),
  gradedBy: uuid('graded_by').references(() => users.id),
  gradedAt: timestamp('graded_at'),

  // Flags
  isLate: bool('is_late').default(false),
  latePenaltyApplied: decimal('late_penalty_applied', { precision: 5, scale: 2 }),
  isPassed: bool('is_passed').default(false),

  // Plagiarism check
  plagiarismScore: decimal('plagiarism_score', { precision: 5, scale: 2 }),
  plagiarismReport: jsonb('plagiarism_report').$type<{
    checked: boolean;
    checkedAt?: string;
    sources?: {
      url: string;
      similarity: number;
    }[];
  }>(),

  // Peer review (if enabled)
  peerReviews: jsonb('peer_reviews').$type<{
    reviewerId: string;
    reviewerName: string;
    score: number;
    feedback: string;
    reviewedAt: string;
  }[]>(),

  // Review requests
  reviewRequested: bool('review_requested').default(false),
  reviewRequestReason: text('review_request_reason'),
  reviewRequestedAt: timestamp('review_requested_at'),
  reviewCount: integer('review_count').default(0),

  // Timestamps
  submittedAt: timestamp('submitted_at'),
  returnedAt: timestamp('returned_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type AssignmentSubmission = typeof assignmentSubmissions.$inferSelect;
export type NewAssignmentSubmission = typeof assignmentSubmissions.$inferInsert;

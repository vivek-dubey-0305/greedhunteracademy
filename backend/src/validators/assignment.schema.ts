/**
 * Assignment Validators
 * Zod schemas for assignment endpoints
 */

import { z } from 'zod';
import { ASSIGNMENT_TYPES } from '../utils/constants';

// UUID regex pattern
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// ==========================================
// Assignment Management Schemas
// ==========================================

/**
 * Create assignment schema
 */
export const createAssignmentSchema = z.object({
  title: z.string()
    .min(3, 'Title must be at least 3 characters')
    .max(255, 'Title must be less than 255 characters'),
  description: z.string()
    .max(5000, 'Description must be less than 5000 characters')
    .optional(),
  instructions: z.string()
    .max(10000, 'Instructions must be less than 10000 characters')
    .optional(),
  courseId: z.string()
    .regex(UUID_REGEX, 'Invalid course ID format'),
  lessonId: z.string()
    .max(100, 'Lesson ID must be less than 100 characters')
    .optional(),
  type: z.enum([ASSIGNMENT_TYPES.TEXT, ASSIGNMENT_TYPES.FILE, ASSIGNMENT_TYPES.BOTH, ASSIGNMENT_TYPES.LINK, ASSIGNMENT_TYPES.CODE])
    .default(ASSIGNMENT_TYPES.TEXT),
  maxPoints: z.number()
    .int()
    .positive('Max points must be positive')
    .max(1000, 'Max points cannot exceed 1000')
    .default(100),
  passingScore: z.number()
    .int()
    .positive('Passing score must be positive')
    .max(1000, 'Passing score cannot exceed 1000')
    .optional(),
  isRequired: z.boolean().default(true),
  dueDate: z.string()
    .datetime({ message: 'Invalid due date format' })
    .optional(),
  gracePeriod: z.number()
    .int()
    .positive('Grace period must be positive')
    .max(10080, 'Grace period cannot exceed 7 days in minutes')
    .optional(),
  estimatedTime: z.number()
    .int()
    .positive('Estimated time must be positive')
    .max(10080, 'Estimated time cannot exceed 7 days in minutes')
    .optional(),
  settings: z.object({
    allowLateSubmission: z.boolean().default(true),
    latePenalty: z.number().int().min(0).max(100).default(10),
    maxFileSize: z.number().positive().max(100).default(10), // MB
    allowedFileTypes: z.array(z.string().max(10)).max(20).default(['pdf', 'doc', 'docx', 'txt']),
    maxFiles: z.number().int().positive().max(20).default(3),
    requireAllFiles: z.boolean().default(false),
    plagiarismCheck: z.boolean().default(false),
    autoGrading: z.boolean().default(false),
    peerReview: z.boolean().default(false),
    reviewCount: z.number().int().positive().max(10).optional(),
  }).optional(),
  resources: z.array(z.object({
    type: z.enum(['link', 'file', 'video']),
    title: z.string().max(255),
    url: z.string().url(),
  })).max(10).optional(),
  sampleSubmission: z.string().max(5000).optional(),
  rubrics: z.array(z.object({
    criterion: z.string().max(255),
    maxPoints: z.number().int().positive(),
    description: z.string().max(500).optional(),
  })).max(20).optional(),
  tags: z.array(z.string().max(50)).max(10).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
});

export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;

/**
 * Update assignment schema
 */
export const updateAssignmentSchema = createAssignmentSchema.partial().extend({
  status: z.enum(['draft', 'published', 'archived']).optional(),
});

export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;

// ==========================================
// Assignment Submission Schemas
// ==========================================

/**
 * Submit assignment schema
 */
export const submitAssignmentSchema = z.object({
  assignmentId: z.string().regex(UUID_REGEX, 'Invalid assignment ID format'),
  content: z.object({
    text: z.string().max(50000, 'Text content too long').optional(),
    files: z.array(z.object({
      filename: z.string().max(255),
      originalName: z.string().max(255),
      mimeType: z.string().max(100),
      size: z.number().positive().max(52428800), // 50MB
      url: z.string().url(),
    })).max(10).optional(),
    links: z.array(z.string().url()).max(10).optional(),
    code: z.string().max(100000, 'Code content too long').optional(),
    language: z.string().max(50).optional(),
  }),
  isDraft: z.boolean().default(false),
});

export type SubmitAssignmentInput = z.infer<typeof submitAssignmentSchema>;

/**
 * Grade assignment schema
 */
export const gradeAssignmentSchema = z.object({
  submissionId: z.string().regex(UUID_REGEX, 'Invalid submission ID format'),
  pointsEarned: z.number()
    .nonnegative('Points earned must be non-negative')
    .max(1000, 'Points earned cannot exceed 1000'),
  feedback: z.string()
    .max(5000, 'Feedback must be less than 5000 characters')
    .optional(),
  rubricScores: z.record(z.string(), z.number().min(0).max(100)).optional(),
  comments: z.array(z.string().max(1000)).max(10).optional(),
});

export type GradeAssignmentInput = z.infer<typeof gradeAssignmentSchema>;

/**
 * Request assignment review schema
 */
export const requestAssignmentReviewSchema = z.object({
  submissionId: z.string().regex(UUID_REGEX, 'Invalid submission ID format'),
  reason: z.string()
    .min(10, 'Reason must be at least 10 characters')
    .max(1000, 'Reason must be less than 1000 characters'),
});

export type RequestAssignmentReviewInput = z.infer<typeof requestAssignmentReviewSchema>;

// ==========================================
// Query Schemas
// ==========================================

/**
 * Assignment list query schema
 */
export const assignmentListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  courseId: z.string().regex(UUID_REGEX).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  type: z.enum([ASSIGNMENT_TYPES.TEXT, ASSIGNMENT_TYPES.FILE, ASSIGNMENT_TYPES.BOTH, ASSIGNMENT_TYPES.LINK, ASSIGNMENT_TYPES.CODE]).optional(),
  isRequired: z.coerce.boolean().optional(),
  dueSoon: z.coerce.boolean().optional(), // Due within 7 days
  overdue: z.coerce.boolean().optional(),
  search: z.string().max(100).optional(),
});

export type AssignmentListQuery = z.infer<typeof assignmentListQuerySchema>;

/**
 * Assignment submission list query schema
 */
export const assignmentSubmissionListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  assignmentId: z.string().regex(UUID_REGEX).optional(),
  userId: z.string().regex(UUID_REGEX).optional(),
  status: z.enum(['draft', 'submitted', 'graded', 'returned', 'late', 'resubmitted']).optional(),
  graded: z.coerce.boolean().optional(),
  search: z.string().max(100).optional(),
});

export type AssignmentSubmissionListQuery = z.infer<typeof assignmentSubmissionListQuerySchema>;

// ==========================================
// UUID Param Schemas
// ==========================================

export const assignmentIdParamSchema = z.object({
  assignmentId: z.string().regex(UUID_REGEX, 'Invalid assignment ID format'),
});

export const submissionIdParamSchema = z.object({
  submissionId: z.string().regex(UUID_REGEX, 'Invalid submission ID format'),
});

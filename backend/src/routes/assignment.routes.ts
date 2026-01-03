/**
 * Assignment Routes
 * Assignment and submission management endpoints
 */

import { Router } from 'express';
import * as assignmentController from '../controllers/assignment.controller';
import { authenticate, requireAdmin, requireAdminOrInstructor } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { idParamSchema, paginationSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Course ID param schema
const courseIdParamSchema = z.object({
  courseId: z.string().uuid(),
});

// Submission ID param schema
const submissionIdParamSchema = z.object({
  id: z.string().uuid(),
  submissionId: z.string().uuid(),
});

// Assignment filters schema
const assignmentFiltersSchema = paginationSchema.extend({
  courseId: z.string().uuid().optional(),
  createdBy: z.string().uuid().optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  isPublished: z.enum(['true', 'false']).optional(),
  search: z.string().optional(),
});

// Submission filters schema
const submissionFiltersSchema = paginationSchema.extend({
  status: z.enum(['draft', 'submitted', 'graded', 'returned', 'late', 'resubmitted']).optional(),
  isLate: z.enum(['true', 'false']).optional(),
});

// Create assignment schema
const createAssignmentSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  description: z.string().optional(),
  instructions: z.string().optional(),
  courseId: z.string().uuid(),
  lessonId: z.string().max(100).optional(),
  type: z.enum(['text', 'file', 'both', 'link', 'code']).optional(),
  maxPoints: z.number().int().positive().optional(),
  passingScore: z.number().int().positive().optional(),
  isRequired: z.boolean().optional(),
  dueDate: z.string().datetime().optional(),
  gracePeriod: z.number().int().positive().optional(),
  estimatedTime: z.number().int().positive().optional(),
  settings: z.object({
    allowLateSubmission: z.boolean().optional(),
    latePenalty: z.number().optional(),
    maxFileSize: z.number().optional(),
    allowedFileTypes: z.array(z.string()).optional(),
    maxFiles: z.number().optional(),
    requireAllFiles: z.boolean().optional(),
    plagiarismCheck: z.boolean().optional(),
    autoGrading: z.boolean().optional(),
    peerReview: z.boolean().optional(),
    reviewCount: z.number().optional(),
  }).optional(),
  resources: z.array(z.object({
    type: z.enum(['link', 'file', 'video']),
    title: z.string(),
    url: z.string(),
  })).optional(),
  rubrics: z.array(z.object({
    criterion: z.string(),
    maxPoints: z.number(),
    description: z.string().optional(),
  })).optional(),
  tags: z.array(z.string()).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
});

// Update assignment schema
const updateAssignmentSchema = createAssignmentSchema.partial().omit({ courseId: true });

// Submit assignment schema
const submitAssignmentSchema = z.object({
  content: z.object({
    text: z.string().optional(),
    files: z.array(z.object({
      filename: z.string(),
      originalName: z.string(),
      mimeType: z.string(),
      size: z.number(),
      url: z.string(),
      uploadedAt: z.string(),
    })).optional(),
    links: z.array(z.string().url()).optional(),
    code: z.string().optional(),
    language: z.string().optional(),
  }),
  isDraft: z.boolean().optional(),
});

// Grade submission schema
const gradeSubmissionSchema = z.object({
  pointsEarned: z.number().min(0),
  feedback: z.string().optional(),
  rubricScores: z.record(z.string(), z.number()).optional(),
});

// Return submission schema
const returnSubmissionSchema = z.object({
  feedback: z.string().min(1, 'Feedback is required'),
});

// Student routes
router.get('/course/:courseId', authenticate, validateParams(courseIdParamSchema), assignmentController.getCourseAssignments);
router.get('/:id', authenticate, validateParams(idParamSchema), assignmentController.getAssignmentById);
router.get('/:id/my-submission', authenticate, validateParams(idParamSchema), assignmentController.getMySubmission);
router.post('/:id/submit', authenticate, validateParams(idParamSchema), validateBody(submitAssignmentSchema), assignmentController.submitAssignment);

// Admin/Instructor routes
router.get('/', authenticate, requireAdminOrInstructor, validateQuery(assignmentFiltersSchema), assignmentController.getAssignments);
router.get('/admin/stats', authenticate, requireAdmin, assignmentController.getAssignmentStats);
router.post('/', authenticate, requireAdminOrInstructor, validateBody(createAssignmentSchema), assignmentController.createAssignment);
router.put('/:id', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), validateBody(updateAssignmentSchema), assignmentController.updateAssignment);
router.patch('/:id/publish', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), assignmentController.publishAssignment);
router.patch('/:id/unpublish', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), assignmentController.unpublishAssignment);
router.delete('/:id', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), assignmentController.deleteAssignment);

// Submission management (admin/instructor)
router.get('/:id/submissions', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), validateQuery(submissionFiltersSchema), assignmentController.getSubmissions);
router.get('/:id/submissions/:submissionId', authenticate, requireAdminOrInstructor, validateParams(submissionIdParamSchema), assignmentController.getSubmissionById);
router.post('/:id/submissions/:submissionId/grade', authenticate, requireAdminOrInstructor, validateParams(submissionIdParamSchema), validateBody(gradeSubmissionSchema), assignmentController.gradeSubmission);
router.post('/:id/submissions/:submissionId/return', authenticate, requireAdminOrInstructor, validateParams(submissionIdParamSchema), validateBody(returnSubmissionSchema), assignmentController.returnSubmission);

export default router;

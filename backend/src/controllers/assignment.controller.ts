/**
 * Assignment Controller
 * Handles assignment and submission endpoints
 */

import { Request, Response } from 'express';
import * as assignmentService from '../services/assignment.service';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[AssignmentController]';

// ============ STUDENT ROUTES ============

/**
 * Get assignments for a course (student)
 */
export async function getCourseAssignments(req: Request, res: Response): Promise<void> {
  try {
    const courseId = getRequiredParam(req, res, 'courseId');
    if (!courseId) return;
    const { page, limit } = req.query;

    const result = await assignmentService.getCourseAssignments(courseId, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Assignments retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting course assignments`, { error });
    errorResponse(res, 'Failed to get assignments', 500);
  }
}

/**
 * Get assignment by ID (student)
 */
export async function getAssignmentById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const assignment = await assignmentService.getAssignmentById(id);

    if (!assignment) {
      errorResponse(res, 'Assignment not found', 404);
      return;
    }

    // Non-admin users can only see published assignments
    if (!assignment.isPublished && req.user!.role !== 'admin' && req.user!.role !== 'instructor') {
      errorResponse(res, 'Assignment not found', 404);
      return;
    }

    successResponse(res, 'Assignment retrieved successfully', assignment);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting assignment`, { error });
    errorResponse(res, 'Failed to get assignment', 500);
  }
}

/**
 * Get my submission for an assignment
 */
export async function getMySubmission(req: Request, res: Response): Promise<void> {
  try {
    const assignmentId = getRequiredParam(req, res, 'id');
    if (!assignmentId) return;
    const userId = req.user!.userId;

    const submission = await assignmentService.getUserSubmission(assignmentId, userId);

    if (!submission) {
      successResponse(res, 'No submission found', null);
      return;
    }

    successResponse(res, 'Submission retrieved successfully', submission);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting submission`, { error });
    errorResponse(res, 'Failed to get submission', 500);
  }
}

/**
 * Submit assignment (student)
 */
export async function submitAssignment(req: Request, res: Response): Promise<void> {
  try {
    const assignmentId = getRequiredParam(req, res, 'id');
    if (!assignmentId) return;
    const userId = req.user!.userId;
    const { content, isDraft } = req.body;

    const submission = await assignmentService.createOrUpdateSubmission(
      assignmentId,
      userId,
      content,
      isDraft || false
    );

    successResponse(res, isDraft ? 'Draft saved successfully' : 'Assignment submitted successfully', submission, 201);
  } catch (error: any) {
    if (error.message === 'Assignment not found') {
      errorResponse(res, error.message, 404);
      return;
    }
    if (error.message === 'Assignment is not published') {
      errorResponse(res, error.message, 400);
      return;
    }
    if (error.message === 'Not enrolled in this course') {
      errorResponse(res, error.message, 403);
      return;
    }
    logger.error(`${LOG_PREFIX} Error submitting assignment`, { error });
    errorResponse(res, 'Failed to submit assignment', 500);
  }
}

// ============ INSTRUCTOR/ADMIN ROUTES ============

/**
 * Get all assignments (admin/instructor)
 */
export async function getAssignments(req: Request, res: Response): Promise<void> {
  try {
    const { courseId, createdBy, status, isPublished, search, page, limit } = req.query;

    const filters: any = {};

    // Instructors can only see their own assignments
    if (req.user!.role === 'instructor') {
      filters.createdBy = req.user!.userId;
    } else if (createdBy) {
      filters.createdBy = createdBy as string;
    }

    if (courseId) filters.courseId = courseId as string;
    if (status) filters.status = status as string;
    if (isPublished !== undefined) filters.isPublished = isPublished === 'true';
    if (search) filters.search = search as string;

    const result = await assignmentService.getAssignments(filters, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Assignments retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting assignments`, { error });
    errorResponse(res, 'Failed to get assignments', 500);
  }
}

/**
 * Create an assignment
 */
export async function createAssignment(req: Request, res: Response): Promise<void> {
  try {
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };
    const {
      title,
      description,
      instructions,
      courseId,
      lessonId,
      type,
      maxPoints,
      passingScore,
      isRequired,
      dueDate,
      gracePeriod,
      estimatedTime,
      settings,
      resources,
      rubrics,
      tags,
      difficulty,
    } = req.body;

    const assignment = await assignmentService.createAssignment(
      {
        title,
        description,
        instructions,
        courseId,
        lessonId,
        createdBy: actor.userId,
        type: type || 'text',
        maxPoints: maxPoints || 100,
        passingScore,
        isRequired: isRequired !== false,
        dueDate: dueDate ? new Date(dueDate) : null,
        gracePeriod,
        estimatedTime,
        settings,
        resources,
        rubrics,
        tags,
        difficulty: difficulty || 'medium',
      },
      actor
    );

    successResponse(res, 'Assignment created successfully', assignment, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error creating assignment`, { error });
    errorResponse(res, 'Failed to create assignment', 500);
  }
}

/**
 * Update an assignment
 */
export async function updateAssignment(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };
    const updateData = req.body;

    // Convert date strings
    if (updateData.dueDate) updateData.dueDate = new Date(updateData.dueDate);

    const assignment = await assignmentService.updateAssignment(id, updateData, actor);

    if (!assignment) {
      errorResponse(res, 'Assignment not found', 404);
      return;
    }

    successResponse(res, 'Assignment updated successfully', assignment);
  } catch (error: any) {
    if (error.message === 'Not authorized to update this assignment') {
      errorResponse(res, error.message, 403);
      return;
    }
    logger.error(`${LOG_PREFIX} Error updating assignment`, { error });
    errorResponse(res, 'Failed to update assignment', 500);
  }
}

/**
 * Publish an assignment
 */
export async function publishAssignment(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const assignment = await assignmentService.publishAssignment(id, actor);

    if (!assignment) {
      errorResponse(res, 'Assignment not found', 404);
      return;
    }

    successResponse(res, 'Assignment published successfully', assignment);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error publishing assignment`, { error });
    errorResponse(res, 'Failed to publish assignment', 500);
  }
}

/**
 * Unpublish an assignment
 */
export async function unpublishAssignment(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const assignment = await assignmentService.unpublishAssignment(id, actor);

    if (!assignment) {
      errorResponse(res, 'Assignment not found', 404);
      return;
    }

    successResponse(res, 'Assignment unpublished successfully', assignment);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error unpublishing assignment`, { error });
    errorResponse(res, 'Failed to unpublish assignment', 500);
  }
}

/**
 * Delete an assignment
 */
export async function deleteAssignment(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const deleted = await assignmentService.deleteAssignment(id, actor);

    if (!deleted) {
      errorResponse(res, 'Assignment not found', 404);
      return;
    }

    successResponse(res, 'Assignment deleted successfully');
  } catch (error: any) {
    if (error.message === 'Not authorized to delete this assignment') {
      errorResponse(res, error.message, 403);
      return;
    }
    logger.error(`${LOG_PREFIX} Error deleting assignment`, { error });
    errorResponse(res, 'Failed to delete assignment', 500);
  }
}

// ============ SUBMISSION MANAGEMENT ============

/**
 * Get submissions for an assignment
 */
export async function getSubmissions(req: Request, res: Response): Promise<void> {
  try {
    const assignmentId = getRequiredParam(req, res, 'id');
    if (!assignmentId) return;
    const { status, isLate, page, limit } = req.query;

    const filters: any = { assignmentId };
    if (status) filters.status = status as string;
    if (isLate !== undefined) filters.isLate = isLate === 'true';

    const result = await assignmentService.getSubmissions(filters, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Submissions retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting submissions`, { error });
    errorResponse(res, 'Failed to get submissions', 500);
  }
}

/**
 * Get submission by ID
 */
export async function getSubmissionById(req: Request, res: Response): Promise<void> {
  try {
    const submissionId = getRequiredParam(req, res, 'submissionId');
    if (!submissionId) return;

    const submission = await assignmentService.getSubmissionById(submissionId);

    if (!submission) {
      errorResponse(res, 'Submission not found', 404);
      return;
    }

    successResponse(res, 'Submission retrieved successfully', submission);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting submission`, { error });
    errorResponse(res, 'Failed to get submission', 500);
  }
}

/**
 * Grade a submission
 */
export async function gradeSubmission(req: Request, res: Response): Promise<void> {
  try {
    const submissionId = getRequiredParam(req, res, 'submissionId');
    if (!submissionId) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };
    const { pointsEarned, feedback, rubricScores } = req.body;

    const submission = await assignmentService.gradeSubmission(
      submissionId,
      { pointsEarned, feedback, rubricScores },
      actor
    );

    if (!submission) {
      errorResponse(res, 'Submission not found', 404);
      return;
    }

    successResponse(res, 'Submission graded successfully', submission);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error grading submission`, { error });
    errorResponse(res, 'Failed to grade submission', 500);
  }
}

/**
 * Return submission for revision
 */
export async function returnSubmission(req: Request, res: Response): Promise<void> {
  try {
    const submissionId = getRequiredParam(req, res, 'submissionId');
    if (!submissionId) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };
    const { feedback } = req.body;

    const submission = await assignmentService.returnSubmission(submissionId, feedback, actor);

    if (!submission) {
      errorResponse(res, 'Submission not found', 404);
      return;
    }

    successResponse(res, 'Submission returned for revision', submission);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error returning submission`, { error });
    errorResponse(res, 'Failed to return submission', 500);
  }
}

/**
 * Get assignment statistics (admin)
 */
export async function getAssignmentStats(req: Request, res: Response): Promise<void> {
  try {
    const stats = await assignmentService.getAssignmentStats();
    successResponse(res, 'Assignment stats retrieved successfully', stats);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting assignment stats`, { error });
    errorResponse(res, 'Failed to get assignment stats', 500);
  }
}

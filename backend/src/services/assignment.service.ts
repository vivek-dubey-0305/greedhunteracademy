/**
 * Assignment Service
 * Handles assignments and submissions
 */

import { eq, and, desc, sql, ilike, or, count, avg, gte, lte } from 'drizzle-orm';
import { db } from '../config/db';
import { assignments, type NewAssignment, type AssignmentStatus } from '../db/schema/assignments';
import { assignmentSubmissions, type SubmissionStatus } from '../db/schema/assignmentSubmissions';
import { users } from '../db/schema/users';
import { courses } from '../db/schema/courses';
import { enrollments } from '../db/schema/enrollments';
import { getOrSet, deleteFromCache, CACHE_KEYS, TTL } from '../utils/cache';
import { createAuditLog } from '../utils/auditLog';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[AssignmentService]';

// ============ ASSIGNMENTS ============

interface AssignmentFilters {
  courseId?: string;
  createdBy?: string;
  status?: AssignmentStatus;
  isPublished?: boolean;
  search?: string;
}

interface Pagination {
  page?: number;
  limit?: number;
}

/**
 * Get assignments with filters and pagination
 */
export async function getAssignments(
  filters: AssignmentFilters = {},
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  const { page = 1, limit = 20 } = pagination;
  const offset = (page - 1) * limit;

  const conditions: any[] = [];

  if (filters.courseId) conditions.push(eq(assignments.courseId, filters.courseId));
  if (filters.createdBy) conditions.push(eq(assignments.createdBy, filters.createdBy));
  if (filters.status) conditions.push(eq(assignments.status, filters.status));
  if (filters.isPublished !== undefined) conditions.push(eq(assignments.isPublished, filters.isPublished));
  if (filters.search) {
    conditions.push(
      or(
        ilike(assignments.title, `%${filters.search}%`),
        ilike(assignments.description, `%${filters.search}%`)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [items, countResult] = await Promise.all([
    db
      .select({
        id: assignments.id,
        title: assignments.title,
        description: assignments.description,
        courseId: assignments.courseId,
        lessonId: assignments.lessonId,
        createdBy: assignments.createdBy,
        type: assignments.type,
        maxPoints: assignments.maxPoints,
        passingScore: assignments.passingScore,
        isRequired: assignments.isRequired,
        dueDate: assignments.dueDate,
        estimatedTime: assignments.estimatedTime,
        status: assignments.status,
        isPublished: assignments.isPublished,
        totalSubmissions: assignments.totalSubmissions,
        gradedSubmissions: assignments.gradedSubmissions,
        averageScore: assignments.averageScore,
        difficulty: assignments.difficulty,
        createdAt: assignments.createdAt,
        updatedAt: assignments.updatedAt,
        course: {
          id: courses.id,
          title: courses.title,
          slug: courses.slug,
        },
      })
      .from(assignments)
      .leftJoin(courses, eq(assignments.courseId, courses.id))
      .where(whereClause)
      .orderBy(desc(assignments.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(assignments).where(whereClause),
  ]);

  return { items, total: countResult[0]?.count || 0 };
}

/**
 * Get published assignments for a course (student view)
 */
export async function getCourseAssignments(
  courseId: string,
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  return getAssignments({ courseId, isPublished: true }, pagination);
}

/**
 * Get assignment by ID
 */
export async function getAssignmentById(id: string): Promise<any | null> {
  const result = await db
    .select()
    .from(assignments)
    .leftJoin(courses, eq(assignments.courseId, courses.id))
    .leftJoin(users, eq(assignments.createdBy, users.id))
    .where(eq(assignments.id, id))
    .limit(1);

  if (!result[0]) return null;

  return {
    ...result[0].assignments,
    course: result[0].courses ? {
      id: result[0].courses.id,
      title: result[0].courses.title,
      slug: result[0].courses.slug,
    } : null,
    creator: result[0].users ? {
      id: result[0].users.id,
      name: result[0].users.name,
      email: result[0].users.email,
    } : null,
  };
}

/**
 * Create an assignment
 */
export async function createAssignment(
  data: NewAssignment,
  actor: { userId: string; email: string; role: string }
): Promise<any> {
  logger.info(`${LOG_PREFIX} Creating assignment`, { title: data.title, courseId: data.courseId });

  const result = await db.insert(assignments).values(data).returning();

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'create',
    resource: 'assignment',
    resourceId: result[0]!.id,
    newData: { title: data.title, courseId: data.courseId },
  });

  logger.info(`${LOG_PREFIX} Assignment created`, { assignmentId: result[0]!.id });
  return result[0];
}

/**
 * Update an assignment
 */
export async function updateAssignment(
  id: string,
  data: Partial<NewAssignment>,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Updating assignment`, { assignmentId: id });

  const existing = await getAssignmentById(id);
  if (!existing) return null;

  // Only creator or admin can update
  if (existing.createdBy !== actor.userId && actor.role !== 'admin') {
    throw new Error('Not authorized to update this assignment');
  }

  const result = await db
    .update(assignments)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(assignments.id, id))
    .returning();

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'assignment',
    resourceId: id,
    newData: { changes: Object.keys(data) },
  });

  return result[0] || null;
}

/**
 * Publish an assignment
 */
export async function publishAssignment(
  id: string,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Publishing assignment`, { assignmentId: id });

  const result = await db
    .update(assignments)
    .set({
      isPublished: true,
      status: 'published',
      publishedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(assignments.id, id))
    .returning();

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'assignment',
    resourceId: id,
  });

  return result[0] || null;
}

/**
 * Unpublish an assignment
 */
export async function unpublishAssignment(
  id: string,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Unpublishing assignment`, { assignmentId: id });

  const result = await db
    .update(assignments)
    .set({
      isPublished: false,
      status: 'draft',
      updatedAt: new Date(),
    })
    .where(eq(assignments.id, id))
    .returning();

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'assignment',
    resourceId: id,
  });

  return result[0] || null;
}

/**
 * Delete an assignment
 */
export async function deleteAssignment(
  id: string,
  actor: { userId: string; email: string; role: string }
): Promise<boolean> {
  logger.info(`${LOG_PREFIX} Deleting assignment`, { assignmentId: id });

  const existing = await getAssignmentById(id);
  if (!existing) return false;

  // Only creator or admin can delete
  if (existing.createdBy !== actor.userId && actor.role !== 'admin') {
    throw new Error('Not authorized to delete this assignment');
  }

  await db.delete(assignments).where(eq(assignments.id, id));

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'delete',
    resource: 'assignment',
    resourceId: id,
    newData: { title: existing.title },
  });

  return true;
}

// ============ SUBMISSIONS ============

interface SubmissionFilters {
  assignmentId?: string;
  userId?: string;
  status?: SubmissionStatus;
  isLate?: boolean;
  gradedBy?: string;
}

/**
 * Get submissions with filters
 */
export async function getSubmissions(
  filters: SubmissionFilters = {},
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  const { page = 1, limit = 20 } = pagination;
  const offset = (page - 1) * limit;

  const conditions: any[] = [];

  if (filters.assignmentId) conditions.push(eq(assignmentSubmissions.assignmentId, filters.assignmentId));
  if (filters.userId) conditions.push(eq(assignmentSubmissions.userId, filters.userId));
  if (filters.status) conditions.push(eq(assignmentSubmissions.status, filters.status));
  if (filters.isLate !== undefined) conditions.push(eq(assignmentSubmissions.isLate, filters.isLate));
  if (filters.gradedBy) conditions.push(eq(assignmentSubmissions.gradedBy, filters.gradedBy));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [items, countResult] = await Promise.all([
    db
      .select({
        id: assignmentSubmissions.id,
        assignmentId: assignmentSubmissions.assignmentId,
        userId: assignmentSubmissions.userId,
        content: assignmentSubmissions.content,
        status: assignmentSubmissions.status,
        isDraft: assignmentSubmissions.isDraft,
        submissionNumber: assignmentSubmissions.submissionNumber,
        pointsEarned: assignmentSubmissions.pointsEarned,
        percentage: assignmentSubmissions.percentage,
        feedback: assignmentSubmissions.feedback,
        isLate: assignmentSubmissions.isLate,
        latePenaltyApplied: assignmentSubmissions.latePenaltyApplied,
        isPassed: assignmentSubmissions.isPassed,
        gradedAt: assignmentSubmissions.gradedAt,
        createdAt: assignmentSubmissions.createdAt,
        updatedAt: assignmentSubmissions.updatedAt,
        user: {
          id: users.id,
          name: users.name,
          email: users.email,
          avatarUrl: users.avatarUrl,
        },
      })
      .from(assignmentSubmissions)
      .leftJoin(users, eq(assignmentSubmissions.userId, users.id))
      .where(whereClause)
      .orderBy(desc(assignmentSubmissions.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(assignmentSubmissions).where(whereClause),
  ]);

  return { items, total: countResult[0]?.count || 0 };
}

/**
 * Get submission by ID
 */
export async function getSubmissionById(id: string): Promise<any | null> {
  const result = await db
    .select()
    .from(assignmentSubmissions)
    .leftJoin(users, eq(assignmentSubmissions.userId, users.id))
    .leftJoin(assignments, eq(assignmentSubmissions.assignmentId, assignments.id))
    .where(eq(assignmentSubmissions.id, id))
    .limit(1);

  if (!result[0]) return null;

  return {
    ...result[0].assignment_submissions,
    user: result[0].users ? {
      id: result[0].users.id,
      name: result[0].users.name,
      email: result[0].users.email,
    } : null,
    assignment: result[0].assignments ? {
      id: result[0].assignments.id,
      title: result[0].assignments.title,
      maxPoints: result[0].assignments.maxPoints,
      passingScore: result[0].assignments.passingScore,
    } : null,
  };
}

/**
 * Get user's submission for an assignment
 */
export async function getUserSubmission(
  assignmentId: string,
  userId: string
): Promise<any | null> {
  const result = await db
    .select()
    .from(assignmentSubmissions)
    .where(and(
      eq(assignmentSubmissions.assignmentId, assignmentId),
      eq(assignmentSubmissions.userId, userId)
    ))
    .orderBy(desc(assignmentSubmissions.submissionNumber))
    .limit(1);

  return result[0] || null;
}

/**
 * Create or update a submission (draft or submit)
 */
export async function createOrUpdateSubmission(
  assignmentId: string,
  userId: string,
  content: any,
  isDraft: boolean = false
): Promise<any> {
  logger.info(`${LOG_PREFIX} ${isDraft ? 'Saving draft' : 'Submitting'} assignment`, { assignmentId, userId });

  // Get assignment details
  const assignment = await getAssignmentById(assignmentId);
  if (!assignment) throw new Error('Assignment not found');

  // Check if assignment is published
  if (!assignment.isPublished) throw new Error('Assignment is not published');

  // Check if user is enrolled in the course
  const enrollment = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(
      eq(enrollments.courseId, assignment.courseId),
      eq(enrollments.userId, userId),
      eq(enrollments.status, 'active')
    ))
    .limit(1);

  if (!enrollment[0]) throw new Error('Not enrolled in this course');

  // Check if already submitted (non-draft)
  const existing = await getUserSubmission(assignmentId, userId);

  // Check if late
  const now = new Date();
  const isLate = assignment.dueDate ? now > new Date(assignment.dueDate) : false;

  if (existing) {
    // Update existing submission
    const result = await db
      .update(assignmentSubmissions)
      .set({
        content,
        status: isDraft ? 'draft' : (isLate ? 'late' : 'submitted'),
        isDraft,
        isLate,
        submissionNumber: isDraft ? existing.submissionNumber : existing.submissionNumber + 1,
        updatedAt: now,
      })
      .where(eq(assignmentSubmissions.id, existing.id))
      .returning();

    return result[0];
  }

  // Create new submission
  const result = await db.insert(assignmentSubmissions).values({
    assignmentId,
    userId,
    content,
    status: isDraft ? 'draft' : (isLate ? 'late' : 'submitted'),
    isDraft,
    isLate,
  }).returning();

  // Update assignment submission count if not draft
  if (!isDraft) {
    await db
      .update(assignments)
      .set({
        totalSubmissions: sql`${assignments.totalSubmissions} + 1`,
        updatedAt: now,
      })
      .where(eq(assignments.id, assignmentId));
  }

  logger.info(`${LOG_PREFIX} Submission created`, { submissionId: result[0]!.id });
  return result[0];
}

/**
 * Grade a submission
 */
export async function gradeSubmission(
  submissionId: string,
  grading: {
    pointsEarned: number;
    feedback?: string;
    rubricScores?: Record<string, number>;
  },
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Grading submission`, { submissionId, gradedBy: actor.email });

  const existing = await getSubmissionById(submissionId);
  if (!existing) return null;

  // Get assignment for max points and passing score
  const assignment = await getAssignmentById(existing.assignmentId);
  if (!assignment) return null;

  const percentage = (grading.pointsEarned / assignment.maxPoints) * 100;
  const isPassed = assignment.passingScore ? grading.pointsEarned >= assignment.passingScore : true;

  // Apply late penalty if applicable
  let finalPoints = grading.pointsEarned;
  let latePenaltyApplied = 0;
  if (existing.isLate && assignment.settings?.latePenalty) {
    latePenaltyApplied = assignment.settings.latePenalty;
    finalPoints = grading.pointsEarned * (1 - latePenaltyApplied / 100);
  }

  const result = await db
    .update(assignmentSubmissions)
    .set({
      status: 'graded',
      pointsEarned: finalPoints.toString(),
      percentage: percentage.toString(),
      feedback: grading.feedback,
      grading: {
        pointsEarned: finalPoints,
        feedback: grading.feedback,
        rubricScores: grading.rubricScores,
        gradedBy: actor.userId,
        gradedAt: new Date().toISOString(),
      },
      gradedBy: actor.userId,
      gradedAt: new Date(),
      latePenaltyApplied: latePenaltyApplied.toString(),
      isPassed,
      updatedAt: new Date(),
    })
    .where(eq(assignmentSubmissions.id, submissionId))
    .returning();

  // Update assignment graded count and average
  await db
    .update(assignments)
    .set({
      gradedSubmissions: sql`${assignments.gradedSubmissions} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(assignments.id, existing.assignmentId));

  // Recalculate average score
  const avgResult = await db
    .select({ avg: avg(assignmentSubmissions.pointsEarned) })
    .from(assignmentSubmissions)
    .where(and(
      eq(assignmentSubmissions.assignmentId, existing.assignmentId),
      eq(assignmentSubmissions.status, 'graded')
    ));

  if (avgResult[0]?.avg) {
    await db
      .update(assignments)
      .set({ averageScore: avgResult[0].avg.toString() })
      .where(eq(assignments.id, existing.assignmentId));
  }

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'assignment_submission',
    resourceId: submissionId,
    newData: { pointsEarned: finalPoints, isPassed },
  });

  return result[0] || null;
}

/**
 * Return submission for revision
 */
export async function returnSubmission(
  submissionId: string,
  feedback: string,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Returning submission for revision`, { submissionId });

  const result = await db
    .update(assignmentSubmissions)
    .set({
      status: 'returned',
      feedback,
      updatedAt: new Date(),
    })
    .where(eq(assignmentSubmissions.id, submissionId))
    .returning();

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'assignment_submission',
    resourceId: submissionId,
  });

  return result[0] || null;
}

/**
 * Get assignment statistics
 */
export async function getAssignmentStats(): Promise<{
  totalAssignments: number;
  publishedAssignments: number;
  totalSubmissions: number;
  gradedSubmissions: number;
  pendingGrading: number;
  averageScore: number;
}> {
  const [
    totalResult,
    publishedResult,
    submissionsResult,
    gradedResult,
    pendingResult,
    avgResult,
  ] = await Promise.all([
    db.select({ count: count() }).from(assignments),
    db.select({ count: count() }).from(assignments).where(eq(assignments.isPublished, true)),
    db.select({ count: count() }).from(assignmentSubmissions).where(eq(assignmentSubmissions.isDraft, false)),
    db.select({ count: count() }).from(assignmentSubmissions).where(eq(assignmentSubmissions.status, 'graded')),
    db.select({ count: count() }).from(assignmentSubmissions).where(eq(assignmentSubmissions.status, 'submitted')),
    db.select({ avg: avg(assignmentSubmissions.percentage) }).from(assignmentSubmissions).where(eq(assignmentSubmissions.status, 'graded')),
  ]);

  return {
    totalAssignments: totalResult[0]?.count || 0,
    publishedAssignments: publishedResult[0]?.count || 0,
    totalSubmissions: submissionsResult[0]?.count || 0,
    gradedSubmissions: gradedResult[0]?.count || 0,
    pendingGrading: pendingResult[0]?.count || 0,
    averageScore: parseFloat(avgResult[0]?.avg?.toString() || '0') || 0,
  };
}

/**
 * Progress Service
 * Handles user learning progress tracking
 */

import { eq, and, desc, sql, count, sum } from 'drizzle-orm';
import { db } from '../config/db';
import { userProgress, type NewUserProgress } from '../db/schema/userProgress';
import { enrollments } from '../db/schema/enrollments';
import { courseSubmodules } from '../db/schema/courseSubmodules';
import { courseLessons } from '../db/schema/courseLessons';
import { courses } from '../db/schema/courses';
import { users } from '../db/schema/users';
import { getOrSet, deleteFromCache, CACHE_KEYS, TTL } from '../utils/cache';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[ProgressService]';

interface Pagination {
  page?: number;
  limit?: number;
}

/**
 * Get user's progress for an enrollment
 */
export async function getEnrollmentProgress(enrollmentId: string): Promise<{
  totalSubmodules: number;
  completedSubmodules: number;
  progressPercentage: number;
  items: any[];
}> {
  // Get enrollment details
  const enrollment = await db
    .select({
      id: enrollments.id,
      courseId: enrollments.courseId,
      userId: enrollments.userId,
    })
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId))
    .limit(1);

  if (!enrollment[0]) {
    throw new Error('Enrollment not found');
  }

  // Get total submodules for the course
  const totalResult = await db
    .select({ count: count() })
    .from(courseSubmodules)
    .leftJoin(courseLessons, eq(courseSubmodules.lessonId, courseLessons.id))
    .where(eq(courseLessons.courseId, enrollment[0].courseId));

  const totalSubmodules = totalResult[0]?.count || 0;

  // Get completed submodules
  const progressItems = await db
    .select({
      id: userProgress.id,
      submoduleId: userProgress.submoduleId,
      completedAt: userProgress.completedAt,
      progressPercentage: userProgress.progressPercentage,
      submodule: {
        id: courseSubmodules.id,
        title: courseSubmodules.title,
        order: courseSubmodules.sortOrder,
      },
    })
    .from(userProgress)
    .leftJoin(courseSubmodules, eq(userProgress.submoduleId, courseSubmodules.id))
    .where(eq(userProgress.enrollmentId, enrollmentId))
    .orderBy(courseSubmodules.sortOrder);

  const completedSubmodules = progressItems.filter(p => p.completedAt !== null).length;
  const progressPercentage = totalSubmodules > 0 
    ? Math.round((completedSubmodules / totalSubmodules) * 100) 
    : 0;

  return {
    totalSubmodules,
    completedSubmodules,
    progressPercentage,
    items: progressItems,
  };
}

/**
 * Get user's overall learning progress
 */
export async function getUserOverallProgress(userId: string): Promise<{
  totalCourses: number;
  completedCourses: number;
  inProgressCourses: number;
  overallProgress: number;
  courses: any[];
}> {
  return getOrSet(CACHE_KEYS.USER_PROGRESS, `overall:${userId}`, async () => {
    // Get all active enrollments
    const userEnrollments = await db
      .select({
        id: enrollments.id,
        courseId: enrollments.courseId,
        course: {
          id: courses.id,
          title: courses.title,
          slug: courses.slug,
          thumbnailUrl: courses.thumbnailUrl,
        },
      })
      .from(enrollments)
      .leftJoin(courses, eq(enrollments.courseId, courses.id))
      .where(and(
        eq(enrollments.userId, userId),
        eq(enrollments.status, 'active')
      ));

    const coursesProgress = await Promise.all(
      userEnrollments.map(async (enrollment) => {
        const progress = await getEnrollmentProgress(enrollment.id);
        return {
          ...enrollment,
          ...progress,
          isCompleted: progress.progressPercentage === 100,
        };
      })
    );

    const completedCourses = coursesProgress.filter(c => c.isCompleted).length;
    const inProgressCourses = coursesProgress.filter(c => !c.isCompleted && c.progressPercentage > 0).length;
    const totalProgress = coursesProgress.reduce((sum, c) => sum + c.progressPercentage, 0);
    const overallProgress = coursesProgress.length > 0 
      ? Math.round(totalProgress / coursesProgress.length) 
      : 0;

    return {
      totalCourses: userEnrollments.length,
      completedCourses,
      inProgressCourses,
      overallProgress,
      courses: coursesProgress,
    };
  }, TTL.SHORT);
}

/**
 * Mark a submodule as complete
 */
export async function markSubmoduleComplete(
  enrollmentId: string,
  submoduleId: string
): Promise<any> {
  logger.info(`${LOG_PREFIX} Marking submodule complete`, { enrollmentId, submoduleId });

  // Check if progress entry exists
  const existing = await db
    .select({ id: userProgress.id })
    .from(userProgress)
    .where(and(
      eq(userProgress.enrollmentId, enrollmentId),
      eq(userProgress.submoduleId, submoduleId)
    ))
    .limit(1);

  let result;

  if (existing[0]) {
    result = await db
      .update(userProgress)
      .set({
        completedAt: new Date(),
        progressPercentage: 100,
        updatedAt: new Date(),
      })
      .where(eq(userProgress.id, existing[0].id))
      .returning();
  } else {
    result = await db.insert(userProgress).values({
      enrollmentId,
      submoduleId,
      completedAt: new Date(),
      progressPercentage: 100,
    }).returning();
  }

  // Invalidate cache
  const enrollment = await db
    .select({ userId: enrollments.userId })
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId))
    .limit(1);

  if (enrollment[0]) {
    await deleteFromCache(CACHE_KEYS.USER_PROGRESS, `overall:${enrollment[0].userId}`);
  }

  return result[0];
}

/**
 * Mark a submodule as incomplete
 */
export async function markSubmoduleIncomplete(
  enrollmentId: string,
  submoduleId: string
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Marking submodule incomplete`, { enrollmentId, submoduleId });

  const result = await db
    .update(userProgress)
    .set({
      completedAt: null,
      progressPercentage: 0,
      updatedAt: new Date(),
    })
    .where(and(
      eq(userProgress.enrollmentId, enrollmentId),
      eq(userProgress.submoduleId, submoduleId)
    ))
    .returning();

  // Invalidate cache
  const enrollment = await db
    .select({ userId: enrollments.userId })
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId))
    .limit(1);

  if (enrollment[0]) {
    await deleteFromCache(CACHE_KEYS.USER_PROGRESS, `overall:${enrollment[0].userId}`);
  }

  return result[0] || null;
}

/**
 * Update submodule progress (partial completion)
 */
export async function updateSubmoduleProgress(
  enrollmentId: string,
  submoduleId: string,
  progressPercentage: number
): Promise<any> {
  logger.debug(`${LOG_PREFIX} Updating submodule progress`, { 
    enrollmentId, 
    submoduleId, 
    progressPercentage 
  });

  // Clamp progress between 0 and 100
  const clampedProgress = Math.max(0, Math.min(100, progressPercentage));
  const completedAt = clampedProgress === 100 ? new Date() : null;

  // Check if progress entry exists
  const existing = await db
    .select({ id: userProgress.id })
    .from(userProgress)
    .where(and(
      eq(userProgress.enrollmentId, enrollmentId),
      eq(userProgress.submoduleId, submoduleId)
    ))
    .limit(1);

  let result;

  if (existing[0]) {
    result = await db
      .update(userProgress)
      .set({
        progressPercentage: clampedProgress,
        completedAt,
        updatedAt: new Date(),
      })
      .where(eq(userProgress.id, existing[0].id))
      .returning();
  } else {
    result = await db.insert(userProgress).values({
      enrollmentId,
      submoduleId,
      progressPercentage: clampedProgress,
      completedAt,
    }).returning();
  }

  return result[0];
}

/**
 * Get progress statistics (admin)
 */
export async function getProgressStats(): Promise<{
  totalProgressEntries: number;
  completedSubmodules: number;
  averageProgress: number;
  activeLearnersToday: number;
}> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [totalResult, completedResult, avgResult, activeTodayResult] = await Promise.all([
    db.select({ count: count() }).from(userProgress),
    db.select({ count: count() }).from(userProgress).where(
      sql`${userProgress.completedAt} IS NOT NULL`
    ),
    db.select({ avg: sql`AVG(${userProgress.progressPercentage})` }).from(userProgress),
    db
      .selectDistinct({ count: count(enrollments.userId) })
      .from(userProgress)
      .leftJoin(enrollments, eq(userProgress.enrollmentId, enrollments.id))
      .where(sql`${userProgress.updatedAt} >= ${today}`),
  ]);

  return {
    totalProgressEntries: totalResult[0]?.count || 0,
    completedSubmodules: completedResult[0]?.count || 0,
    averageProgress: parseFloat(avgResult[0]?.avg?.toString() || '0') || 0,
    activeLearnersToday: activeTodayResult[0]?.count || 0,
  };
}

/**
 * Get course progress leaderboard
 */
export async function getCourseLeaderboard(
  courseId: string,
  limit: number = 10
): Promise<any[]> {
  const result = await db
    .select({
      userId: enrollments.userId,
      userName: users.name,
      userAvatar: users.avatarUrl,
      completedSubmodules: count(userProgress.id),
    })
    .from(enrollments)
    .leftJoin(users, eq(enrollments.userId, users.id))
    .leftJoin(userProgress, and(
      eq(userProgress.enrollmentId, enrollments.id),
      sql`${userProgress.completedAt} IS NOT NULL`
    ))
    .where(and(
      eq(enrollments.courseId, courseId),
      eq(enrollments.status, 'active')
    ))
    .groupBy(enrollments.userId, users.name, users.avatarUrl)
    .orderBy(desc(count(userProgress.id)))
    .limit(limit);

  return result;
}

/**
 * Reset progress for an enrollment
 */
export async function resetEnrollmentProgress(
  enrollmentId: string,
  actor: { userId: string; email: string; role: string }
): Promise<boolean> {
  logger.info(`${LOG_PREFIX} Resetting enrollment progress`, { enrollmentId, actor: actor.email });

  await db.delete(userProgress).where(eq(userProgress.enrollmentId, enrollmentId));

  // Invalidate cache
  const enrollment = await db
    .select({ userId: enrollments.userId })
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId))
    .limit(1);

  if (enrollment[0]) {
    await deleteFromCache(CACHE_KEYS.USER_PROGRESS, `overall:${enrollment[0].userId}`);
  }

  return true;
}

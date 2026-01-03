/**
 * Review Service
 * Handles course reviews and ratings
 */

import { eq, and, desc, sql, ilike, isNull, count, avg } from 'drizzle-orm';
import { db } from '../config/db';
import { reviews, type NewReview } from '../db/schema/reviews';
import { users } from '../db/schema/users';
import { courses } from '../db/schema/courses';
import { enrollments } from '../db/schema/enrollments';
import { getOrSet, deleteFromCache, CACHE_KEYS, TTL } from '../utils/cache';
import { createAuditLog } from '../utils/auditLog';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[ReviewService]';

interface ReviewFilters {
  userId?: string;
  courseId?: string;
  rating?: number;
  isVerified?: boolean;
  search?: string;
}

interface Pagination {
  page?: number;
  limit?: number;
}

/**
 * Get reviews with filters and pagination
 */
export async function getReviews(
  filters: ReviewFilters = {},
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  const { page = 1, limit = 20 } = pagination;
  const offset = (page - 1) * limit;

  const conditions: any[] = [isNull(reviews.parentId)]; // Only top-level reviews

  if (filters.userId) conditions.push(eq(reviews.userId, filters.userId));
  if (filters.courseId) conditions.push(eq(reviews.courseId, filters.courseId));
  if (filters.rating) conditions.push(eq(reviews.rating, filters.rating));
  if (filters.isVerified !== undefined) conditions.push(eq(reviews.isVerified, filters.isVerified));
  if (filters.search) {
    conditions.push(ilike(reviews.comment, `%${filters.search}%`));
  }

  const whereClause = and(...conditions);

  const [items, countResult] = await Promise.all([
    db
      .select({
        id: reviews.id,
        userId: reviews.userId,
        courseId: reviews.courseId,
        rating: reviews.rating,
        comment: reviews.comment,
        isVerified: reviews.isVerified,
        createdAt: reviews.createdAt,
        updatedAt: reviews.updatedAt,
        user: {
          id: users.id,
          name: users.name,
          avatarUrl: users.avatarUrl,
        },
        course: {
          id: courses.id,
          title: courses.title,
          slug: courses.slug,
        },
      })
      .from(reviews)
      .leftJoin(users, eq(reviews.userId, users.id))
      .leftJoin(courses, eq(reviews.courseId, courses.id))
      .where(whereClause)
      .orderBy(desc(reviews.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(reviews).where(whereClause),
  ]);

  return { items, total: countResult[0]?.count || 0 };
}

/**
 * Get reviews for a course (public)
 */
export async function getCourseReviews(
  courseId: string,
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number; stats: any }> {
  const cacheKey = `${CACHE_KEYS.REVIEWS}:course:${courseId}:${pagination.page || 1}`;

  const result = await getOrSet(CACHE_KEYS.REVIEWS, `course:${courseId}:${pagination.page || 1}`, async () => {
    const reviewsData = await getReviews({ courseId }, pagination);
    const stats = await getCourseReviewStats(courseId);
    return { ...reviewsData, stats };
  }, TTL.MEDIUM);

  return result;
}

/**
 * Get review by ID
 */
export async function getReviewById(id: string): Promise<any | null> {
  const result = await db
    .select({
      id: reviews.id,
      userId: reviews.userId,
      courseId: reviews.courseId,
      parentId: reviews.parentId,
      rating: reviews.rating,
      comment: reviews.comment,
      isVerified: reviews.isVerified,
      createdAt: reviews.createdAt,
      updatedAt: reviews.updatedAt,
      user: {
        id: users.id,
        name: users.name,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(reviews)
    .leftJoin(users, eq(reviews.userId, users.id))
    .where(eq(reviews.id, id))
    .limit(1);

  return result[0] || null;
}

/**
 * Get review with replies
 */
export async function getReviewWithReplies(id: string): Promise<any | null> {
  const review = await getReviewById(id);
  if (!review) return null;

  const replies = await db
    .select({
      id: reviews.id,
      userId: reviews.userId,
      parentId: reviews.parentId,
      comment: reviews.comment,
      createdAt: reviews.createdAt,
      updatedAt: reviews.updatedAt,
      user: {
        id: users.id,
        name: users.name,
        avatarUrl: users.avatarUrl,
        role: users.role,
      },
    })
    .from(reviews)
    .leftJoin(users, eq(reviews.userId, users.id))
    .where(eq(reviews.parentId, id))
    .orderBy(reviews.createdAt);

  return { ...review, replies };
}

/**
 * Get course review statistics
 */
export async function getCourseReviewStats(courseId: string): Promise<{
  averageRating: number;
  totalReviews: number;
  ratingDistribution: Record<number, number>;
  verifiedReviews: number;
}> {
  const [avgResult, totalResult, verifiedResult] = await Promise.all([
    db
      .select({ avg: avg(reviews.rating) })
      .from(reviews)
      .where(and(eq(reviews.courseId, courseId), isNull(reviews.parentId))),
    db
      .select({ count: count() })
      .from(reviews)
      .where(and(eq(reviews.courseId, courseId), isNull(reviews.parentId))),
    db
      .select({ count: count() })
      .from(reviews)
      .where(and(
        eq(reviews.courseId, courseId),
        isNull(reviews.parentId),
        eq(reviews.isVerified, true)
      )),
  ]);

  // Get rating distribution
  const distribution = await db
    .select({
      rating: reviews.rating,
      count: count(),
    })
    .from(reviews)
    .where(and(eq(reviews.courseId, courseId), isNull(reviews.parentId)))
    .groupBy(reviews.rating);

  const ratingDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  distribution.forEach((d) => {
    if (d.rating) ratingDistribution[d.rating] = d.count;
  });

  return {
    averageRating: parseFloat(avgResult[0]?.avg?.toString() || '0') || 0,
    totalReviews: totalResult[0]?.count || 0,
    ratingDistribution,
    verifiedReviews: verifiedResult[0]?.count || 0,
  };
}

/**
 * Check if user has reviewed a course
 */
export async function hasUserReviewedCourse(userId: string, courseId: string): Promise<boolean> {
  const result = await db
    .select({ id: reviews.id })
    .from(reviews)
    .where(and(
      eq(reviews.userId, userId),
      eq(reviews.courseId, courseId),
      isNull(reviews.parentId)
    ))
    .limit(1);

  return result.length > 0;
}

/**
 * Check if user is enrolled in course (for verified review)
 */
export async function isUserEnrolledInCourse(userId: string, courseId: string): Promise<boolean> {
  const result = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(
      eq(enrollments.userId, userId),
      eq(enrollments.courseId, courseId),
      eq(enrollments.status, 'active')
    ))
    .limit(1);

  return result.length > 0;
}

/**
 * Create a review
 */
export async function createReview(data: NewReview): Promise<any> {
  logger.info(`${LOG_PREFIX} Creating review`, { userId: data.userId, courseId: data.courseId, rating: data.rating });

  // Check if it's a verified purchase
  const isEnrolled = await isUserEnrolledInCourse(data.userId, data.courseId);

  const result = await db.insert(reviews).values({
    ...data,
    isVerified: isEnrolled,
  }).returning();

  await deleteFromCache(CACHE_KEYS.REVIEWS, `course:${data.courseId}`);
  await deleteFromCache(CACHE_KEYS.COURSE, `${data.courseId}`);

  logger.info(`${LOG_PREFIX} Review created`, { reviewId: result[0].id, isVerified: isEnrolled });
  return result[0];
}

/**
 * Create a reply to a review
 */
export async function createReviewReply(
  parentId: string,
  userId: string,
  comment: string
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Creating review reply`, { parentId, userId });

  const parentReview = await getReviewById(parentId);
  if (!parentReview) return null;

  // Replies don't have ratings
  const result = await db.insert(reviews).values({
    userId,
    courseId: parentReview.courseId,
    parentId,
    comment,
    rating: null,
    isVerified: false,
  }).returning();

  await deleteFromCache(CACHE_KEYS.REVIEWS, `course:${parentReview.courseId}`);

  logger.info(`${LOG_PREFIX} Review reply created`, { replyId: result[0].id });
  return result[0];
}

/**
 * Update a review
 */
export async function updateReview(
  id: string,
  data: { rating?: number; comment?: string },
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Updating review`, { reviewId: id });

  const existing = await getReviewById(id);
  if (!existing) return null;

  // Only author can update their review
  if (existing.userId !== actor.userId && actor.role !== 'admin') {
    throw new Error('Not authorized to update this review');
  }

  const result = await db
    .update(reviews)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(reviews.id, id))
    .returning();

  await deleteFromCache(CACHE_KEYS.REVIEWS, `course:${existing.courseId}`);
  await deleteFromCache(CACHE_KEYS.COURSE, `${existing.courseId}`);

  return result[0] || null;
}

/**
 * Delete a review
 */
export async function deleteReview(
  id: string,
  actor: { userId: string; email: string; role: string }
): Promise<boolean> {
  logger.info(`${LOG_PREFIX} Deleting review`, { reviewId: id, actor: actor.email });

  const existing = await getReviewById(id);
  if (!existing) return false;

  // Only author or admin can delete
  if (existing.userId !== actor.userId && actor.role !== 'admin') {
    throw new Error('Not authorized to delete this review');
  }

  await db.delete(reviews).where(eq(reviews.id, id));

  await deleteFromCache(CACHE_KEYS.REVIEWS, `course:${existing.courseId}`);
  await deleteFromCache(CACHE_KEYS.COURSE, `${existing.courseId}`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'delete',
    resource: 'review',
    resourceId: id,
    newData: { courseId: existing.courseId },
  });

  return true;
}

/**
 * Get review statistics (admin)
 */
export async function getReviewStats(): Promise<{
  totalReviews: number;
  averageRating: number;
  verifiedReviews: number;
  reviewsToday: number;
  reviewsThisWeek: number;
  topRatedCourses: any[];
}> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [
    totalResult,
    avgResult,
    verifiedResult,
    todayResult,
    weekResult,
  ] = await Promise.all([
    db.select({ count: count() }).from(reviews).where(isNull(reviews.parentId)),
    db.select({ avg: avg(reviews.rating) }).from(reviews).where(isNull(reviews.parentId)),
    db.select({ count: count() }).from(reviews).where(and(isNull(reviews.parentId), eq(reviews.isVerified, true))),
    db.select({ count: count() }).from(reviews).where(
      and(isNull(reviews.parentId), sql`${reviews.createdAt} >= ${today}`)
    ),
    db.select({ count: count() }).from(reviews).where(
      and(isNull(reviews.parentId), sql`${reviews.createdAt} >= ${weekAgo}`)
    ),
  ]);

  // Get top rated courses
  const topRated = await db
    .select({
      courseId: reviews.courseId,
      courseName: courses.title,
      avgRating: avg(reviews.rating),
      reviewCount: count(),
    })
    .from(reviews)
    .leftJoin(courses, eq(reviews.courseId, courses.id))
    .where(isNull(reviews.parentId))
    .groupBy(reviews.courseId, courses.title)
    .orderBy(desc(avg(reviews.rating)))
    .limit(5);

  return {
    totalReviews: totalResult[0]?.count || 0,
    averageRating: parseFloat(avgResult[0]?.avg?.toString() || '0') || 0,
    verifiedReviews: verifiedResult[0]?.count || 0,
    reviewsToday: todayResult[0]?.count || 0,
    reviewsThisWeek: weekResult[0]?.count || 0,
    topRatedCourses: topRated,
  };
}

/**
 * Get user's reviews
 */
export async function getUserReviews(
  userId: string,
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  return getReviews({ userId }, pagination);
}

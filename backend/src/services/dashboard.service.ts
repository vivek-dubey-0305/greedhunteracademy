/**
 * Dashboard Service
 * Aggregated statistics and analytics for admin dashboard
 */

import { eq, and, desc, sql, count, sum, avg, gte, lte } from 'drizzle-orm';
import { db } from '../config/db';
import { users } from '../db/schema/users';
import { courses } from '../db/schema/courses';
import { enrollments } from '../db/schema/enrollments';
import { payments } from '../db/schema/payments';
import { batches } from '../db/schema/batches';
import { quizzes } from '../db/schema/quizzes';
import { tickets } from '../db/schema/tickets';
import { reviews } from '../db/schema/reviews';
import { communityPosts } from '../db/schema/community';
import { getOrSet, CACHE_KEYS, TTL } from '../utils/cache';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[DashboardService]';

/**
 * Get overview statistics
 */
export async function getOverviewStats(): Promise<{
  users: { total: number; new: number; active: number };
  courses: { total: number; published: number; featured: number };
  enrollments: { total: number; active: number; expired: number };
  revenue: { total: number; thisMonth: number; thisWeek: number };
}> {
  const cacheKey = `${CACHE_KEYS.DASHBOARD}:overview`;

  return getOrSet(CACHE_KEYS.DASHBOARD, 'overview', async () => {
    const today = new Date();
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const thisWeek = new Date(today);
    thisWeek.setDate(today.getDate() - 7);

    const [
      totalUsers,
      newUsersThisMonth,
      activeUsers,
      totalCourses,
      publishedCourses,
      featuredCourses,
      totalEnrollments,
      activeEnrollments,
      expiredEnrollments,
      totalRevenue,
      monthRevenue,
      weekRevenue,
    ] = await Promise.all([
      db.select({ count: count() }).from(users),
      db.select({ count: count() }).from(users).where(gte(users.createdAt, thisMonth)),
      db.select({ count: count() }).from(users).where(eq(users.isActive, true)),
      db.select({ count: count() }).from(courses),
      db.select({ count: count() }).from(courses).where(eq(courses.status, 'published')),
      db.select({ count: count() }).from(courses).where(eq(courses.isFeatured, true)),
      db.select({ count: count() }).from(enrollments),
      db.select({ count: count() }).from(enrollments).where(eq(enrollments.status, 'active')),
      db.select({ count: count() }).from(enrollments).where(eq(enrollments.status, 'expired')),
      db.select({ sum: sum(payments.amount) }).from(payments).where(eq(payments.status, 'captured')),
      db.select({ sum: sum(payments.amount) }).from(payments).where(
        and(eq(payments.status, 'captured'), gte(payments.createdAt, thisMonth))
      ),
      db.select({ sum: sum(payments.amount) }).from(payments).where(
        and(eq(payments.status, 'captured'), gte(payments.createdAt, thisWeek))
      ),
    ]);

    return {
      users: {
        total: totalUsers[0]?.count || 0,
        new: newUsersThisMonth[0]?.count || 0,
        active: activeUsers[0]?.count || 0,
      },
      courses: {
        total: totalCourses[0]?.count || 0,
        published: publishedCourses[0]?.count || 0,
        featured: featuredCourses[0]?.count || 0,
      },
      enrollments: {
        total: totalEnrollments[0]?.count || 0,
        active: activeEnrollments[0]?.count || 0,
        expired: expiredEnrollments[0]?.count || 0,
      },
      revenue: {
        total: parseFloat(totalRevenue[0]?.sum?.toString() || '0') / 100,
        thisMonth: parseFloat(monthRevenue[0]?.sum?.toString() || '0') / 100,
        thisWeek: parseFloat(weekRevenue[0]?.sum?.toString() || '0') / 100,
      },
    };
  }, TTL.SHORT);
}

/**
 * Get revenue analytics
 */
export async function getRevenueAnalytics(
  startDate: Date,
  endDate: Date,
  groupBy: 'day' | 'week' | 'month' = 'day'
): Promise<{ date: string; revenue: number; count: number }[]> {
  logger.debug(`${LOG_PREFIX} Getting revenue analytics`, { startDate, endDate, groupBy });

  let dateFormat: string;
  switch (groupBy) {
    case 'week':
      dateFormat = 'YYYY-IW'; // ISO week
      break;
    case 'month':
      dateFormat = 'YYYY-MM';
      break;
    default:
      dateFormat = 'YYYY-MM-DD';
  }

  const result = await db
    .select({
      date: sql<string>`TO_CHAR(${payments.createdAt}, ${dateFormat})`,
      revenue: sum(payments.amount),
      count: count(),
    })
    .from(payments)
    .where(and(
      eq(payments.status, 'captured'),
      gte(payments.createdAt, startDate),
      lte(payments.createdAt, endDate)
    ))
    .groupBy(sql`TO_CHAR(${payments.createdAt}, ${dateFormat})`)
    .orderBy(sql`TO_CHAR(${payments.createdAt}, ${dateFormat})`);

  return result.map(r => ({
    date: r.date,
    revenue: parseFloat(r.revenue?.toString() || '0') / 100,
    count: r.count,
  }));
}

/**
 * Get enrollment analytics
 */
export async function getEnrollmentAnalytics(
  startDate: Date,
  endDate: Date
): Promise<{ date: string; enrollments: number }[]> {
  const result = await db
    .select({
      date: sql<string>`TO_CHAR(${enrollments.createdAt}, 'YYYY-MM-DD')`,
      enrollments: count(),
    })
    .from(enrollments)
    .where(and(
      gte(enrollments.createdAt, startDate),
      lte(enrollments.createdAt, endDate)
    ))
    .groupBy(sql`TO_CHAR(${enrollments.createdAt}, 'YYYY-MM-DD')`)
    .orderBy(sql`TO_CHAR(${enrollments.createdAt}, 'YYYY-MM-DD')`);

  return result;
}

/**
 * Get top performing courses
 */
export async function getTopCourses(limit: number = 10): Promise<any[]> {
  const result = await db
    .select({
      id: courses.id,
      title: courses.title,
      slug: courses.slug,
      thumbnailUrl: courses.thumbnailUrl,
      enrollmentCount: count(enrollments.id),
      revenue: sum(payments.amount),
      avgRating: avg(reviews.rating),
    })
    .from(courses)
    .leftJoin(enrollments, eq(courses.id, enrollments.courseId))
    .leftJoin(payments, and(
      eq(enrollments.paymentId, payments.id),
      eq(payments.status, 'captured')
    ))
    .leftJoin(reviews, eq(courses.id, reviews.courseId))
    .groupBy(courses.id, courses.title, courses.slug, courses.thumbnailUrl)
    .orderBy(desc(count(enrollments.id)))
    .limit(limit);

  return result.map(r => ({
    ...r,
    revenue: parseFloat(r.revenue?.toString() || '0') / 100,
    avgRating: parseFloat(r.avgRating?.toString() || '0'),
  }));
}

/**
 * Get recent activity
 */
export async function getRecentActivity(limit: number = 20): Promise<any[]> {
  // Get recent enrollments
  const recentEnrollments = await db
    .select({
      type: sql<string>`'enrollment'`,
      id: enrollments.id,
      createdAt: enrollments.createdAt,
      userName: users.name,
      courseTitle: courses.title,
    })
    .from(enrollments)
    .leftJoin(users, eq(enrollments.userId, users.id))
    .leftJoin(courses, eq(enrollments.courseId, courses.id))
    .orderBy(desc(enrollments.createdAt))
    .limit(limit);

  // Get recent payments
  const recentPayments = await db
    .select({
      type: sql<string>`'payment'`,
      id: payments.id,
      createdAt: payments.createdAt,
      userName: users.name,
      amount: payments.amount,
      status: payments.status,
    })
    .from(payments)
    .leftJoin(users, eq(payments.userId, users.id))
    .orderBy(desc(payments.createdAt))
    .limit(limit);

  // Get recent tickets
  const recentTickets = await db
    .select({
      type: sql<string>`'ticket'`,
      id: tickets.id,
      createdAt: tickets.createdAt,
      userName: users.name,
      subject: tickets.subject,
      status: tickets.status,
    })
    .from(tickets)
    .leftJoin(users, eq(tickets.userId, users.id))
    .orderBy(desc(tickets.createdAt))
    .limit(limit);

  // Combine and sort
  const allActivity = [
    ...recentEnrollments.map(e => ({ ...e, activity: 'New enrollment' })),
    ...recentPayments.map(p => ({ ...p, activity: `Payment ${p.status}` })),
    ...recentTickets.map(t => ({ ...t, activity: `New ticket: ${t.status}` })),
  ];

  allActivity.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return allActivity.slice(0, limit);
}

/**
 * Get user growth analytics
 */
export async function getUserGrowthAnalytics(
  startDate: Date,
  endDate: Date
): Promise<{ date: string; newUsers: number; totalUsers: number }[]> {
  const dailySignups = await db
    .select({
      date: sql<string>`TO_CHAR(${users.createdAt}, 'YYYY-MM-DD')`,
      newUsers: count(),
    })
    .from(users)
    .where(and(
      gte(users.createdAt, startDate),
      lte(users.createdAt, endDate)
    ))
    .groupBy(sql`TO_CHAR(${users.createdAt}, 'YYYY-MM-DD')`)
    .orderBy(sql`TO_CHAR(${users.createdAt}, 'YYYY-MM-DD')`);

  // Calculate cumulative total
  let runningTotal = 0;
  const totalBefore = await db
    .select({ count: count() })
    .from(users)
    .where(lte(users.createdAt, startDate));
  runningTotal = totalBefore[0]?.count || 0;

  return dailySignups.map(d => {
    runningTotal += d.newUsers;
    return {
      date: d.date,
      newUsers: d.newUsers,
      totalUsers: runningTotal,
    };
  });
}

/**
 * Get support statistics
 */
export async function getSupportStats(): Promise<{
  openTickets: number;
  inProgressTickets: number;
  avgResponseTime: number;
  resolvedToday: number;
  satisfactionRate: number;
}> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [openResult, inProgressResult, resolvedTodayResult] = await Promise.all([
    db.select({ count: count() }).from(tickets).where(eq(tickets.status, 'open')),
    db.select({ count: count() }).from(tickets).where(eq(tickets.status, 'in_progress')),
    db.select({ count: count() }).from(tickets).where(
      and(eq(tickets.status, 'resolved'), gte(tickets.updatedAt, today))
    ),
  ]);

  return {
    openTickets: openResult[0]?.count || 0,
    inProgressTickets: inProgressResult[0]?.count || 0,
    avgResponseTime: 0, // Would need to calculate from ticket messages
    resolvedToday: resolvedTodayResult[0]?.count || 0,
    satisfactionRate: 0, // Would need satisfaction ratings
  };
}

/**
 * Get engagement metrics
 */
export async function getEngagementMetrics(): Promise<{
  communityPosts: number;
  quizAttempts: number;
  avgCourseRating: number;
  activeStudentsThisWeek: number;
}> {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [
    postsResult,
    avgRatingResult,
    activeStudentsResult,
  ] = await Promise.all([
    db.select({ count: count() }).from(communityPosts).where(gte(communityPosts.createdAt, weekAgo)),
    db.select({ avg: avg(reviews.rating) }).from(reviews),
    db.selectDistinct({ count: count(enrollments.userId) }).from(enrollments).where(
      and(eq(enrollments.status, 'active'), gte(enrollments.updatedAt, weekAgo))
    ),
  ]);

  return {
    communityPosts: postsResult[0]?.count || 0,
    quizAttempts: 0, // Would need quiz attempts table
    avgCourseRating: parseFloat(avgRatingResult[0]?.avg?.toString() || '0'),
    activeStudentsThisWeek: activeStudentsResult[0]?.count || 0,
  };
}

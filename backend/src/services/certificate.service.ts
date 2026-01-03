/**
 * Certificate Service
 * Handles certificate generation and management
 */

import { eq, and, desc, count } from 'drizzle-orm';
import { db } from '../config/db';
import { certificates, type NewCertificate } from '../db/schema/certificates';
import { users } from '../db/schema/users';
import { courses } from '../db/schema/courses';
import { enrollments } from '../db/schema/enrollments';
import { getOrSet, deleteFromCache, CACHE_KEYS, TTL } from '../utils/cache';
import { createAuditLog } from '../utils/auditLog';
import { logger } from '../utils/logger';
import crypto from 'crypto';

const LOG_PREFIX = '[CertificateService]';

interface CertificateFilters {
  userId?: string;
  courseId?: string;
}

interface Pagination {
  page?: number;
  limit?: number;
}

/**
 * Generate a unique certificate ID
 */
function generateCertificateId(): string {
  return `CERT-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
}

/**
 * Get certificates with filters
 */
export async function getCertificates(
  filters: CertificateFilters = {},
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  const { page = 1, limit = 20 } = pagination;
  const offset = (page - 1) * limit;

  const conditions: any[] = [];

  if (filters.userId) conditions.push(eq(certificates.userId, filters.userId));
  if (filters.courseId) conditions.push(eq(certificates.courseId, filters.courseId));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [items, countResult] = await Promise.all([
    db
      .select({
        id: certificates.id,
        userId: certificates.userId,
        courseId: certificates.courseId,
        certificateUrl: certificates.certificateUrl,
        certificateId: certificates.certificateId,
        issuedAt: certificates.issuedAt,
        createdAt: certificates.createdAt,
        user: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
        course: {
          id: courses.id,
          title: courses.title,
          slug: courses.slug,
        },
      })
      .from(certificates)
      .leftJoin(users, eq(certificates.userId, users.id))
      .leftJoin(courses, eq(certificates.courseId, courses.id))
      .where(whereClause)
      .orderBy(desc(certificates.issuedAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(certificates).where(whereClause),
  ]);

  return { items, total: countResult[0]?.count || 0 };
}

/**
 * Get user's certificates
 */
export async function getUserCertificates(
  userId: string,
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  return getCertificates({ userId }, pagination);
}

/**
 * Get certificate by ID
 */
export async function getCertificateById(id: string): Promise<any | null> {
  const result = await db
    .select({
      id: certificates.id,
      userId: certificates.userId,
      courseId: certificates.courseId,
      certificateUrl: certificates.certificateUrl,
      certificateId: certificates.certificateId,
      issuedAt: certificates.issuedAt,
      createdAt: certificates.createdAt,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
      course: {
        id: courses.id,
        title: courses.title,
        slug: courses.slug,
        thumbnailUrl: courses.thumbnailUrl,
      },
    })
    .from(certificates)
    .leftJoin(users, eq(certificates.userId, users.id))
    .leftJoin(courses, eq(certificates.courseId, courses.id))
    .where(eq(certificates.id, id))
    .limit(1);

  return result[0] || null;
}

/**
 * Get certificate by certificate ID (public verification)
 */
export async function getCertificateByCertificateId(certificateId: string): Promise<any | null> {
  const cacheKey = `${CACHE_KEYS.CERTIFICATES}:verify:${certificateId}`;

  return getOrSet(CACHE_KEYS.CERTIFICATES, `verify:${certificateId}`, async () => {
    const result = await db
      .select({
        id: certificates.id,
        certificateId: certificates.certificateId,
        certificateUrl: certificates.certificateUrl,
        issuedAt: certificates.issuedAt,
        user: {
          name: users.name,
        },
        course: {
          title: courses.title,
          slug: courses.slug,
        },
      })
      .from(certificates)
      .leftJoin(users, eq(certificates.userId, users.id))
      .leftJoin(courses, eq(certificates.courseId, courses.id))
      .where(eq(certificates.certificateId, certificateId))
      .limit(1);

    return result[0] || null;
  }, TTL.LONG);
}

/**
 * Check if user has certificate for a course
 */
export async function hasUserCertificate(userId: string, courseId: string): Promise<boolean> {
  const result = await db
    .select({ id: certificates.id })
    .from(certificates)
    .where(and(
      eq(certificates.userId, userId),
      eq(certificates.courseId, courseId)
    ))
    .limit(1);

  return result.length > 0;
}

/**
 * Issue a certificate to a user
 */
export async function issueCertificate(
  userId: string,
  courseId: string,
  certificateUrl?: string
): Promise<any> {
  logger.info(`${LOG_PREFIX} Issuing certificate`, { userId, courseId });

  // Check if user is enrolled and has active enrollment
  const enrollment = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(
      eq(enrollments.userId, userId),
      eq(enrollments.courseId, courseId),
      eq(enrollments.status, 'active')
    ))
    .limit(1);

  if (!enrollment[0]) {
    throw new Error('User is not enrolled in this course');
  }

  // Check if already has certificate
  const existing = await hasUserCertificate(userId, courseId);
  if (existing) {
    throw new Error('Certificate already issued for this course');
  }

  const certificateId = generateCertificateId();

  const result = await db.insert(certificates).values({
    userId,
    courseId,
    certificateId,
    certificateUrl,
    issuedAt: new Date(),
  }).returning();

  await deleteFromCache(CACHE_KEYS.CERTIFICATES, `user:${userId}`);

  logger.info(`${LOG_PREFIX} Certificate issued`, { 
    certificateId: result[0]!.id,
    certificateNumber: certificateId 
  });

  return result[0];
}

/**
 * Update certificate URL
 */
export async function updateCertificateUrl(
  id: string,
  certificateUrl: string,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Updating certificate URL`, { certificateId: id });

  const result = await db
    .update(certificates)
    .set({ certificateUrl, updatedAt: new Date() })
    .where(eq(certificates.id, id))
    .returning();

  if (result[0]) {
    await deleteFromCache(CACHE_KEYS.CERTIFICATES, `verify:${result[0].certificateId}`);
  }

  return result[0] || null;
}

/**
 * Revoke/delete a certificate (admin)
 */
export async function revokeCertificate(
  id: string,
  actor: { userId: string; email: string; role: string }
): Promise<boolean> {
  logger.info(`${LOG_PREFIX} Revoking certificate`, { certificateId: id, actor: actor.email });

  const existing = await getCertificateById(id);
  if (!existing) return false;

  await db.delete(certificates).where(eq(certificates.id, id));

  await deleteFromCache(CACHE_KEYS.CERTIFICATES, `user:${existing.userId}`);
  await deleteFromCache(CACHE_KEYS.CERTIFICATES, `verify:${existing.certificateId}`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'certificate',
    resourceId: id,
    newData: { 
      certificateNumber: existing.certificateId,
      userId: existing.userId,
      courseId: existing.courseId,
    },
  });

  return true;
}

/**
 * Get certificate statistics
 */
export async function getCertificateStats(): Promise<{
  totalCertificates: number;
  issuedToday: number;
  issuedThisMonth: number;
  topCourses: any[];
}> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  const [totalResult, todayResult, monthResult, topCourses] = await Promise.all([
    db.select({ count: count() }).from(certificates),
    db.select({ count: count() }).from(certificates).where(
      eq(certificates.issuedAt, today) // This needs proper date comparison
    ),
    db.select({ count: count() }).from(certificates),
    db
      .select({
        courseId: certificates.courseId,
        courseTitle: courses.title,
        count: count(),
      })
      .from(certificates)
      .leftJoin(courses, eq(certificates.courseId, courses.id))
      .groupBy(certificates.courseId, courses.title)
      .orderBy(desc(count()))
      .limit(5),
  ]);

  return {
    totalCertificates: totalResult[0]?.count || 0,
    issuedToday: todayResult[0]?.count || 0,
    issuedThisMonth: monthResult[0]?.count || 0,
    topCourses,
  };
}

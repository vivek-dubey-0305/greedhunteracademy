/**
 * Announcement Service
 * Handles announcements for courses, batches, and general platform
 */

import { eq, and, desc, sql, ilike, or, lte, gte, isNull, count } from 'drizzle-orm';
import { db } from '../config/db';
import { announcements, type NewAnnouncement, type AnnouncementType, type AnnouncementPriority } from '../db/schema/announcements';
import { users } from '../db/schema/users';
import { courses } from '../db/schema/courses';
import { batches } from '../db/schema/batches';
import { getOrSet, deleteByPattern, CACHE_KEYS, TTL } from '../utils/cache';
import { createAuditLog } from '../utils/auditLog';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[AnnouncementService]';

interface AnnouncementFilters {
  adminId?: string;
  type?: AnnouncementType;
  priority?: AnnouncementPriority;
  courseId?: string;
  batchId?: string;
  isActive?: boolean;
  isPinned?: boolean;
  search?: string;
  publishedOnly?: boolean;
}

interface Pagination {
  page?: number;
  limit?: number;
}

/**
 * Get announcements with filters and pagination
 */
export async function getAnnouncements(
  filters: AnnouncementFilters = {},
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  const { page = 1, limit = 20 } = pagination;
  const offset = (page - 1) * limit;

  const conditions: any[] = [];
  const now = new Date();

  if (filters.adminId) conditions.push(eq(announcements.adminId, filters.adminId));
  if (filters.type) conditions.push(eq(announcements.type, filters.type));
  if (filters.priority) conditions.push(eq(announcements.priority, filters.priority));
  if (filters.courseId) conditions.push(eq(announcements.courseId, filters.courseId));
  if (filters.batchId) conditions.push(eq(announcements.batchId, filters.batchId));
  if (filters.isActive !== undefined) conditions.push(eq(announcements.isActive, filters.isActive));
  if (filters.isPinned !== undefined) conditions.push(eq(announcements.isPinned, filters.isPinned));
  if (filters.search) {
    conditions.push(
      or(
        ilike(announcements.title, `%${filters.search}%`),
        ilike(announcements.content, `%${filters.search}%`)
      )
    );
  }
  if (filters.publishedOnly) {
    conditions.push(eq(announcements.isActive, true));
    conditions.push(
      or(
        isNull(announcements.publishAt),
        lte(announcements.publishAt, now)
      )
    );
    conditions.push(
      or(
        isNull(announcements.expiresAt),
        gte(announcements.expiresAt, now)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [items, countResult] = await Promise.all([
    db
      .select({
        id: announcements.id,
        adminId: announcements.adminId,
        title: announcements.title,
        content: announcements.content,
        excerpt: announcements.excerpt,
        type: announcements.type,
        priority: announcements.priority,
        courseId: announcements.courseId,
        batchId: announcements.batchId,
        isActive: announcements.isActive,
        isPinned: announcements.isPinned,
        publishAt: announcements.publishAt,
        expiresAt: announcements.expiresAt,
        createdAt: announcements.createdAt,
        updatedAt: announcements.updatedAt,
        admin: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
      })
      .from(announcements)
      .leftJoin(users, eq(announcements.adminId, users.id))
      .where(whereClause)
      .orderBy(desc(announcements.isPinned), desc(announcements.priority), desc(announcements.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(announcements).where(whereClause),
  ]);

  return { items, total: countResult[0]?.count || 0 };
}

/**
 * Get public announcements (active, published, not expired)
 */
export async function getPublicAnnouncements(
  filters: { courseId?: string; batchId?: string; type?: AnnouncementType } = {},
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  const cacheKey = `${CACHE_KEYS.ANNOUNCEMENTS}:public:${JSON.stringify(filters)}:${pagination.page || 1}`;

  return getOrSet(CACHE_KEYS.ANNOUNCEMENTS, `public:${JSON.stringify(filters)}:${pagination.page || 1}`, async () => {
    return getAnnouncements({ ...filters, publishedOnly: true }, pagination);
  }, TTL.SHORT);
}

/**
 * Get announcement by ID
 */
export async function getAnnouncementById(id: string): Promise<any | null> {
  const result = await db
    .select({
      id: announcements.id,
      adminId: announcements.adminId,
      title: announcements.title,
      content: announcements.content,
      excerpt: announcements.excerpt,
      type: announcements.type,
      priority: announcements.priority,
      courseId: announcements.courseId,
      batchId: announcements.batchId,
      isActive: announcements.isActive,
      isPinned: announcements.isPinned,
      publishAt: announcements.publishAt,
      expiresAt: announcements.expiresAt,
      createdAt: announcements.createdAt,
      updatedAt: announcements.updatedAt,
      admin: {
        id: users.id,
        name: users.name,
        email: users.email,
      },
      course: {
        id: courses.id,
        title: courses.title,
        slug: courses.slug,
      },
      batch: {
        id: batches.id,
        name: batches.title,
      },
    })
    .from(announcements)
    .leftJoin(users, eq(announcements.adminId, users.id))
    .leftJoin(courses, eq(announcements.courseId, courses.id))
    .leftJoin(batches, eq(announcements.batchId, batches.id))
    .where(eq(announcements.id, id))
    .limit(1);

  return result[0] || null;
}

/**
 * Create a new announcement
 */
export async function createAnnouncement(
  data: NewAnnouncement,
  actor: { userId: string; email: string; role: string }
): Promise<any> {
  logger.info(`${LOG_PREFIX} Creating announcement`, { title: data.title, type: data.type, actor: actor.email });

  const result = await db.insert(announcements).values(data).returning();

  await deleteByPattern(`${CACHE_KEYS.ANNOUNCEMENTS}:public`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    userRole: actor.role,
    action: 'create',
    resource: 'announcement',
    resourceId: result[0]?.id,
    newData: { title: data.title, type: data.type },
  });

  logger.info(`${LOG_PREFIX} Announcement created`, { announcementId: result[0]?.id });
  return result[0];
}

/**
 * Update an announcement
 */
export async function updateAnnouncement(
  id: string,
  data: Partial<NewAnnouncement>,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Updating announcement`, { announcementId: id, actor: actor.email });

  const existing = await getAnnouncementById(id);
  if (!existing) return null;

  const result = await db
    .update(announcements)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(announcements.id, id))
    .returning();

  await deleteByPattern(`${CACHE_KEYS.ANNOUNCEMENTS}:public`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'announcement',
    resourceId: id,
    newData: { changes: Object.keys(data) },
  });

  return result[0] || null;
}

/**
 * Toggle announcement active status
 */
export async function toggleAnnouncementActive(
  id: string,
  isActive: boolean,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} ${isActive ? 'Activating' : 'Deactivating'} announcement`, { announcementId: id });

  const result = await db
    .update(announcements)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(announcements.id, id))
    .returning();

  await deleteByPattern(`${CACHE_KEYS.ANNOUNCEMENTS}:public`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'announcement',
    resourceId: id,
  });

  return result[0] || null;
}

/**
 * Toggle announcement pinned status
 */
export async function toggleAnnouncementPinned(
  id: string,
  isPinned: boolean,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} ${isPinned ? 'Pinning' : 'Unpinning'} announcement`, { announcementId: id });

  const result = await db
    .update(announcements)
    .set({ isPinned, updatedAt: new Date() })
    .where(eq(announcements.id, id))
    .returning();

  await deleteByPattern(`${CACHE_KEYS.ANNOUNCEMENTS}:public`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'announcement',
    resourceId: id,
  });

  return result[0] || null;
}

/**
 * Delete an announcement
 */
export async function deleteAnnouncement(
  id: string,
  actor: { userId: string; email: string; role: string }
): Promise<boolean> {
  logger.info(`${LOG_PREFIX} Deleting announcement`, { announcementId: id, actor: actor.email });

  const existing = await getAnnouncementById(id);
  if (!existing) return false;

  await db.delete(announcements).where(eq(announcements.id, id));

  await deleteByPattern(`${CACHE_KEYS.ANNOUNCEMENTS}:public`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'delete',
    resource: 'announcement',
    resourceId: id,
    newData: { title: existing.title },
  });

  return true;
}

/**
 * Get announcement statistics
 */
export async function getAnnouncementStats(): Promise<{
  total: number;
  active: number;
  pinned: number;
  scheduled: number;
  expired: number;
  byType: Record<string, number>;
}> {
  const now = new Date();

  const [
    totalCount,
    activeCount,
    pinnedCount,
    scheduledCount,
    expiredCount,
    generalCount,
    courseCount,
    batchCount,
    maintenanceCount,
    updateCount,
  ] = await Promise.all([
    db.select({ count: count() }).from(announcements),
    db.select({ count: count() }).from(announcements).where(eq(announcements.isActive, true)),
    db.select({ count: count() }).from(announcements).where(eq(announcements.isPinned, true)),
    db.select({ count: count() }).from(announcements).where(
      and(
        eq(announcements.isActive, true),
        gte(announcements.publishAt, now)
      )
    ),
    db.select({ count: count() }).from(announcements).where(
      and(
        eq(announcements.isActive, true),
        lte(announcements.expiresAt, now)
      )
    ),
    db.select({ count: count() }).from(announcements).where(eq(announcements.type, 'general')),
    db.select({ count: count() }).from(announcements).where(eq(announcements.type, 'course')),
    db.select({ count: count() }).from(announcements).where(eq(announcements.type, 'batch')),
    db.select({ count: count() }).from(announcements).where(eq(announcements.type, 'maintenance')),
    db.select({ count: count() }).from(announcements).where(eq(announcements.type, 'update')),
  ]);

  return {
    total: totalCount[0]?.count || 0,
    active: activeCount[0]?.count || 0,
    pinned: pinnedCount[0]?.count || 0,
    scheduled: scheduledCount[0]?.count || 0,
    expired: expiredCount[0]?.count || 0,
    byType: {
      general: generalCount[0]?.count || 0,
      course: courseCount[0]?.count || 0,
      batch: batchCount[0]?.count || 0,
      maintenance: maintenanceCount[0]?.count || 0,
      update: updateCount[0]?.count || 0,
    },
  };
}

/**
 * Get announcements for a user (based on their enrolled courses/batches)
 */
export async function getAnnouncementsForUser(
  userId: string,
  enrolledCourseIds: string[],
  enrolledBatchIds: string[],
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  const { page = 1, limit = 20 } = pagination;
  const offset = (page - 1) * limit;
  const now = new Date();

  // Build conditions for announcements the user should see
  const conditions = [
    eq(announcements.isActive, true),
    or(
      isNull(announcements.publishAt),
      lte(announcements.publishAt, now)
    ),
    or(
      isNull(announcements.expiresAt),
      gte(announcements.expiresAt, now)
    ),
  ];

  // User can see: general announcements, course-specific for enrolled courses, batch-specific for enrolled batches
  const targetConditions = [
    and(eq(announcements.type, 'general'), isNull(announcements.courseId), isNull(announcements.batchId)),
    eq(announcements.type, 'maintenance'),
    eq(announcements.type, 'update'),
  ];

  if (enrolledCourseIds.length > 0) {
    targetConditions.push(
      ...enrolledCourseIds.map(courseId => eq(announcements.courseId, courseId))
    );
  }

  if (enrolledBatchIds.length > 0) {
    targetConditions.push(
      ...enrolledBatchIds.map(batchId => eq(announcements.batchId, batchId))
    );
  }

  const whereClause = and(...conditions, or(...targetConditions));

  const [items, countResult] = await Promise.all([
    db
      .select({
        id: announcements.id,
        title: announcements.title,
        content: announcements.content,
        excerpt: announcements.excerpt,
        type: announcements.type,
        priority: announcements.priority,
        courseId: announcements.courseId,
        batchId: announcements.batchId,
        isPinned: announcements.isPinned,
        createdAt: announcements.createdAt,
      })
      .from(announcements)
      .where(whereClause)
      .orderBy(desc(announcements.isPinned), desc(announcements.priority), desc(announcements.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(announcements).where(whereClause),
  ]);

  return { items, total: countResult[0]?.count || 0 };
}

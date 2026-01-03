/**
 * Batch Service
 * Business logic for batch management
 */

import { db } from '@/config/db';
import { batches, enrollments, courses, users } from '@/db/schema';
import type { Batch, NewBatch, BatchStatus } from '@/db/schema';
import { eq, and, sql, ilike, desc, asc, count, or } from 'drizzle-orm';
import { logger } from '@/utils/logger';
import { getOrSet, deleteFromCache, deleteByPattern, TTL } from '@/utils/cache';
import { createAuditLog } from '@/utils/auditLog';
import { BATCH_MAX_SEATS } from '@/utils/constants';
import { CACHE_KEYS } from '@/config/config';

const LOG_PREFIX = '[BatchService]';

// Types
export interface BatchFilters {
  courseId?: string;
  instructorId?: string;
  status?: BatchStatus;
  isLocked?: boolean;
  search?: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface Actor {
  userId: string;
  email: string;
  role: string;
  ipAddress?: string;
  userAgent?: string;
}

// ==========================================
// Read Operations
// ==========================================

/**
 * Get all batches with filters
 */
export async function getBatches(
  filters: BatchFilters = {},
  pagination: PaginationParams = {}
): Promise<{ items: Batch[]; total: number }> {
  const { courseId, instructorId, status, isLocked, search } = filters;
  const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = pagination;
  const offset = (page - 1) * limit;

  // Build conditions
  const conditions: ReturnType<typeof eq>[] = [];

  if (courseId) {
    conditions.push(eq(batches.courseId, courseId));
  }

  if (instructorId) {
    conditions.push(eq(batches.instructorId, instructorId));
  }

  if (status) {
    conditions.push(eq(batches.status, status));
  }

  if (isLocked !== undefined) {
    conditions.push(eq(batches.isLocked, isLocked));
  }

  if (search) {
    conditions.push(ilike(batches.title, `%${search}%`));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // Get count
  const [countResult] = await db
    .select({ count: count() })
    .from(batches)
    .where(whereClause);

  // Get batches
  const orderColumn = batches[sortBy as keyof typeof batches] ?? batches.createdAt;
  const items = await db
    .select()
    .from(batches)
    .where(whereClause)
    .orderBy(sortOrder === 'asc' ? asc(orderColumn as any) : desc(orderColumn as any))
    .limit(limit)
    .offset(offset);

  return {
    items,
    total: countResult?.count ?? 0,
  };
}

/**
 * Get batches for a course
 */
export async function getBatchesByCourse(courseId: string): Promise<Batch[]> {
  return getOrSet(
    CACHE_KEYS.BATCHES,
    `course:${courseId}`,
    async () => {
      const result = await db
        .select()
        .from(batches)
        .where(eq(batches.courseId, courseId))
        .orderBy(asc(batches.startDate));

      return result;
    },
    TTL.SHORT
  );
}

/**
 * Get batch by ID with enrollment count
 */
export async function getBatchById(batchId: string): Promise<Batch | null> {
  const [batch] = await db
    .select()
    .from(batches)
    .where(eq(batches.id, batchId));

  return batch ?? null;
}

/**
 * Get batch with full details
 */
export async function getBatchWithDetails(batchId: string, userRole?: string): Promise<any | null> {
  const [batch] = await db
    .select({
      id: batches.id,
      title: batches.title,
      description: batches.description,
      startDate: batches.startDate,
      endDate: batches.endDate,
      meetLink: batches.meetLink,
      seatLimit: batches.seatLimit,
      isLocked: batches.isLocked,
      lockedAt: batches.lockedAt,
      lockedReason: batches.lockedReason,
      status: batches.status,
      classTime: batches.classTime,
      classDays: batches.classDays,
      timezone: batches.timezone,
      createdAt: batches.createdAt,
      updatedAt: batches.updatedAt,
      course: {
        id: courses.id,
        title: courses.title,
        slug: courses.slug,
        coverImageUrl: courses.coverImageUrl,
      },
      instructor: {
        id: users.id,
        name: users.name,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(batches)
    .leftJoin(courses, eq(batches.courseId, courses.id))
    .leftJoin(users, eq(batches.instructorId, users.id))
    .where(eq(batches.id, batchId));

  if (!batch) return null;

  // Get enrollment count
  const [enrollmentCount] = await db
    .select({ count: count() })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.batchId, batchId),
        eq(enrollments.status, 'active')
      )
    );

  const result = {
    ...batch,
    enrolledCount: enrollmentCount?.count ?? 0,
    availableSeats: (batch.seatLimit ?? BATCH_MAX_SEATS) - (enrollmentCount?.count ?? 0),
  };

  // Hide meet link for non-admin/instructor
  if (userRole !== 'admin' && userRole !== 'instructor') {
    result.meetLink = null;
  }

  return result;
}

/**
 * Get upcoming batches
 */
export async function getUpcomingBatches(limit = 10): Promise<Batch[]> {
  return getOrSet(
    CACHE_KEYS.BATCHES,
    `upcoming:${limit}`,
    async () => {
      const result = await db
        .select()
        .from(batches)
        .where(
          and(
            eq(batches.status, 'upcoming'),
            eq(batches.isLocked, false)
          )
        )
        .orderBy(asc(batches.startDate))
        .limit(limit);

      return result;
    },
    TTL.SHORT
  );
}

// ==========================================
// Write Operations
// ==========================================

/**
 * Create a new batch
 */
export async function createBatch(
  data: Omit<NewBatch, 'id' | 'createdAt' | 'updatedAt'>,
  actor: Actor
): Promise<Batch> {
  const [batch] = await db
    .insert(batches)
    .values({
      ...data,
      status: 'upcoming',
    })
    .returning();

  if (!batch) {
    throw new Error('Failed to create batch');
  }

  // Create audit log
  await createAuditLog({
    userId: actor.userId,
    action: 'create',
    resource: 'batch',
    resourceId: batch.id,
    description: `Created batch "${batch.title}"`,
    newData: batch,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  // Invalidate cache
  await deleteFromCache(CACHE_KEYS.BATCHES, `course:${data.courseId}`);
  await deleteFromCache(CACHE_KEYS.BATCHES, 'upcoming:10');

  logger.info(`${LOG_PREFIX} Batch created`, { batchId: batch.id, title: batch.title });

  return batch;
}

/**
 * Update a batch
 */
export async function updateBatch(
  batchId: string,
  data: Partial<NewBatch>,
  actor: Actor
): Promise<Batch | null> {
  // Get previous data
  const [existing] = await db
    .select()
    .from(batches)
    .where(eq(batches.id, batchId));

  if (!existing) return null;

  const [batch] = await db
    .update(batches)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(batches.id, batchId))
    .returning();

  if (!batch) return null;

  // Create audit log
  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'batch',
    resourceId: batch.id,
    description: `Updated batch "${batch.title}"`,
    previousData: existing,
    newData: batch,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  // Invalidate cache
  await deleteFromCache(CACHE_KEYS.BATCHES, `course:${batch.courseId}`);
  await deleteFromCache(CACHE_KEYS.BATCHES, 'upcoming:10');

  logger.info(`${LOG_PREFIX} Batch updated`, { batchId: batch.id });

  return batch;
}

/**
 * Update batch status
 */
export async function updateBatchStatus(
  batchId: string,
  status: BatchStatus,
  actor: Actor
): Promise<Batch | null> {
  const [existing] = await db
    .select()
    .from(batches)
    .where(eq(batches.id, batchId));

  if (!existing) return null;

  const [batch] = await db
    .update(batches)
    .set({
      status,
      updatedAt: new Date(),
    })
    .where(eq(batches.id, batchId))
    .returning();

  if (!batch) return null;

  // Create audit log
  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'batch',
    resourceId: batch.id,
    description: `Updated batch status to "${status}"`,
    previousData: { status: existing.status },
    newData: { status },
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  // Invalidate cache
  await deleteFromCache(CACHE_KEYS.BATCHES, `course:${batch.courseId}`);
  await deleteFromCache(CACHE_KEYS.BATCHES, 'upcoming:10');

  logger.info(`${LOG_PREFIX} Batch status updated`, { batchId: batch.id, status });

  return batch;
}

/**
 * Update meet link
 */
export async function updateMeetLink(
  batchId: string,
  meetLink: string,
  actor: Actor
): Promise<Batch | null> {
  const [batch] = await db
    .update(batches)
    .set({
      meetLink,
      updatedAt: new Date(),
    })
    .where(eq(batches.id, batchId))
    .returning();

  if (!batch) return null;

  // Create audit log (don't log the actual meet link for security)
  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'batch',
    resourceId: batch.id,
    description: `Updated meet link for batch "${batch.title}"`,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Meet link updated`, { batchId: batch.id });

  return batch;
}

/**
 * Lock a batch
 */
export async function lockBatch(
  batchId: string,
  reason?: string,
  actor?: Actor
): Promise<Batch | null> {
  const [batch] = await db
    .update(batches)
    .set({
      isLocked: true,
      lockedAt: new Date(),
      lockedReason: reason ?? 'Manually locked by admin',
      updatedAt: new Date(),
    })
    .where(eq(batches.id, batchId))
    .returning();

  if (!batch) return null;

  if (actor) {
    // Create audit log
    await createAuditLog({
      userId: actor.userId,
      action: 'update',
      resource: 'batch',
      resourceId: batch.id,
      description: `Locked batch "${batch.title}". Reason: ${reason ?? 'Manually locked'}`,
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
    });
  }

  // Invalidate cache
  await deleteFromCache(CACHE_KEYS.BATCHES, `course:${batch.courseId}`);
  await deleteFromCache(CACHE_KEYS.BATCHES, 'upcoming:10');

  logger.info(`${LOG_PREFIX} Batch locked`, { batchId: batch.id, reason });

  return batch;
}

/**
 * Unlock a batch
 */
export async function unlockBatch(
  batchId: string,
  actor: Actor
): Promise<Batch | null> {
  const [batch] = await db
    .update(batches)
    .set({
      isLocked: false,
      lockedAt: null,
      lockedReason: null,
      updatedAt: new Date(),
    })
    .where(eq(batches.id, batchId))
    .returning();

  if (!batch) return null;

  // Create audit log
  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'batch',
    resourceId: batch.id,
    description: `Unlocked batch "${batch.title}"`,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  // Invalidate cache
  await deleteFromCache(CACHE_KEYS.BATCHES, `course:${batch.courseId}`);
  await deleteFromCache(CACHE_KEYS.BATCHES, 'upcoming:10');

  logger.info(`${LOG_PREFIX} Batch unlocked`, { batchId: batch.id });

  return batch;
}

/**
 * Delete a batch
 */
export async function deleteBatch(
  batchId: string,
  actor: Actor
): Promise<boolean> {
  // Get batch first
  const [existing] = await db
    .select()
    .from(batches)
    .where(eq(batches.id, batchId));

  if (!existing) return false;

  // Check for active enrollments
  const [enrollmentCount] = await db
    .select({ count: count() })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.batchId, batchId),
        eq(enrollments.status, 'active')
      )
    );

  if ((enrollmentCount?.count ?? 0) > 0) {
    throw new Error('Cannot delete batch with active enrollments');
  }

  // Delete batch
  await db
    .delete(batches)
    .where(eq(batches.id, batchId));

  // Create audit log
  await createAuditLog({
    userId: actor.userId,
    action: 'delete',
    resource: 'batch',
    resourceId: batchId,
    description: `Deleted batch "${existing.title}"`,
    previousData: existing,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  // Invalidate cache
  await deleteFromCache(CACHE_KEYS.BATCHES, `course:${existing.courseId}`);
  await deleteFromCache(CACHE_KEYS.BATCHES, 'upcoming:10');

  logger.info(`${LOG_PREFIX} Batch deleted`, { batchId });

  return true;
}

/**
 * Get batch seat availability
 */
export async function getBatchSeatAvailability(batchId: string): Promise<{
  available: boolean;
  totalSeats: number;
  enrolledCount: number;
  availableSeats: number;
}> {
  const [batch] = await db
    .select()
    .from(batches)
    .where(eq(batches.id, batchId));

  if (!batch) {
    throw new Error('Batch not found');
  }

  const [enrollmentCount] = await db
    .select({ count: count() })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.batchId, batchId),
        eq(enrollments.status, 'active')
      )
    );

  const totalSeats = batch.seatLimit ?? BATCH_MAX_SEATS;
  const enrolledCount = enrollmentCount?.count ?? 0;
  const availableSeats = totalSeats - enrolledCount;

  return {
    available: !batch.isLocked && availableSeats > 0,
    totalSeats,
    enrolledCount,
    availableSeats,
  };
}

/**
 * Get meet link for enrolled user
 */
export async function getMeetLinkForUser(batchId: string, userId: string): Promise<string | null> {
  // Verify user is enrolled in this batch
  const [enrollment] = await db
    .select()
    .from(enrollments)
    .where(
      and(
        eq(enrollments.batchId, batchId),
        eq(enrollments.userId, userId),
        eq(enrollments.status, 'active')
      )
    );

  if (!enrollment) {
    return null;
  }

  const [batch] = await db
    .select({ meetLink: batches.meetLink })
    .from(batches)
    .where(eq(batches.id, batchId));

  return batch?.meetLink ?? null;
}

/**
 * Batch Lock Job
 * Automatically locks batches when:
 * 1. They reach maximum capacity
 * 2. They transition to ongoing/completed status
 * 3. Start date has passed
 * 
 * This runs as a cron job to catch any edge cases the real-time
 * transaction might have missed.
 */

import { db } from '../config/db';
import { batches, enrollments } from '../db/schema';
import { eq, and, sql, lt, count } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { BATCH_MAX_SEATS } from '../utils/constants';

const LOG_PREFIX = '[BatchLockJob]';

/**
 * Check and auto-lock batches that are at capacity
 */
export async function lockFullBatches(): Promise<{ locked: number }> {
  logger.info(`${LOG_PREFIX}/lockFullBatches: Starting capacity check`);

  try {
    // Get all unlocked upcoming batches
    const unlockedBatches = await db
      .select()
      .from(batches)
      .where(
        and(
          eq(batches.isLocked, false),
          eq(batches.status, 'upcoming')
        )
      );

    let lockedCount = 0;

    for (const batch of unlockedBatches) {
      // Count active enrollments
      const [enrollmentResult] = await db
        .select({ count: count() })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.batchId, batch.id),
            eq(enrollments.status, 'active')
          )
        );

      const enrollmentCount = enrollmentResult?.count ?? 0;
      const maxSeats = batch.seatLimit ?? BATCH_MAX_SEATS;

      if (enrollmentCount >= maxSeats) {
        await db
          .update(batches)
          .set({
            isLocked: true,
            lockedAt: new Date(),
            lockedReason: 'Maximum capacity reached (auto-locked)',
            updatedAt: new Date(),
          })
          .where(eq(batches.id, batch.id));

        lockedCount++;
        logger.info(`${LOG_PREFIX}/lockFullBatches: Locked batch ${batch.id} (${enrollmentCount}/${maxSeats})`);
      }
    }

    logger.info(`${LOG_PREFIX}/lockFullBatches: Completed, locked ${lockedCount} batches`);

    return { locked: lockedCount };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/lockFullBatches: Error`, { error });
    throw error;
  }
}

/**
 * Transition batches based on dates
 * - Upcoming -> Ongoing when start date passes
 * - Ongoing -> Completed when end date passes
 */
export async function transitionBatchStatuses(): Promise<{
  toOngoing: number;
  toCompleted: number;
}> {
  logger.info(`${LOG_PREFIX}/transitionBatchStatuses: Starting status transitions`);

  try {
    const now = new Date();
    let toOngoing = 0;
    let toCompleted = 0;

    // Upcoming -> Ongoing (start date has passed)
    const upcomingBatches = await db
      .select()
      .from(batches)
      .where(
        and(
          eq(batches.status, 'upcoming'),
          lt(batches.startDate, now)
        )
      );

    for (const batch of upcomingBatches) {
      await db
        .update(batches)
        .set({
          status: 'ongoing',
          isLocked: true, // Lock when going live
          lockedAt: new Date(),
          lockedReason: 'Batch has started',
          updatedAt: new Date(),
        })
        .where(eq(batches.id, batch.id));

      toOngoing++;
      logger.info(`${LOG_PREFIX}/transitionBatchStatuses: Batch ${batch.id} -> ongoing`);
    }

    // Ongoing -> Completed (end date has passed)
    const ongoingBatches = await db
      .select()
      .from(batches)
      .where(
        and(
          eq(batches.status, 'ongoing'),
          sql`${batches.endDate} IS NOT NULL`,
          lt(batches.endDate, now)
        )
      );

    for (const batch of ongoingBatches) {
      await db
        .update(batches)
        .set({
          status: 'completed',
          updatedAt: new Date(),
        })
        .where(eq(batches.id, batch.id));

      toCompleted++;
      logger.info(`${LOG_PREFIX}/transitionBatchStatuses: Batch ${batch.id} -> completed`);
    }

    logger.info(`${LOG_PREFIX}/transitionBatchStatuses: Completed (ongoing: ${toOngoing}, completed: ${toCompleted})`);

    return { toOngoing, toCompleted };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/transitionBatchStatuses: Error`, { error });
    throw error;
  }
}

/**
 * Main job runner - combines all batch management tasks
 */
export async function runBatchLockJob(): Promise<void> {
  logger.info(`${LOG_PREFIX}/runBatchLockJob: Starting batch management job`);

  try {
    const lockResult = await lockFullBatches();
    const transitionResult = await transitionBatchStatuses();

    logger.info(`${LOG_PREFIX}/runBatchLockJob: Completed`, {
      locked: lockResult.locked,
      toOngoing: transitionResult.toOngoing,
      toCompleted: transitionResult.toCompleted,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX}/runBatchLockJob: Job failed`, { error });
  }
}

/**
 * Schedule interval (recommended: every 5 minutes)
 */
export const BATCH_LOCK_JOB_INTERVAL = 5 * 60 * 1000; // 5 minutes

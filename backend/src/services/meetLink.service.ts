/**
 * Meet Link Service
 * Handles secure access to Google Meet links with signed URLs
 */

import crypto from 'crypto';
import { db } from '@/config/db';
import { batches, enrollments } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { logger } from '@/utils/logger';
import { env } from '@/config/env';

const LOG_PREFIX = '[MeetLinkService]';

/**
 * Generate a signed URL for meet link access
 * @param batchId - Batch ID
 * @param userId - User ID
 * @param expiryMinutes - URL expiry time in minutes
 * @returns Signed URL or null if access denied
 */
export async function generateMeetLinkAccess(
  batchId: string,
  userId: string,
  expiryMinutes: number = 60
): Promise<{ success: boolean; signedUrl?: string; error?: string }> {
  try {
    // Check if user is enrolled in the batch
    const [enrollment] = await db
      .select()
      .from(enrollments)
      .where(and(
        eq(enrollments.userId, userId),
        eq(enrollments.batchId, batchId)
      ));

    if (!enrollment) {
      return { success: false, error: 'User not enrolled in this batch' };
    }

    // Check if batch has a meet link
    const [batch] = await db
      .select({ meetLink: batches.meetLink, status: batches.status })
      .from(batches)
      .where(eq(batches.id, batchId));

    if (!batch?.meetLink) {
      return { success: false, error: 'Meet link not available' };
    }

    // Check if batch is active
    if (batch.status !== 'ongoing') {
      return { success: false, error: 'Batch is not currently active' };
    }

    // Generate signed URL
    const expiryTime = Math.floor(Date.now() / 1000) + (expiryMinutes * 60);
    const payload = `${batchId}:${userId}:${expiryTime}`;
    const signature = crypto
      .createHmac('sha256', env.JWT_SECRET)
      .update(payload)
      .digest('hex');

    const signedUrl = `/api/batches/${batchId}/join-class?user=${userId}&expiry=${expiryTime}&sig=${signature}`;

    logger.info(`${LOG_PREFIX} Generated signed meet link access`, {
      batchId,
      userId,
      expiryMinutes,
    });

    return { success: true, signedUrl };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error generating meet link access`, { error, batchId, userId });
    return { success: false, error: 'Failed to generate access link' };
  }
}

/**
 * Verify signed URL and return meet link
 * @param batchId - Batch ID
 * @param userId - User ID
 * @param expiry - Expiry timestamp
 * @param signature - URL signature
 * @returns Meet link URL or null if invalid
 */
export async function verifyMeetLinkAccess(
  batchId: string,
  userId: string,
  expiry: string,
  signature: string
): Promise<{ valid: boolean; meetLink?: string; error?: string }> {
  try {
    // Check if URL has expired
    const currentTime = Math.floor(Date.now() / 1000);
    const expiryTime = parseInt(expiry);

    if (currentTime > expiryTime) {
      return { valid: false, error: 'Access link has expired' };
    }

    // Verify signature
    const payload = `${batchId}:${userId}:${expiryTime}`;
    const expectedSignature = crypto
      .createHmac('sha256', env.JWT_SECRET)
      .update(payload)
      .digest('hex');

    if (!crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    )) {
      return { valid: false, error: 'Invalid access signature' };
    }

    // Check enrollment and get meet link
    const [result] = await db
      .select({
        meetLink: batches.meetLink,
        batchStatus: batches.status,
        enrollmentStatus: enrollments.status,
      })
      .from(batches)
      .innerJoin(enrollments, and(
        eq(enrollments.batchId, batches.id),
        eq(enrollments.userId, userId)
      ))
      .where(and(
        eq(batches.id, batchId),
        eq(enrollments.userId, userId)
      ));

    if (!result?.meetLink) {
      return { valid: false, error: 'Meet link not available' };
    }

    if (result.batchStatus !== 'ongoing') {
      return { valid: false, error: 'Batch is not currently active' };
    }

    if (result.enrollmentStatus !== 'active') {
      return { valid: false, error: 'Enrollment is not active' };
    }

    logger.info(`${LOG_PREFIX} Meet link access verified`, {
      batchId,
      userId,
    });

    return { valid: true, meetLink: result.meetLink };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error verifying meet link access`, { error, batchId, userId });
    return { valid: false, error: 'Failed to verify access' };
  }
}

/**
 * Track meet link access for analytics
 * @param batchId - Batch ID
 * @param userId - User ID
 * @param action - Action performed (join, leave, etc.)
 */
export async function trackMeetLinkAccess(
  batchId: string,
  userId: string,
  action: 'join' | 'leave' | 'access_denied'
): Promise<void> {
  try {
    // This could be stored in a separate analytics table
    // For now, just log it
    logger.info(`${LOG_PREFIX} Meet link access tracked`, {
      batchId,
      userId,
      action,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error tracking meet link access`, { error, batchId, userId, action });
  }
}
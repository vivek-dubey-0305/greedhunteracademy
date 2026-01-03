/**
 * Batch Controller
 * HTTP handlers for batch endpoints
 */

import type { Request, Response } from 'express';
import * as batchService from '@/services/batch.service';
import * as meetLinkService from '@/services/meetLink.service';
import { successResponse, errorResponse } from '@/utils/response';
import { logger } from '@/utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[BatchController]';

// ==========================================
// Public Endpoints
// ==========================================

/**
 * Get batches for a course
 */
export async function getBatchesByCourse(req: Request, res: Response): Promise<void> {
  try {
    const courseId = getRequiredParam(req, res, 'courseId');
    if (!courseId) return;
    const batches = await batchService.getBatchesByCourse(courseId);

    successResponse(res, 'Batches retrieved', { batches });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get batches by course error`, { error, courseId: req.params.courseId });
    errorResponse(res, 'Failed to get batches', 500);
  }
}

/**
 * Get batch by ID
 */
export async function getBatchById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const userRole = req.user?.role;
    const batch = await batchService.getBatchWithDetails(id, userRole);

    if (!batch) {
      errorResponse(res, 'Batch not found', 404);
      return;
    }

    successResponse(res, 'Batch retrieved', { batch });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get batch by ID error`, { error, batchId: req.params.id });
    errorResponse(res, 'Failed to get batch', 500);
  }
}

/**
 * Get upcoming batches
 */
export async function getUpcomingBatches(req: Request, res: Response): Promise<void> {
  try {
    const limit = parseInt(req.query.limit as string) || 10;
    const batches = await batchService.getUpcomingBatches(limit);

    successResponse(res, 'Upcoming batches retrieved', { batches });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get upcoming batches error`, { error });
    errorResponse(res, 'Failed to get upcoming batches', 500);
  }
}

/**
 * Get batch seat availability
 */
export async function getBatchSeats(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const availability = await batchService.getBatchSeatAvailability(id);

    successResponse(res, 'Seat availability retrieved', availability);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get batch seats error`, { error, batchId: req.params.id });
    errorResponse(res, 'Failed to get seat availability', 500);
  }
}

/**
 * Get signed meet link access URL for enrolled user
 */
export async function getMeetLink(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const userId = req.user!.userId;

    const result = await meetLinkService.generateMeetLinkAccess(id, userId);

    if (!result.success) {
      errorResponse(res, result.error || 'Meet link access denied', 403);
      return;
    }

    successResponse(res, 'Meet link access granted', { accessUrl: result.signedUrl });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get meet link access error`, { error, batchId: req.params.id });
    errorResponse(res, 'Failed to get meet link access', 500);
  }
}

/**
 * Join class via signed URL - redirects to actual meet link
 */
export async function joinClass(req: Request, res: Response): Promise<void> {
  try {
    const batchId = getRequiredParam(req, res, 'id');
    if (!batchId) return;

    const { user, expiry, sig } = req.query;

    if (!user || !expiry || !sig) {
      errorResponse(res, 'Invalid access parameters', 400);
      return;
    }

    const verification = await meetLinkService.verifyMeetLinkAccess(
      batchId,
      user as string,
      expiry as string,
      sig as string
    );

    if (!verification.valid) {
      // Track access denial
      await meetLinkService.trackMeetLinkAccess(batchId, user as string, 'access_denied');
      errorResponse(res, verification.error || 'Access denied', 403);
      return;
    }

    // Track successful access
    await meetLinkService.trackMeetLinkAccess(batchId, user as string, 'join');

    // Redirect to actual meet link
    res.redirect(verification.meetLink!);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Join class error`, { error, batchId: req.params.id });
    errorResponse(res, 'Failed to join class', 500);
  }
}

// ==========================================
// Admin/Instructor Endpoints
// ==========================================

/**
 * Get all batches (admin)
 */
export async function getBatches(req: Request, res: Response): Promise<void> {
  try {
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    // Build filters
    const filters: batchService.BatchFilters = {
      courseId: req.query.courseId as string,
      instructorId: req.query.instructorId as string,
      status: req.query.status as any,
      isLocked: req.query.isLocked === 'true',
      search: req.query.search as string,
    };

    // Instructor can only see their own batches
    if (actor.role === 'instructor') {
      filters.instructorId = actor.userId;
    }

    const pagination: batchService.PaginationParams = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
      sortBy: req.query.sortBy as string,
      sortOrder: req.query.sortOrder as 'asc' | 'desc',
    };

    const result = await batchService.getBatches(filters, pagination);

    successResponse(res, 'Batches retrieved', {
      batches: result.items,
      total: result.total,
      page: pagination.page,
      limit: pagination.limit,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get batches error`, { error });
    errorResponse(res, 'Failed to get batches', 500);
  }
}

/**
 * Create a batch
 */
export async function createBatch(req: Request, res: Response): Promise<void> {
  try {
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    // If instructor, set themselves as instructor
    const instructorId = actor.role === 'instructor' ? actor.userId : req.body.instructorId;

    const batch = await batchService.createBatch(
      {
        ...req.body,
        instructorId,
      },
      actor
    );

    successResponse(res, 'Batch created successfully', { batch }, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Create batch error`, { error });
    errorResponse(res, 'Failed to create batch', 500);
  }
}

/**
 * Update a batch
 */
export async function updateBatch(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    // If instructor, verify they own the batch
    if (actor.role === 'instructor') {
      const existingBatch = await batchService.getBatchById(id);
      if (!existingBatch || existingBatch.instructorId !== actor.userId) {
        errorResponse(res, 'Not authorized to update this batch', 403);
        return;
      }
    }

    const batch = await batchService.updateBatch(id, req.body, actor);

    if (!batch) {
      errorResponse(res, 'Batch not found', 404);
      return;
    }

    successResponse(res, 'Batch updated successfully', { batch });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update batch error`, { error, batchId: req.params.id });
    errorResponse(res, 'Failed to update batch', 500);
  }
}

/**
 * Update batch status
 */
export async function updateBatchStatus(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { status } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const batch = await batchService.updateBatchStatus(id, status, actor);

    if (!batch) {
      errorResponse(res, 'Batch not found', 404);
      return;
    }

    successResponse(res, 'Batch status updated', { batch });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update batch status error`, { error, batchId: req.params.id });
    errorResponse(res, 'Failed to update batch status', 500);
  }
}

/**
 * Update meet link
 */
export async function updateMeetLink(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { meetLink } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    // If instructor, verify they own the batch
    if (actor.role === 'instructor') {
      const existingBatch = await batchService.getBatchById(id);
      if (!existingBatch || existingBatch.instructorId !== actor.userId) {
        errorResponse(res, 'Not authorized to update this batch', 403);
        return;
      }
    }

    const batch = await batchService.updateMeetLink(id, meetLink, actor);

    if (!batch) {
      errorResponse(res, 'Batch not found', 404);
      return;
    }

    successResponse(res, 'Meet link updated', { batch });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update meet link error`, { error, batchId: req.params.id });
    errorResponse(res, 'Failed to update meet link', 500);
  }
}

/**
 * Lock a batch
 */
export async function lockBatch(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { reason } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const batch = await batchService.lockBatch(id, reason, actor);

    if (!batch) {
      errorResponse(res, 'Batch not found', 404);
      return;
    }

    successResponse(res, 'Batch locked', { batch });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Lock batch error`, { error, batchId: req.params.id });
    errorResponse(res, 'Failed to lock batch', 500);
  }
}

/**
 * Unlock a batch
 */
export async function unlockBatch(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const batch = await batchService.unlockBatch(id, actor);

    if (!batch) {
      errorResponse(res, 'Batch not found', 404);
      return;
    }

    successResponse(res, 'Batch unlocked', { batch });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Unlock batch error`, { error, batchId: req.params.id });
    errorResponse(res, 'Failed to unlock batch', 500);
  }
}

/**
 * Delete a batch
 */
export async function deleteBatch(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const deleted = await batchService.deleteBatch(id, actor);

    if (!deleted) {
      errorResponse(res, 'Batch not found', 404);
      return;
    }

    successResponse(res, 'Batch deleted successfully');
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to delete batch';
    logger.error(`${LOG_PREFIX} Delete batch error`, { error, batchId: req.params.id });
    errorResponse(res, errorMessage, 400);
  }
}

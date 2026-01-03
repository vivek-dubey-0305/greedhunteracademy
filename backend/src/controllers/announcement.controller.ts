/**
 * Announcement Controller
 * Handles announcement CRUD endpoints
 */

import { Request, Response } from 'express';
import * as announcementService from '../services/announcement.service';
import * as enrollmentService from '../services/enrollment.service';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[AnnouncementController]';

/**
 * Get public announcements (for all users)
 */
export async function getPublicAnnouncements(req: Request, res: Response): Promise<void> {
  try {
    const { courseId, batchId, type, page, limit } = req.query;

    const filters: any = {};
    if (courseId) filters.courseId = courseId as string;
    if (batchId) filters.batchId = batchId as string;
    if (type) filters.type = type as string;

    const result = await announcementService.getPublicAnnouncements(filters, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Announcements retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting public announcements`, { error });
    errorResponse(res, 'Failed to get announcements', 500);
  }
}

/**
 * Get announcements for authenticated user (based on enrollments)
 */
export async function getMyAnnouncements(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const { page, limit } = req.query;

    // Get user's enrolled courses and batches
    const enrollments = await enrollmentService.getUserEnrollments(userId);
    const activeEnrollments = enrollments.filter((e: any) => e.status === 'active');
    const courseIds = activeEnrollments.map((e: any) => e.courseId);
    const batchIds = activeEnrollments.filter((e: any) => e.batchId).map((e: any) => e.batchId);

    const result = await announcementService.getAnnouncementsForUser(
      userId,
      courseIds,
      batchIds,
      {
        page: page ? parseInt(page as string, 10) : 1,
        limit: limit ? parseInt(limit as string, 10) : 20,
      }
    );

    successResponse(res, 'Announcements retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting user announcements`, { error });
    errorResponse(res, 'Failed to get announcements', 500);
  }
}

/**
 * Get single announcement by ID
 */
export async function getAnnouncementById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const announcement = await announcementService.getAnnouncementById(id);

    if (!announcement) {
      errorResponse(res, 'Announcement not found', 404);
      return;
    }

    // Check if user can view this announcement (if not admin)
    if (req.user!.role !== 'admin') {
      const now = new Date();
      const isPublished = !announcement.publishAt || new Date(announcement.publishAt) <= now;
      const isNotExpired = !announcement.expiresAt || new Date(announcement.expiresAt) >= now;

      if (!announcement.isActive || !isPublished || !isNotExpired) {
        errorResponse(res, 'Announcement not found', 404);
        return;
      }
    }

    successResponse(res, 'Announcement retrieved successfully', announcement);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting announcement`, { error });
    errorResponse(res, 'Failed to get announcement', 500);
  }
}

// ============ ADMIN ROUTES ============

/**
 * Get all announcements (admin)
 */
export async function getAnnouncements(req: Request, res: Response): Promise<void> {
  try {
    const { adminId, type, priority, courseId, batchId, isActive, isPinned, search, page, limit } = req.query;

    const filters: any = {};
    if (adminId) filters.adminId = adminId as string;
    if (type) filters.type = type as string;
    if (priority) filters.priority = priority as string;
    if (courseId) filters.courseId = courseId as string;
    if (batchId) filters.batchId = batchId as string;
    if (isActive !== undefined) filters.isActive = isActive === 'true';
    if (isPinned !== undefined) filters.isPinned = isPinned === 'true';
    if (search) filters.search = search as string;

    const result = await announcementService.getAnnouncements(filters, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Announcements retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting announcements (admin)`, { error });
    errorResponse(res, 'Failed to get announcements', 500);
  }
}

/**
 * Get announcement statistics (admin)
 */
export async function getAnnouncementStats(req: Request, res: Response): Promise<void> {
  try {
    const stats = await announcementService.getAnnouncementStats();
    successResponse(res, 'Announcement stats retrieved successfully', stats);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting announcement stats`, { error });
    errorResponse(res, 'Failed to get announcement stats', 500);
  }
}

/**
 * Create a new announcement (admin)
 */
export async function createAnnouncement(req: Request, res: Response): Promise<void> {
  try {
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };
    const { title, content, excerpt, type, priority, courseId, batchId, isActive, isPinned, publishAt, expiresAt } = req.body;

    const announcement = await announcementService.createAnnouncement(
      {
        adminId: actor.userId,
        title,
        content,
        excerpt,
        type: type || 'general',
        priority: priority || 'normal',
        courseId,
        batchId,
        isActive: isActive !== false,
        isPinned: isPinned || false,
        publishAt: publishAt ? new Date(publishAt) : null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      },
      actor
    );

    successResponse(res, 'Announcement created successfully', announcement, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error creating announcement`, { error });
    errorResponse(res, 'Failed to create announcement', 500);
  }
}

/**
 * Update an announcement (admin)
 */
export async function updateAnnouncement(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };
    const { title, content, excerpt, type, priority, courseId, batchId, publishAt, expiresAt } = req.body;

    const data: any = {};
    if (title !== undefined) data.title = title;
    if (content !== undefined) data.content = content;
    if (excerpt !== undefined) data.excerpt = excerpt;
    if (type !== undefined) data.type = type;
    if (priority !== undefined) data.priority = priority;
    if (courseId !== undefined) data.courseId = courseId;
    if (batchId !== undefined) data.batchId = batchId;
    if (publishAt !== undefined) data.publishAt = publishAt ? new Date(publishAt) : null;
    if (expiresAt !== undefined) data.expiresAt = expiresAt ? new Date(expiresAt) : null;

    const announcement = await announcementService.updateAnnouncement(id, data, actor);

    if (!announcement) {
      errorResponse(res, 'Announcement not found', 404);
      return;
    }

    successResponse(res, 'Announcement updated successfully', announcement);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error updating announcement`, { error });
    errorResponse(res, 'Failed to update announcement', 500);
  }
}

/**
 * Toggle announcement active status (admin)
 */
export async function toggleActive(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { isActive } = req.body;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const announcement = await announcementService.toggleAnnouncementActive(id, isActive, actor);

    if (!announcement) {
      errorResponse(res, 'Announcement not found', 404);
      return;
    }

    successResponse(res, `Announcement ${isActive ? 'activated' : 'deactivated'} successfully`, announcement);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error toggling announcement active`, { error });
    errorResponse(res, 'Failed to update announcement', 500);
  }
}

/**
 * Toggle announcement pinned status (admin)
 */
export async function togglePinned(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { isPinned } = req.body;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const announcement = await announcementService.toggleAnnouncementPinned(id, isPinned, actor);

    if (!announcement) {
      errorResponse(res, 'Announcement not found', 404);
      return;
    }

    successResponse(res, `Announcement ${isPinned ? 'pinned' : 'unpinned'} successfully`, announcement);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error toggling announcement pinned`, { error });
    errorResponse(res, 'Failed to update announcement', 500);
  }
}

/**
 * Delete an announcement (admin)
 */
export async function deleteAnnouncement(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const deleted = await announcementService.deleteAnnouncement(id, actor);

    if (!deleted) {
      errorResponse(res, 'Announcement not found', 404);
      return;
    }

    successResponse(res, 'Announcement deleted successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error deleting announcement`, { error });
    errorResponse(res, 'Failed to delete announcement', 500);
  }
}

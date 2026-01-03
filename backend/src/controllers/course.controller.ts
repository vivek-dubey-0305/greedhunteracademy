/**
 * Course Controller
 * Handles course management endpoints
 */

import type { Request, Response } from 'express';
import * as courseService from '../services/course.service';
import { successResponse, errorResponse, paginatedResponse, createdResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[CourseController]';

/**
 * GET /courses
 * Get all courses (public - only published)
 */
export async function getCourses(req: Request, res: Response): Promise<void> {
  try {
    const { page = 1, limit = 20, sortBy, sortOrder, search, type, level, category, isFeatured } = req.query;

    const filters = {
      search: search as string | undefined,
      type: type as 'live' | 'offline' | 'youtube' | undefined,
      level: level as 'beginner' | 'intermediate' | 'advanced' | undefined,
      category: category as string | undefined,
      isFeatured: isFeatured !== undefined ? isFeatured === 'true' : undefined,
    };

    const pagination = {
      page: Number(page),
      limit: Number(limit),
      sortBy: sortBy as string | undefined,
      sortOrder: sortOrder as 'asc' | 'desc' | undefined,
    };

    const result = await courseService.getPublishedCourses(filters, pagination);

    const totalPages = Math.ceil(result.total / pagination.limit);

    paginatedResponse(res, 'Courses retrieved successfully', result.courses, {
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
      totalPages,
      hasNext: pagination.page < totalPages,
      hasPrev: pagination.page > 1,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get courses error`, { error });
    errorResponse(res, 'Failed to get courses', 500);
  }
}

/**
 * GET /courses/admin
 * Get all courses for admin (includes all statuses)
 */
export async function getCoursesAdmin(req: Request, res: Response): Promise<void> {
  try {
    const { page = 1, limit = 20, sortBy, sortOrder, search, type, status, level, category, isFeatured, isDeleted, instructorId } = req.query;

    const filters = {
      search: search as string | undefined,
      type: type as 'live' | 'offline' | 'youtube' | undefined,
      status: status as 'draft' | 'pending_review' | 'published' | 'archived' | undefined,
      level: level as 'beginner' | 'intermediate' | 'advanced' | undefined,
      category: category as string | undefined,
      isFeatured: isFeatured !== undefined ? isFeatured === 'true' : undefined,
      isDeleted: isDeleted !== undefined ? isDeleted === 'true' : undefined,
      instructorId: instructorId as string | undefined,
    };

    const pagination = {
      page: Number(page),
      limit: Number(limit),
      sortBy: sortBy as string | undefined,
      sortOrder: sortOrder as 'asc' | 'desc' | undefined,
    };

    const result = await courseService.getCourses(filters, pagination);

    const totalPages = Math.ceil(result.total / pagination.limit);

    paginatedResponse(res, 'Courses retrieved successfully', result.courses, {
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
      totalPages,
      hasNext: pagination.page < totalPages,
      hasPrev: pagination.page > 1,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get courses admin error`, { error });
    errorResponse(res, 'Failed to get courses', 500);
  }
}

/**
 * GET /courses/:id
 * Get course by ID
 */
export async function getCourseById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const course = await courseService.getCourseById(id);

    if (!course) {
      errorResponse(res, 'Course not found', 404);
      return;
    }

    // Check if course is accessible (published or user is admin/instructor)
    if (course.status !== 'published' && course.isDeleted) {
      if (!req.user || (req.user.role !== 'admin' && req.user.userId !== course.instructorId)) {
        errorResponse(res, 'Course not found', 404);
        return;
      }
    }

    successResponse(res, 'Course retrieved successfully', course);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get course by ID error`, { error });
    errorResponse(res, 'Failed to get course', 500);
  }
}

/**
 * GET /courses/:id/details
 * Get course with full details
 */
export async function getCourseDetails(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    
    const result = await courseService.getCourseWithDetails(id);

    if (!result) {
      errorResponse(res, 'Course not found', 404);
      return;
    }

    successResponse(res, 'Course details retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get course details error`, { error });
    errorResponse(res, 'Failed to get course details', 500);
  }
}

/**
 * GET /courses/slug/:slug
 * Get course by slug
 */
export async function getCourseBySlug(req: Request, res: Response): Promise<void> {
  try {
    const slug = getRequiredParam(req, res, 'slug');
    if (!slug) return;

    const course = await courseService.getCourseBySlug(slug);

    if (!course) {
      errorResponse(res, 'Course not found', 404);
      return;
    }

    successResponse(res, 'Course retrieved successfully', course);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get course by slug error`, { error });
    errorResponse(res, 'Failed to get course', 500);
  }
}

/**
 * GET /courses/categories
 * Get all course categories
 */
export async function getCategories(req: Request, res: Response): Promise<void> {
  try {
    const categories = await courseService.getCategories();
    successResponse(res, 'Categories retrieved successfully', categories);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get categories error`, { error });
    errorResponse(res, 'Failed to get categories', 500);
  }
}

/**
 * POST /courses
 * Create course (admin/instructor only)
 */
export async function createCourse(req: Request, res: Response): Promise<void> {
  try {
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
    };

    const course = await courseService.createCourse(req.body, actor.userId, actor);

    createdResponse(res, 'Course created successfully', course);
  } catch (error: any) {
    logger.error(`${LOG_PREFIX} Create course error`, { error });

    if (error.message?.includes('slug already exists')) {
      errorResponse(res, 'A course with this slug already exists', 409);
      return;
    }

    errorResponse(res, 'Failed to create course', 500);
  }
}

/**
 * PUT /courses/:id
 * Update course (admin/instructor only)
 */
export async function updateCourse(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    if (!id) {
      errorResponse(res, 'Course ID is required', 400);
      return;
    }
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
    };

    // Check course access for instructors
    if (req.user!.role === 'instructor') {
      const course = await courseService.getCourseById(id);
      if (!course || course.instructorId !== req.user!.userId) {
        errorResponse(res, 'Access denied', 403);
        return;
      }
    }

    const course = await courseService.updateCourse(id, req.body, actor);

    if (!course) {
      errorResponse(res, 'Course not found', 404);
      return;
    }

    successResponse(res, 'Course updated successfully', course);
  } catch (error: any) {
    logger.error(`${LOG_PREFIX} Update course error`, { error });

    if (error.message?.includes('slug already exists')) {
      errorResponse(res, 'A course with this slug already exists', 409);
      return;
    }

    errorResponse(res, 'Failed to update course', 500);
  }
}

/**
 * PATCH /courses/:id/publish
 * Publish/unpublish course
 */
export async function publishCourse(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    if (!id) {
      errorResponse(res, 'Course ID is required', 400);
      return;
    }
    const { published } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
    };

    const course = await courseService.publishCourse(id, published, actor);

    if (!course) {
      errorResponse(res, 'Course not found', 404);
      return;
    }

    successResponse(res, `Course ${published ? 'published' : 'unpublished'} successfully`, course);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Publish course error`, { error });
    errorResponse(res, 'Failed to publish course', 500);
  }
}

/**
 * PATCH /courses/:id/feature
 * Feature/unfeature course (admin only)
 */
export async function featureCourse(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    if (!id) {
      errorResponse(res, 'Course ID is required', 400);
      return;
    }
    const { featured } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
    };

    const course = await courseService.featureCourse(id, featured, actor);

    if (!course) {
      errorResponse(res, 'Course not found', 404);
      return;
    }

    successResponse(res, `Course ${featured ? 'featured' : 'unfeatured'} successfully`, course);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Feature course error`, { error });
    errorResponse(res, 'Failed to feature course', 500);
  }
}

/**
 * DELETE /courses/:id
 * Delete course (soft delete)
 */
export async function deleteCourse(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    if (!id) {
      errorResponse(res, 'Course ID is required', 400);
      return;
    }
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
    };

    const success = await courseService.deleteCourse(id, actor);

    if (!success) {
      errorResponse(res, 'Course not found', 404);
      return;
    }

    successResponse(res, 'Course deleted successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete course error`, { error });
    errorResponse(res, 'Failed to delete course', 500);
  }
}

/**
 * POST /courses/:id/image
 * Upload course image
 */
export async function uploadCourseImage(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    if (!id) {
      errorResponse(res, 'Course ID is required', 400);
      return;
    }
    const { type } = req.query;
    const file = req.file;

    if (!file) {
      errorResponse(res, 'No file uploaded', 400);
      return;
    }

    const imageType = type === 'thumbnail' ? 'thumbnail' : 'cover';
    const result = await courseService.updateCourseImage(id, file, imageType);

    if (!result) {
      errorResponse(res, 'Course not found', 404);
      return;
    }

    successResponse(res, 'Image uploaded successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Upload course image error`, { error });
    errorResponse(res, 'Failed to upload image', 500);
  }
}

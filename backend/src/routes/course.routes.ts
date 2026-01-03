/**
 * Course Routes
 * Course management endpoints
 */

import { Router } from 'express';
import * as courseController from '../controllers/course.controller';
import { authenticate, requireAdmin, requireAdminOrInstructor, optionalAuth } from '../middlewares/auth.middleware';
import { validateBody, validateQuery, validateParams } from '../middlewares/validate.middleware';
import { courseImageUploader } from '../middlewares/fileUpload.middleware';
import { createCourseSchema, updateCourseSchema, publishCourseSchema, featureCourseSchema } from '../validators/course.schema';
import { paginationSchema, idParamSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Course filters schema
const courseFiltersSchema = paginationSchema.extend({
  search: z.string().optional(),
  type: z.enum(['live', 'offline', 'youtube']).optional(),
  status: z.enum(['draft', 'pending_review', 'published', 'archived']).optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  category: z.string().optional(),
  isFeatured: z.string().optional(),
  isDeleted: z.string().optional(),
  instructorId: z.string().uuid().optional(),
});

// Slug param schema
const slugParamSchema = z.object({
  slug: z.string().min(1),
});

// Public routes
router.get('/categories', courseController.getCategories);
router.get('/slug/:slug', validateParams(slugParamSchema), courseController.getCourseBySlug);
router.get('/', optionalAuth, validateQuery(courseFiltersSchema), courseController.getCourses);
router.get('/:id', optionalAuth, validateParams(idParamSchema), courseController.getCourseById);
router.get('/:id/details', optionalAuth, validateParams(idParamSchema), courseController.getCourseDetails);

// Admin routes
router.get('/admin/all', authenticate, requireAdmin, validateQuery(courseFiltersSchema), courseController.getCoursesAdmin);

// Admin/Instructor routes
router.post('/', authenticate, requireAdminOrInstructor, validateBody(createCourseSchema), courseController.createCourse);
router.put('/:id', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), validateBody(updateCourseSchema), courseController.updateCourse);
router.patch('/:id/publish', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), validateBody(publishCourseSchema), courseController.publishCourse);
router.post('/:id/image', authenticate, requireAdminOrInstructor, validateParams(idParamSchema), courseImageUploader, courseController.uploadCourseImage);

// Admin only routes
router.patch('/:id/feature', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(featureCourseSchema), courseController.featureCourse);
router.delete('/:id', authenticate, requireAdmin, validateParams(idParamSchema), courseController.deleteCourse);

export default router;

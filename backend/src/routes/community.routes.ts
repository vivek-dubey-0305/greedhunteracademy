/**
 * Community Routes
 * Community posts and comments endpoints
 */

import { Router } from 'express';
import * as communityController from '../controllers/community.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { idParamSchema, paginationSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Post filters schema
const postFiltersSchema = paginationSchema.extend({
  courseId: z.string().uuid().optional(),
  type: z.enum(['discussion', 'announcement', 'question', 'resource']).optional(),
  search: z.string().optional(),
});

// Admin post filters schema
const adminPostFiltersSchema = postFiltersSchema.extend({
  userId: z.string().uuid().optional(),
  isAnnouncement: z.enum(['true', 'false']).optional(),
  isPinned: z.enum(['true', 'false']).optional(),
  isHidden: z.enum(['true', 'false']).optional(),
});

// Create post schema
const createPostSchema = z.object({
  title: z.string().max(255).optional(),
  content: z.string().min(1, 'Content is required'),
  type: z.enum(['discussion', 'announcement', 'question', 'resource']).optional(),
  courseId: z.string().uuid().optional(),
  isAnnouncement: z.boolean().optional(),
});

// Update post schema
const updatePostSchema = z.object({
  title: z.string().max(255).optional(),
  content: z.string().min(1).optional(),
  type: z.enum(['discussion', 'announcement', 'question', 'resource']).optional(),
});

// Toggle pin schema
const togglePinSchema = z.object({
  isPinned: z.boolean(),
});

// Toggle hide schema
const toggleHideSchema = z.object({
  isHidden: z.boolean(),
  hiddenReason: z.string().max(255).optional(),
});

// Create comment schema
const createCommentSchema = z.object({
  content: z.string().min(1, 'Content is required'),
  parentId: z.string().uuid().optional(),
});

// Update comment schema
const updateCommentSchema = z.object({
  content: z.string().min(1, 'Content is required'),
});

// Toggle hide comment schema
const toggleHideCommentSchema = z.object({
  isHidden: z.boolean(),
});

// Comment ID param schema
const commentIdParamSchema = z.object({
  id: z.string().uuid(),
  commentId: z.string().uuid(),
});

const commentOnlyIdSchema = z.object({
  commentId: z.string().uuid(),
});

// Public routes (authenticated users)
router.get('/', authenticate, validateQuery(postFiltersSchema), communityController.getPosts);
router.get('/:id', authenticate, validateParams(idParamSchema), communityController.getPostById);
router.post('/', authenticate, validateBody(createPostSchema), communityController.createPost);
router.put('/:id', authenticate, validateParams(idParamSchema), validateBody(updatePostSchema), communityController.updatePost);
router.delete('/:id', authenticate, validateParams(idParamSchema), communityController.deletePost);

// Post likes
router.post('/:id/like', authenticate, validateParams(idParamSchema), communityController.likePost);
router.delete('/:id/like', authenticate, validateParams(idParamSchema), communityController.unlikePost);

// Comments
router.get('/:id/comments', authenticate, validateParams(idParamSchema), communityController.getComments);
router.post('/:id/comments', authenticate, validateParams(idParamSchema), validateBody(createCommentSchema), communityController.createComment);
router.put('/:id/comments/:commentId', authenticate, validateParams(commentIdParamSchema), validateBody(updateCommentSchema), communityController.updateComment);
router.delete('/:id/comments/:commentId', authenticate, validateParams(commentIdParamSchema), communityController.deleteComment);

// Comment likes
router.post('/:id/comments/:commentId/like', authenticate, validateParams(commentIdParamSchema), communityController.likeComment);
router.delete('/:id/comments/:commentId/like', authenticate, validateParams(commentIdParamSchema), communityController.unlikeComment);

// Admin routes
router.get('/admin/all', authenticate, requireAdmin, validateQuery(adminPostFiltersSchema), communityController.adminGetPosts);
router.get('/admin/stats', authenticate, requireAdmin, communityController.getCommunityStats);
router.patch('/:id/pin', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(togglePinSchema), communityController.togglePinPost);
router.patch('/:id/hide', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(toggleHideSchema), communityController.toggleHidePost);
router.patch('/:id/comments/:commentId/hide', authenticate, requireAdmin, validateParams(commentIdParamSchema), validateBody(toggleHideCommentSchema), communityController.toggleHideComment);

export default router;

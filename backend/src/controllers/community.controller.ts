/**
 * Community Controller
 * Handles community posts and comments endpoints
 */

import { Request, Response } from 'express';
import * as communityService from '../services/community.service';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[CommunityController]';

// ============ POSTS ============

/**
 * Get public posts (for all authenticated users)
 */
export async function getPosts(req: Request, res: Response): Promise<void> {
  try {
    const { courseId, type, search, page, limit } = req.query;

    const filters: any = { isHidden: false };
    if (courseId) filters.courseId = courseId as string;
    if (type) filters.type = type as string;
    if (search) filters.search = search as string;

    const result = await communityService.getPosts(filters, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Posts retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting posts`, { error });
    errorResponse(res, 'Failed to get posts', 500);
  }
}

/**
 * Get single post with comments
 */
export async function getPostById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { page, limit } = req.query;

    const result = await communityService.getPostWithComments(id, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 50,
    });

    if (!result) {
      errorResponse(res, 'Post not found', 404);
      return;
    }

    // Hide post if hidden and user is not admin
    if (result.post.isHidden && req.user?.role !== 'admin') {
      errorResponse(res, 'Post not found', 404);
      return;
    }

    successResponse(res, 'Post retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting post`, { error });
    errorResponse(res, 'Failed to get post', 500);
  }
}

/**
 * Create a new post
 */
export async function createPost(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const { title, content, type, courseId, isAnnouncement } = req.body;

    // Only admins can create announcements
    const isAnnouncementPost = isAnnouncement && req.user!.role === 'admin';

    const post = await communityService.createPost({
      userId,
      title,
      content,
      type: type || 'discussion',
      courseId,
      isAnnouncement: isAnnouncementPost,
    });

    successResponse(res, 'Post created successfully', post, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error creating post`, { error });
    errorResponse(res, 'Failed to create post', 500);
  }
}

/**
 * Update a post (author or admin)
 */
export async function updatePost(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };
    const { title, content, type } = req.body;

    const post = await communityService.updatePost(id, { title, content, type }, actor);

    if (!post) {
      errorResponse(res, 'Post not found', 404);
      return;
    }

    successResponse(res, 'Post updated successfully', post);
  } catch (error: any) {
    if (error.message === 'Not authorized to update this post') {
      errorResponse(res, error.message, 403);
      return;
    }
    logger.error(`${LOG_PREFIX} Error updating post`, { error });
    errorResponse(res, 'Failed to update post', 500);
  }
}

/**
 * Delete a post (author or admin)
 */
export async function deletePost(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const deleted = await communityService.deletePost(id, actor);

    if (!deleted) {
      errorResponse(res, 'Post not found', 404);
      return;
    }

    successResponse(res, 'Post deleted successfully');
  } catch (error: any) {
    if (error.message === 'Not authorized to delete this post') {
      errorResponse(res, error.message, 403);
      return;
    }
    logger.error(`${LOG_PREFIX} Error deleting post`, { error });
    errorResponse(res, 'Failed to delete post', 500);
  }
}

/**
 * Like a post
 */
export async function likePost(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const userId = req.user!.userId;

    const post = await communityService.likePost(id, userId);

    if (!post) {
      errorResponse(res, 'Post not found', 404);
      return;
    }

    successResponse(res, 'Post liked successfully', post);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error liking post`, { error });
    errorResponse(res, 'Failed to like post', 500);
  }
}

/**
 * Unlike a post
 */
export async function unlikePost(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const userId = req.user!.userId;

    const post = await communityService.unlikePost(id, userId);

    if (!post) {
      errorResponse(res, 'Post not found', 404);
      return;
    }

    successResponse(res, 'Post unliked successfully', post);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error unliking post`, { error });
    errorResponse(res, 'Failed to unlike post', 500);
  }
}

// ============ ADMIN POST MANAGEMENT ============

/**
 * Get all posts (admin - includes hidden)
 */
export async function adminGetPosts(req: Request, res: Response): Promise<void> {
  try {
    const { userId, courseId, type, isAnnouncement, isPinned, isHidden, search, page, limit } = req.query;

    const filters: any = {};
    if (userId) filters.userId = userId as string;
    if (courseId) filters.courseId = courseId as string;
    if (type) filters.type = type as string;
    if (isAnnouncement !== undefined) filters.isAnnouncement = isAnnouncement === 'true';
    if (isPinned !== undefined) filters.isPinned = isPinned === 'true';
    if (isHidden !== undefined) filters.isHidden = isHidden === 'true';
    if (search) filters.search = search as string;

    const result = await communityService.getPosts(filters, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Posts retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting posts (admin)`, { error });
    errorResponse(res, 'Failed to get posts', 500);
  }
}

/**
 * Pin/unpin a post (admin only)
 */
export async function togglePinPost(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { isPinned } = req.body;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const post = await communityService.togglePinPost(id, isPinned, actor);

    if (!post) {
      errorResponse(res, 'Post not found', 404);
      return;
    }

    successResponse(res, `Post ${isPinned ? 'pinned' : 'unpinned'} successfully`, post);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error toggling pin`, { error });
    errorResponse(res, 'Failed to toggle pin', 500);
  }
}

/**
 * Hide/show a post (admin moderation)
 */
export async function toggleHidePost(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { isHidden, hiddenReason } = req.body;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const post = await communityService.toggleHidePost(id, isHidden, hiddenReason, actor);

    if (!post) {
      errorResponse(res, 'Post not found', 404);
      return;
    }

    successResponse(res, `Post ${isHidden ? 'hidden' : 'shown'} successfully`, post);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error toggling hide`, { error });
    errorResponse(res, 'Failed to toggle hide', 500);
  }
}

/**
 * Get community statistics (admin)
 */
export async function getCommunityStats(req: Request, res: Response): Promise<void> {
  try {
    const stats = await communityService.getCommunityStats();
    successResponse(res, 'Community stats retrieved successfully', stats);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting stats`, { error });
    errorResponse(res, 'Failed to get stats', 500);
  }
}

// ============ COMMENTS ============

/**
 * Get comments for a post
 */
export async function getComments(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { page, limit } = req.query;

    const result = await communityService.getCommentsByPost(id, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 50,
    });

    successResponse(res, 'Comments retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting comments`, { error });
    errorResponse(res, 'Failed to get comments', 500);
  }
}

/**
 * Create a comment
 */
export async function createComment(req: Request, res: Response): Promise<void> {
  try {
    const postId = getRequiredParam(req, res, 'id');
    if (!postId) return;
    const userId = req.user!.userId;
    const { content, parentId } = req.body;

    // Check if post exists
    const post = await communityService.getPostById(postId);
    if (!post) {
      errorResponse(res, 'Post not found', 404);
      return;
    }

    // Check if post is hidden
    if (post.isHidden && req.user!.role !== 'admin') {
      errorResponse(res, 'Post not found', 404);
      return;
    }

    // If replying, check parent comment exists
    if (parentId) {
      const parentComment = await communityService.getCommentById(parentId);
      if (!parentComment || parentComment.postId !== postId) {
        errorResponse(res, 'Parent comment not found', 404);
        return;
      }
    }

    const comment = await communityService.createComment({
      postId,
      userId,
      content,
      parentId,
    });

    successResponse(res, 'Comment created successfully', comment, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error creating comment`, { error });
    errorResponse(res, 'Failed to create comment', 500);
  }
}

/**
 * Update a comment (author only)
 */
export async function updateComment(req: Request, res: Response): Promise<void> {
  try {
    const commentId = getRequiredParam(req, res, 'commentId');
    if (!commentId) return;
    const { content } = req.body;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const comment = await communityService.updateComment(commentId, content, actor);

    if (!comment) {
      errorResponse(res, 'Comment not found', 404);
      return;
    }

    successResponse(res, 'Comment updated successfully', comment);
  } catch (error: any) {
    if (error.message === 'Not authorized to update this comment') {
      errorResponse(res, error.message, 403);
      return;
    }
    logger.error(`${LOG_PREFIX} Error updating comment`, { error });
    errorResponse(res, 'Failed to update comment', 500);
  }
}

/**
 * Delete a comment (author or admin)
 */
export async function deleteComment(req: Request, res: Response): Promise<void> {
  try {
    const commentId = getRequiredParam(req, res, 'commentId');
    if (!commentId) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const deleted = await communityService.deleteComment(commentId, actor);

    if (!deleted) {
      errorResponse(res, 'Comment not found', 404);
      return;
    }

    successResponse(res, 'Comment deleted successfully');
  } catch (error: any) {
    if (error.message === 'Not authorized to delete this comment') {
      errorResponse(res, error.message, 403);
      return;
    }
    logger.error(`${LOG_PREFIX} Error deleting comment`, { error });
    errorResponse(res, 'Failed to delete comment', 500);
  }
}

/**
 * Like a comment
 */
export async function likeComment(req: Request, res: Response): Promise<void> {
  try {
    const commentId = getRequiredParam(req, res, 'commentId');
    if (!commentId) return;
    const userId = req.user!.userId;

    const comment = await communityService.likeComment(commentId, userId);

    if (!comment) {
      errorResponse(res, 'Comment not found', 404);
      return;
    }

    successResponse(res, 'Comment liked successfully', comment);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error liking comment`, { error });
    errorResponse(res, 'Failed to like comment', 500);
  }
}

/**
 * Unlike a comment
 */
export async function unlikeComment(req: Request, res: Response): Promise<void> {
  try {
    const commentId = getRequiredParam(req, res, 'commentId');
    if (!commentId) return;
    const userId = req.user!.userId;

    const comment = await communityService.unlikeComment(commentId, userId);

    if (!comment) {
      errorResponse(res, 'Comment not found', 404);
      return;
    }

    successResponse(res, 'Comment unliked successfully', comment);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error unliking comment`, { error });
    errorResponse(res, 'Failed to unlike comment', 500);
  }
}

/**
 * Hide/show a comment (admin moderation)
 */
export async function toggleHideComment(req: Request, res: Response): Promise<void> {
  try {
    const commentId = getRequiredParam(req, res, 'commentId');
    if (!commentId) return;
    const { isHidden } = req.body;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const comment = await communityService.toggleHideComment(commentId, isHidden, actor);

    if (!comment) {
      errorResponse(res, 'Comment not found', 404);
      return;
    }

    successResponse(res, `Comment ${isHidden ? 'hidden' : 'shown'} successfully`, comment);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error toggling hide comment`, { error });
    errorResponse(res, 'Failed to toggle hide comment', 500);
  }
}

/**
 * Community Socket Utilities
 * Real-time broadcast utilities for community posts and comments
 */

import { io } from '../config/socket';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[CommunitySocket]';

export interface PostAuthor {
  id: string;
  name: string | null;
  avatar?: string | null;
}

export interface PostPayload {
  id: string;
  title: string;
  content: string;
  author: PostAuthor;
  courseId: string;
  createdAt: Date | string;
}

export interface CommentPayload {
  id: string;
  content: string;
  author: PostAuthor;
  postId: string;
  parentId: string | null;
  createdAt: Date | string;
}

/**
 * Broadcast new post to course community
 */
export function broadcastNewPost(courseId: string, post: PostPayload): void {
  if (!io) {
    logger.warn(`${LOG_PREFIX}/broadcastNewPost: Socket.IO not initialized`);
    return;
  }

  io.to(`course:${courseId}`).emit('community:post:new', {
    post,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/broadcastNewPost: New post ${post.id} in course ${courseId}`);
}

/**
 * Broadcast post update
 */
export function broadcastPostUpdate(
  courseId: string,
  post: Partial<PostPayload> & { id: string }
): void {
  if (!io) return;

  io.to(`course:${courseId}`).emit('community:post:update', {
    post,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/broadcastPostUpdate: Post ${post.id} updated`);
}

/**
 * Broadcast post deletion
 */
export function broadcastPostDelete(courseId: string, postId: string): void {
  if (!io) return;

  io.to(`course:${courseId}`).emit('community:post:delete', {
    postId,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/broadcastPostDelete: Post ${postId} deleted`);
}

/**
 * Broadcast new comment to post viewers
 */
export function broadcastNewComment(postId: string, comment: CommentPayload): void {
  if (!io) return;

  // Emit to post-specific room
  io.to(`post:${postId}`).emit('community:comment:new', {
    comment,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/broadcastNewComment: New comment on post ${postId}`);
}

/**
 * Broadcast comment update
 */
export function broadcastCommentUpdate(
  postId: string,
  comment: Partial<CommentPayload> & { id: string }
): void {
  if (!io) return;

  io.to(`post:${postId}`).emit('community:comment:update', {
    comment,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/broadcastCommentUpdate: Comment ${comment.id} updated`);
}

/**
 * Broadcast comment deletion
 */
export function broadcastCommentDelete(postId: string, commentId: string): void {
  if (!io) return;

  io.to(`post:${postId}`).emit('community:comment:delete', {
    postId,
    commentId,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/broadcastCommentDelete: Comment ${commentId} deleted`);
}

/**
 * Broadcast post pinned/unpinned
 */
export function broadcastPostPinned(courseId: string, postId: string, isPinned: boolean): void {
  if (!io) return;

  io.to(`course:${courseId}`).emit('community:post:pinned', {
    postId,
    isPinned,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/broadcastPostPinned: Post ${postId} pinned=${isPinned}`);
}

/**
 * Notify post author of new comment
 */
export function notifyPostAuthor(authorId: string, notification: {
  postId: string;
  postTitle: string;
  commenter: PostAuthor;
  commentPreview: string;
}): void {
  if (!io) return;

  io.to(`user:${authorId}`).emit('notification:comment', {
    ...notification,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/notifyPostAuthor: Notified user ${authorId} of new comment`);
}

/**
 * Notify comment author of reply
 */
export function notifyCommentReply(authorId: string, notification: {
  postId: string;
  postTitle: string;
  parentCommentId: string;
  replier: PostAuthor;
  replyPreview: string;
}): void {
  if (!io) return;

  io.to(`user:${authorId}`).emit('notification:reply', {
    ...notification,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/notifyCommentReply: Notified user ${authorId} of reply`);
}

/**
 * Broadcast typing indicator for post comments
 */
export function broadcastTypingIndicator(
  postId: string,
  user: PostAuthor,
  isTyping: boolean
): void {
  if (!io) return;

  io.to(`post:${postId}`).emit('community:typing', {
    postId,
    user,
    isTyping,
  });
}

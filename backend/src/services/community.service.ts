/**
 * Community Service
 * Handles community posts, comments, and engagement
 */

import { eq, and, desc, sql, ilike, or, asc, isNull, count } from 'drizzle-orm';
import { db } from '../config/db';
import { communityPosts, communityComments, type NewCommunityPost, type NewCommunityComment } from '../db/schema/community';
import { users } from '../db/schema/users';
import { courses } from '../db/schema/courses';
import { getOrSet, deleteByPattern, CACHE_KEYS, TTL } from '../utils/cache';
import { createAuditLog } from '../utils/auditLog';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[CommunityService]';

// ============ POSTS ============

interface PostFilters {
  userId?: string;
  courseId?: string;
  type?: 'discussion' | 'announcement' | 'question' | 'resource';
  isAnnouncement?: boolean;
  isPinned?: boolean;
  isHidden?: boolean;
  search?: string;
}

interface Pagination {
  page?: number;
  limit?: number;
}

/**
 * Get community posts with filters and pagination
 */
export async function getPosts(
  filters: PostFilters = {},
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  const { page = 1, limit = 20 } = pagination;
  const offset = (page - 1) * limit;

  const conditions: any[] = [];

  if (filters.userId) conditions.push(eq(communityPosts.userId, filters.userId));
  if (filters.courseId) conditions.push(eq(communityPosts.courseId, filters.courseId));
  if (filters.type) conditions.push(eq(communityPosts.type, filters.type));
  if (filters.isAnnouncement !== undefined) conditions.push(eq(communityPosts.isAnnouncement, filters.isAnnouncement));
  if (filters.isPinned !== undefined) conditions.push(eq(communityPosts.isPinned, filters.isPinned));
  if (filters.isHidden !== undefined) conditions.push(eq(communityPosts.isHidden, filters.isHidden));
  if (filters.search) {
    conditions.push(
      or(
        ilike(communityPosts.title, `%${filters.search}%`),
        ilike(communityPosts.content, `%${filters.search}%`)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [items, countResult] = await Promise.all([
    db
      .select({
        id: communityPosts.id,
        userId: communityPosts.userId,
        courseId: communityPosts.courseId,
        title: communityPosts.title,
        content: communityPosts.content,
        type: communityPosts.type,
        isAnnouncement: communityPosts.isAnnouncement,
        isPinned: communityPosts.isPinned,
        likesCount: communityPosts.likesCount,
        commentsCount: communityPosts.commentsCount,
        isHidden: communityPosts.isHidden,
        hiddenReason: communityPosts.hiddenReason,
        createdAt: communityPosts.createdAt,
        updatedAt: communityPosts.updatedAt,
        author: {
          id: users.id,
          name: users.name,
          avatarUrl: users.avatarUrl,
          role: users.role,
        },
      })
      .from(communityPosts)
      .leftJoin(users, eq(communityPosts.userId, users.id))
      .where(whereClause)
      .orderBy(desc(communityPosts.isPinned), desc(communityPosts.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(communityPosts).where(whereClause),
  ]);

  return { items, total: countResult[0]?.count || 0 };
}

/**
 * Get public posts (non-hidden, with optional course filter)
 */
export async function getPublicPosts(
  courseId?: string,
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  return getPosts({ courseId, isHidden: false }, pagination);
}

/**
 * Get post by ID
 */
export async function getPostById(id: string): Promise<any | null> {
  const result = await db
    .select({
      id: communityPosts.id,
      userId: communityPosts.userId,
      courseId: communityPosts.courseId,
      title: communityPosts.title,
      content: communityPosts.content,
      type: communityPosts.type,
      isAnnouncement: communityPosts.isAnnouncement,
      isPinned: communityPosts.isPinned,
      likesCount: communityPosts.likesCount,
      commentsCount: communityPosts.commentsCount,
      isHidden: communityPosts.isHidden,
      hiddenReason: communityPosts.hiddenReason,
      createdAt: communityPosts.createdAt,
      updatedAt: communityPosts.updatedAt,
      author: {
        id: users.id,
        name: users.name,
        avatarUrl: users.avatarUrl,
        role: users.role,
      },
      course: {
        id: courses.id,
        title: courses.title,
        slug: courses.slug,
      },
    })
    .from(communityPosts)
    .leftJoin(users, eq(communityPosts.userId, users.id))
    .leftJoin(courses, eq(communityPosts.courseId, courses.id))
    .where(eq(communityPosts.id, id))
    .limit(1);

  return result[0] || null;
}

/**
 * Get post with comments
 */
export async function getPostWithComments(
  id: string,
  pagination: Pagination = {}
): Promise<{ post: any; comments: any[]; totalComments: number } | null> {
  const post = await getPostById(id);
  if (!post) return null;

  const { page = 1, limit = 50 } = pagination;
  const offset = (page - 1) * limit;

  // Get top-level comments
  const [comments, countResult] = await Promise.all([
    db
      .select({
        id: communityComments.id,
        postId: communityComments.postId,
        userId: communityComments.userId,
        parentId: communityComments.parentId,
        content: communityComments.content,
        likesCount: communityComments.likesCount,
        isHidden: communityComments.isHidden,
        createdAt: communityComments.createdAt,
        updatedAt: communityComments.updatedAt,
        author: {
          id: users.id,
          name: users.name,
          avatarUrl: users.avatarUrl,
          role: users.role,
        },
      })
      .from(communityComments)
      .leftJoin(users, eq(communityComments.userId, users.id))
      .where(and(
        eq(communityComments.postId, id),
        isNull(communityComments.parentId),
        eq(communityComments.isHidden, false)
      ))
      .orderBy(asc(communityComments.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(communityComments).where(
      and(
        eq(communityComments.postId, id),
        isNull(communityComments.parentId),
        eq(communityComments.isHidden, false)
      )
    ),
  ]);

  // Get replies for each comment
  const commentsWithReplies = await Promise.all(
    comments.map(async (comment) => {
      const replies = await db
        .select({
          id: communityComments.id,
          postId: communityComments.postId,
          userId: communityComments.userId,
          parentId: communityComments.parentId,
          content: communityComments.content,
          likesCount: communityComments.likesCount,
          isHidden: communityComments.isHidden,
          createdAt: communityComments.createdAt,
          updatedAt: communityComments.updatedAt,
          author: {
            id: users.id,
            name: users.name,
            avatarUrl: users.avatarUrl,
            role: users.role,
          },
        })
        .from(communityComments)
        .leftJoin(users, eq(communityComments.userId, users.id))
        .where(and(
          eq(communityComments.parentId, comment.id),
          eq(communityComments.isHidden, false)
        ))
        .orderBy(asc(communityComments.createdAt));
      
      return { ...comment, replies };
    })
  );

  return {
    post,
    comments: commentsWithReplies,
    totalComments: countResult[0]?.count || 0,
  };
}

/**
 * Create a new post
 */
export async function createPost(data: NewCommunityPost): Promise<any> {
  logger.info(`${LOG_PREFIX} Creating post`, { userId: data.userId, type: data.type });

  const result = await db.insert(communityPosts).values(data).returning();
  
  await deleteByPattern(`${CACHE_KEYS.COMMUNITY_POSTS}*`);
  
  logger.info(`${LOG_PREFIX} Post created`, { postId: result[0]!.id });
  return result[0];
}

/**
 * Update a post
 */
export async function updatePost(
  id: string,
  data: Partial<NewCommunityPost>,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Updating post`, { postId: id, actor: actor.email });

  const existing = await getPostById(id);
  if (!existing) return null;

  // Only author or admin can update
  if (existing.userId !== actor.userId && actor.role !== 'admin') {
    throw new Error('Not authorized to update this post');
  }

  const result = await db
    .update(communityPosts)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(communityPosts.id, id))
    .returning();

  await deleteByPattern(`${CACHE_KEYS.COMMUNITY_POSTS}*`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'community_post',
    resourceId: id,
    newData: { changes: Object.keys(data) },
  });

  return result[0] || null;
}

/**
 * Pin/unpin a post (admin only)
 */
export async function togglePinPost(
  id: string,
  isPinned: boolean,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} ${isPinned ? 'Pinning' : 'Unpinning'} post`, { postId: id });

  const result = await db
    .update(communityPosts)
    .set({ isPinned, updatedAt: new Date() })
    .where(eq(communityPosts.id, id))
    .returning();

  await deleteByPattern(`${CACHE_KEYS.COMMUNITY_POSTS}*`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'community_post',
    resourceId: id,
  });

  return result[0] || null;
}

/**
 * Hide/show a post (moderation)
 */
export async function toggleHidePost(
  id: string,
  isHidden: boolean,
  hiddenReason?: string,
  actor?: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} ${isHidden ? 'Hiding' : 'Showing'} post`, { postId: id });

  const result = await db
    .update(communityPosts)
    .set({ isHidden, hiddenReason: isHidden ? hiddenReason : null, updatedAt: new Date() })
    .where(eq(communityPosts.id, id))
    .returning();

  await deleteByPattern(`${CACHE_KEYS.COMMUNITY_POSTS}*`);

  if (actor) {
    await createAuditLog({
      userId: actor.userId,
      userEmail: actor.email,
      action: 'update',
      resource: 'community_post',
      resourceId: id,
      newData: { reason: hiddenReason },
    });
  }

  return result[0] || null;
}

/**
 * Like a post
 */
export async function likePost(postId: string, userId: string): Promise<any | null> {
  logger.debug(`${LOG_PREFIX} Liking post`, { postId, userId });

  // Increment likes count
  const result = await db
    .update(communityPosts)
    .set({
      likesCount: sql`${communityPosts.likesCount} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(communityPosts.id, postId))
    .returning();

  await deleteByPattern(`${CACHE_KEYS.COMMUNITY_POSTS}*`);

  return result[0] || null;
}

/**
 * Unlike a post
 */
export async function unlikePost(postId: string, userId: string): Promise<any | null> {
  logger.debug(`${LOG_PREFIX} Unliking post`, { postId, userId });

  const result = await db
    .update(communityPosts)
    .set({
      likesCount: sql`GREATEST(${communityPosts.likesCount} - 1, 0)`,
      updatedAt: new Date(),
    })
    .where(eq(communityPosts.id, postId))
    .returning();

  await deleteByPattern(`${CACHE_KEYS.COMMUNITY_POSTS}*`);

  return result[0] || null;
}

/**
 * Delete a post
 */
export async function deletePost(
  id: string,
  actor: { userId: string; email: string; role: string }
): Promise<boolean> {
  logger.info(`${LOG_PREFIX} Deleting post`, { postId: id, actor: actor.email });

  const existing = await getPostById(id);
  if (!existing) return false;

  // Only author or admin can delete
  if (existing.userId !== actor.userId && actor.role !== 'admin') {
    throw new Error('Not authorized to delete this post');
  }

  await db.delete(communityPosts).where(eq(communityPosts.id, id));
  
  await deleteByPattern(`${CACHE_KEYS.COMMUNITY_POSTS}*`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'delete',
    resource: 'community_post',
    resourceId: id,
    newData: { title: existing.title },
  });

  return true;
}

// ============ COMMENTS ============

/**
 * Get comments for a post
 */
export async function getCommentsByPost(
  postId: string,
  pagination: Pagination = {}
): Promise<{ items: any[]; total: number }> {
  const { page = 1, limit = 50 } = pagination;
  const offset = (page - 1) * limit;

  const [items, countResult] = await Promise.all([
    db
      .select({
        id: communityComments.id,
        postId: communityComments.postId,
        userId: communityComments.userId,
        parentId: communityComments.parentId,
        content: communityComments.content,
        likesCount: communityComments.likesCount,
        isHidden: communityComments.isHidden,
        createdAt: communityComments.createdAt,
        updatedAt: communityComments.updatedAt,
        author: {
          id: users.id,
          name: users.name,
          avatarUrl: users.avatarUrl,
          role: users.role,
        },
      })
      .from(communityComments)
      .leftJoin(users, eq(communityComments.userId, users.id))
      .where(eq(communityComments.postId, postId))
      .orderBy(asc(communityComments.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(communityComments).where(eq(communityComments.postId, postId)),
  ]);

  return { items, total: countResult[0]?.count || 0 };
}

/**
 * Get comment by ID
 */
export async function getCommentById(id: string): Promise<any | null> {
  const result = await db
    .select({
      id: communityComments.id,
      postId: communityComments.postId,
      userId: communityComments.userId,
      parentId: communityComments.parentId,
      content: communityComments.content,
      likesCount: communityComments.likesCount,
      isHidden: communityComments.isHidden,
      createdAt: communityComments.createdAt,
      updatedAt: communityComments.updatedAt,
      author: {
        id: users.id,
        name: users.name,
        avatarUrl: users.avatarUrl,
        role: users.role,
      },
    })
    .from(communityComments)
    .leftJoin(users, eq(communityComments.userId, users.id))
    .where(eq(communityComments.id, id))
    .limit(1);

  return result[0] || null;
}

/**
 * Create a comment
 */
export async function createComment(data: NewCommunityComment): Promise<any> {
  logger.info(`${LOG_PREFIX} Creating comment`, { postId: data.postId, userId: data.userId });

  const result = await db.insert(communityComments).values(data).returning();

  // Update post comments count
  await db
    .update(communityPosts)
    .set({
      commentsCount: sql`${communityPosts.commentsCount} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(communityPosts.id, data.postId));

  await deleteByPattern(`${CACHE_KEYS.COMMUNITY_POSTS}*`);

  logger.info(`${LOG_PREFIX} Comment created`, { commentId: result[0]!.id });
  return result[0];
}

/**
 * Update a comment
 */
export async function updateComment(
  id: string,
  content: string,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} Updating comment`, { commentId: id });

  const existing = await getCommentById(id);
  if (!existing) return null;

  // Only author can update
  if (existing.userId !== actor.userId) {
    throw new Error('Not authorized to update this comment');
  }

  const result = await db
    .update(communityComments)
    .set({ content, updatedAt: new Date() })
    .where(eq(communityComments.id, id))
    .returning();

  await deleteByPattern(`${CACHE_KEYS.COMMUNITY_POSTS}*`);

  return result[0] || null;
}

/**
 * Hide/show a comment (moderation)
 */
export async function toggleHideComment(
  id: string,
  isHidden: boolean,
  actor: { userId: string; email: string; role: string }
): Promise<any | null> {
  logger.info(`${LOG_PREFIX} ${isHidden ? 'Hiding' : 'Showing'} comment`, { commentId: id });

  const result = await db
    .update(communityComments)
    .set({ isHidden, updatedAt: new Date() })
    .where(eq(communityComments.id, id))
    .returning();

  await deleteByPattern(`${CACHE_KEYS.COMMUNITY_POSTS}*`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'update',
    resource: 'community_comment',
    resourceId: id,
  });

  return result[0] || null;
}

/**
 * Like a comment
 */
export async function likeComment(commentId: string, userId: string): Promise<any | null> {
  logger.debug(`${LOG_PREFIX} Liking comment`, { commentId, userId });

  const result = await db
    .update(communityComments)
    .set({
      likesCount: sql`${communityComments.likesCount} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(communityComments.id, commentId))
    .returning();

  return result[0] || null;
}

/**
 * Unlike a comment
 */
export async function unlikeComment(commentId: string, userId: string): Promise<any | null> {
  logger.debug(`${LOG_PREFIX} Unliking comment`, { commentId, userId });

  const result = await db
    .update(communityComments)
    .set({
      likesCount: sql`GREATEST(${communityComments.likesCount} - 1, 0)`,
      updatedAt: new Date(),
    })
    .where(eq(communityComments.id, commentId))
    .returning();

  return result[0] || null;
}

/**
 * Delete a comment
 */
export async function deleteComment(
  id: string,
  actor: { userId: string; email: string; role: string }
): Promise<boolean> {
  logger.info(`${LOG_PREFIX} Deleting comment`, { commentId: id, actor: actor.email });

  const existing = await getCommentById(id);
  if (!existing) return false;

  // Only author or admin can delete
  if (existing.userId !== actor.userId && actor.role !== 'admin') {
    throw new Error('Not authorized to delete this comment');
  }

  await db.delete(communityComments).where(eq(communityComments.id, id));

  // Update post comments count
  await db
    .update(communityPosts)
    .set({
      commentsCount: sql`GREATEST(${communityPosts.commentsCount} - 1, 0)`,
      updatedAt: new Date(),
    })
    .where(eq(communityPosts.id, existing.postId));

  await deleteByPattern(`${CACHE_KEYS.COMMUNITY_POSTS}*`);

  await createAuditLog({
    userId: actor.userId,
    userEmail: actor.email,
    action: 'delete',
    resource: 'community_comment',
    resourceId: id,
    newData: { postId: existing.postId },
  });

  return true;
}

/**
 * Get community statistics
 */
export async function getCommunityStats(): Promise<{
  totalPosts: number;
  totalComments: number;
  postsToday: number;
  commentsToday: number;
  pinnedPosts: number;
  hiddenPosts: number;
}> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    postsCount,
    commentsCount,
    postsTodayCount,
    commentsTodayCount,
    pinnedCount,
    hiddenCount,
  ] = await Promise.all([
    db.select({ count: count() }).from(communityPosts),
    db.select({ count: count() }).from(communityComments),
    db.select({ count: count() }).from(communityPosts).where(sql`${communityPosts.createdAt} >= ${today}`),
    db.select({ count: count() }).from(communityComments).where(sql`${communityComments.createdAt} >= ${today}`),
    db.select({ count: count() }).from(communityPosts).where(eq(communityPosts.isPinned, true)),
    db.select({ count: count() }).from(communityPosts).where(eq(communityPosts.isHidden, true)),
  ]);

  return {
    totalPosts: postsCount[0]?.count || 0,
    totalComments: commentsCount[0]?.count || 0,
    postsToday: postsTodayCount[0]?.count || 0,
    commentsToday: commentsTodayCount[0]?.count || 0,
    pinnedPosts: pinnedCount[0]?.count || 0,
    hiddenPosts: hiddenCount[0]?.count || 0,
  };
}

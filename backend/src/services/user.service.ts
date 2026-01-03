/**
 * User Service
 * Handles user management operations
 */

import { db } from '../config/db';
import { users, enrollments, payments, certificates, reviews } from '../db/schema';
import type { User, NewUser } from '../db/schema/users';
import { eq, and, or, ilike, desc, asc, sql, count } from 'drizzle-orm';
import { hashPassword } from '../utils/password';
import { logger } from '../utils/logger';
import { logUserEvent } from '../utils/auditLog';
import { invalidateUserCache, getOrSet, deleteFromCache } from '../utils/cache';
import { CACHE_KEYS } from '../config/config';
import { uploadAvatar, destroyAvatar } from '../config/cloudinary';

const LOG_PREFIX = '[UserService]';

export interface UserFilters {
  search?: string;
  role?: 'student' | 'instructor' | 'admin';
  isBlocked?: boolean;
  isActive?: boolean;
  isEmailVerified?: boolean;
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface UserUpdateData {
  name?: string;
  phone?: string;
  avatarUrl?: string;
  role?: 'student' | 'instructor' | 'admin';
  isBlocked?: boolean;
  isActive?: boolean;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
}

/**
 * Get all users with pagination and filters
 */
export async function getUsers(
  filters: UserFilters,
  pagination: PaginationParams
): Promise<{ users: Omit<User, 'passwordHash'>[]; total: number }> {
  try {
    const { page, limit, sortBy = 'createdAt', sortOrder = 'desc' } = pagination;
    const offset = (page - 1) * limit;

    // Build where conditions
    const conditions = [];

    if (filters.search) {
      conditions.push(
        or(
          ilike(users.email, `%${filters.search}%`),
          ilike(users.name, `%${filters.search}%`),
          ilike(users.phone, `%${filters.search}%`)
        )
      );
    }

    if (filters.role) {
      conditions.push(eq(users.role, filters.role));
    }

    if (filters.isBlocked !== undefined) {
      conditions.push(eq(users.isBlocked, filters.isBlocked));
    }

    if (filters.isActive !== undefined) {
      conditions.push(eq(users.isActive, filters.isActive));
    }

    if (filters.isEmailVerified !== undefined) {
      conditions.push(eq(users.isEmailVerified, filters.isEmailVerified));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get total count
    const [countResult] = await db
      .select({ count: count() })
      .from(users)
      .where(whereClause);

    const total = countResult?.count || 0;

    // Get users with pagination
    const orderColumn = sortBy === 'name' ? users.name : 
                       sortBy === 'email' ? users.email : 
                       sortBy === 'role' ? users.role : 
                       users.createdAt;
    
    const orderDirection = sortOrder === 'asc' ? asc : desc;

    const result = await db
      .select({
        id: users.id,
        email: users.email,
        phone: users.phone,
        role: users.role,
        isEmailVerified: users.isEmailVerified,
        isPhoneVerified: users.isPhoneVerified,
        isBlocked: users.isBlocked,
        isActive: users.isActive,
        name: users.name,
        avatarUrl: users.avatarUrl,
        lastLoginAt: users.lastLoginAt,
        lastLoginIp: users.lastLoginIp,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(whereClause)
      .orderBy(orderDirection(orderColumn))
      .limit(limit)
      .offset(offset);

    return { users: result, total };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get users error`, { error, filters });
    throw error;
  }
}

/**
 * Get user by ID
 */
export async function getUserById(userId: string): Promise<Omit<User, 'passwordHash'> | null> {
  try {
    return await getOrSet(
      CACHE_KEYS.USER,
      userId,
      async () => {
        const [user] = await db
          .select({
            id: users.id,
            email: users.email,
            phone: users.phone,
            role: users.role,
            isEmailVerified: users.isEmailVerified,
            isPhoneVerified: users.isPhoneVerified,
            isBlocked: users.isBlocked,
            isActive: users.isActive,
            name: users.name,
            avatarUrl: users.avatarUrl,
            lastLoginAt: users.lastLoginAt,
            lastLoginIp: users.lastLoginIp,
            createdAt: users.createdAt,
            updatedAt: users.updatedAt,
          })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1);

        return user || null;
      },
      3600 // 1 hour cache
    );
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get user by ID error`, { error, userId });
    throw error;
  }
}

/**
 * Get user profile with stats
 */
export async function getUserProfile(userId: string): Promise<{
  user: Omit<User, 'passwordHash'>;
  stats: {
    enrollmentsCount: number;
    certificatesCount: number;
    reviewsCount: number;
  };
} | null> {
  try {
    const user = await getUserById(userId);
    if (!user) return null;

    // Get stats
    const [enrollmentsCount] = await db
      .select({ count: count() })
      .from(enrollments)
      .where(eq(enrollments.userId, userId));

    const [certificatesCount] = await db
      .select({ count: count() })
      .from(certificates)
      .where(eq(certificates.userId, userId));

    const [reviewsCount] = await db
      .select({ count: count() })
      .from(reviews)
      .where(eq(reviews.userId, userId));

    return {
      user,
      stats: {
        enrollmentsCount: enrollmentsCount?.count || 0,
        certificatesCount: certificatesCount?.count || 0,
        reviewsCount: reviewsCount?.count || 0,
      },
    };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get user profile error`, { error, userId });
    throw error;
  }
}

/**
 * Update user
 */
export async function updateUser(
  userId: string,
  data: UserUpdateData,
  actor?: { userId: string; email: string; role: string },
  context?: { ipAddress?: string; userAgent?: string }
): Promise<Omit<User, 'passwordHash'> | null> {
  try {
    // Get existing user for audit
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!existingUser) {
      return null;
    }

    const [updatedUser] = await db
      .update(users)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        email: users.email,
        phone: users.phone,
        role: users.role,
        isEmailVerified: users.isEmailVerified,
        isPhoneVerified: users.isPhoneVerified,
        isBlocked: users.isBlocked,
        isActive: users.isActive,
        name: users.name,
        avatarUrl: users.avatarUrl,
        lastLoginAt: users.lastLoginAt,
        lastLoginIp: users.lastLoginIp,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      });

    // Invalidate cache
    await invalidateUserCache(userId);

    // Log event if admin action
    if (actor && actor.userId !== userId) {
      await logUserEvent('user_updated', userId, actor, {
        ...context,
        previousData: { name: existingUser.name, role: existingUser.role },
        newData: data as Record<string, unknown>,
      });
    }

    logger.info(`${LOG_PREFIX} User updated`, { userId });
    return updatedUser ?? null;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update user error`, { error, userId });
    throw error;
  }
}

/**
 * Update user profile (for self-updates)
 */
export async function updateProfile(
  userId: string,
  data: { name?: string; phone?: string }
): Promise<Omit<User, 'passwordHash'> | null> {
  return updateUser(userId, data);
}

/**
 * Update user avatar
 */
export async function updateAvatar(
  userId: string,
  file: Express.Multer.File
): Promise<{ avatarUrl: string } | null> {
  try {
    // Get existing user
    const [user] = await db
      .select({ avatarUrl: users.avatarUrl })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      return null;
    }

    // Delete old avatar if exists
    if (user.avatarUrl) {
      await destroyAvatar(userId);
    }

    // Upload new avatar
    const result = await uploadAvatar(file.buffer, userId);
    
    if (!result.success || !result.secureUrl) {
      throw new Error('Failed to upload avatar');
    }
    
    const avatarUrl = result.secureUrl;

    // Update user
    await db
      .update(users)
      .set({ avatarUrl, updatedAt: new Date() })
      .where(eq(users.id, userId));

    // Invalidate cache
    await invalidateUserCache(userId);

    logger.info(`${LOG_PREFIX} Avatar updated`, { userId });
    return { avatarUrl };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update avatar error`, { error, userId });
    throw error;
  }
}

/**
 * Block/unblock user
 */
export async function blockUser(
  userId: string,
  isBlocked: boolean,
  actor: { userId: string; email: string; role: string },
  context?: { ipAddress?: string; userAgent?: string }
): Promise<boolean> {
  try {
    const [updatedUser] = await db
      .update(users)
      .set({ isBlocked, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning({ id: users.id });

    if (!updatedUser) {
      return false;
    }

    // Invalidate cache
    await invalidateUserCache(userId);

    // Log event
    const action = isBlocked ? 'user_blocked' : 'user_unblocked';
    await logUserEvent(action, userId, actor, context || {});

    logger.info(`${LOG_PREFIX} User ${isBlocked ? 'blocked' : 'unblocked'}`, { userId, by: actor.userId });
    return true;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Block user error`, { error, userId });
    throw error;
  }
}

/**
 * Delete user (soft delete by deactivating)
 */
export async function deleteUser(
  userId: string,
  actor: { userId: string; email: string; role: string },
  context?: { ipAddress?: string; userAgent?: string }
): Promise<boolean> {
  try {
    const [updatedUser] = await db
      .update(users)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning({ id: users.id });

    if (!updatedUser) {
      return false;
    }

    // Invalidate cache
    await invalidateUserCache(userId);

    // Log event
    await logUserEvent('user_updated', userId, actor, {
      ...context,
      newData: { isActive: false, deletedBy: actor.userId },
    });

    logger.info(`${LOG_PREFIX} User deleted (deactivated)`, { userId, by: actor.userId });
    return true;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete user error`, { error, userId });
    throw error;
  }
}

/**
 * Create user (admin only)
 */
export async function createUser(
  data: {
    email: string;
    password: string;
    name?: string;
    phone?: string;
    role?: 'student' | 'instructor' | 'admin';
  },
  actor: { userId: string; email: string; role: string }
): Promise<Omit<User, 'passwordHash'>> {
  try {
    const passwordHash = await hashPassword(data.password);

    const [newUser] = await db
      .insert(users)
      .values({
        email: data.email.toLowerCase(),
        passwordHash,
        name: data.name,
        phone: data.phone,
        role: data.role || 'student',
        isEmailVerified: true, // Admin-created users are pre-verified
        isActive: true,
        isBlocked: false,
      })
      .returning({
        id: users.id,
        email: users.email,
        phone: users.phone,
        role: users.role,
        isEmailVerified: users.isEmailVerified,
        isPhoneVerified: users.isPhoneVerified,
        isBlocked: users.isBlocked,
        isActive: users.isActive,
        name: users.name,
        avatarUrl: users.avatarUrl,
        lastLoginAt: users.lastLoginAt,
        lastLoginIp: users.lastLoginIp,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      });

    // Log event
    if (!newUser) {
      throw new Error('Failed to create user');
    }
    
    await logUserEvent('user_created', newUser.id, actor, {
      newData: { email: data.email, role: data.role },
    });

    logger.info(`${LOG_PREFIX} User created by admin`, { userId: newUser.id, by: actor.userId });
    return newUser;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Create user error`, { error });
    throw error;
  }
}

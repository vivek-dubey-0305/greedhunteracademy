/**
 * User Controller
 * Handles user management endpoints
 */

import type { Request, Response } from 'express';
import * as userService from '../services/user.service';
import { successResponse, errorResponse, paginatedResponse, createdResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[UserController]';

/**
 * GET /users/profile
 * Get current user profile with stats
 */
export async function getProfile(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      errorResponse(res, 'Authentication required', 401);
      return;
    }

    const result = await userService.getUserProfile(userId);

    if (!result) {
      errorResponse(res, 'User not found', 404);
      return;
    }

    successResponse(res, 'Profile retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get profile error`, { error });
    errorResponse(res, 'Failed to get profile', 500);
  }
}

/**
 * PUT /users/profile
 * Update current user profile
 */
export async function updateProfile(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.userId;
    const { name, phone } = req.body;

    if (!userId) {
      errorResponse(res, 'Authentication required', 401);
      return;
    }

    const user = await userService.updateProfile(userId, { name, phone });

    if (!user) {
      errorResponse(res, 'User not found', 404);
      return;
    }

    successResponse(res, 'Profile updated successfully', user);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update profile error`, { error });
    errorResponse(res, 'Failed to update profile', 500);
  }
}

/**
 * POST /users/avatar
 * Upload user avatar
 */
export async function uploadAvatar(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.userId;
    const file = req.file;

    if (!userId) {
      errorResponse(res, 'Authentication required', 401);
      return;
    }

    if (!file) {
      errorResponse(res, 'No file uploaded', 400);
      return;
    }

    const result = await userService.updateAvatar(userId, file);

    if (!result) {
      errorResponse(res, 'Failed to upload avatar', 500);
      return;
    }

    successResponse(res, 'Avatar uploaded successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Upload avatar error`, { error });
    errorResponse(res, 'Failed to upload avatar', 500);
  }
}

/**
 * GET /users
 * Get all users (admin only)
 */
export async function getUsers(req: Request, res: Response): Promise<void> {
  try {
    const { page = 1, limit = 20, sortBy, sortOrder, search, role, isBlocked, isActive, isEmailVerified } = req.query;

    const filters = {
      search: search as string | undefined,
      role: role as 'student' | 'instructor' | 'admin' | undefined,
      isBlocked: isBlocked !== undefined ? isBlocked === 'true' : undefined,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      isEmailVerified: isEmailVerified !== undefined ? isEmailVerified === 'true' : undefined,
    };

    const pagination = {
      page: Number(page),
      limit: Number(limit),
      sortBy: sortBy as string | undefined,
      sortOrder: sortOrder as 'asc' | 'desc' | undefined,
    };

    const result = await userService.getUsers(filters, pagination);

    const totalPages = Math.ceil(result.total / pagination.limit);

    paginatedResponse(res, 'Users retrieved successfully', result.users, {
      page: pagination.page,
      limit: pagination.limit,
      total: result.total,
      totalPages,
      hasNext: pagination.page < totalPages,
      hasPrev: pagination.page > 1,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get users error`, { error });
    errorResponse(res, 'Failed to get users', 500);
  }
}

/**
 * GET /users/:id
 * Get user by ID (admin only)
 */
export async function getUserById(req: Request, res: Response): Promise<void> {
  try {
    const id = req.params.id;
    
    if (!id) {
      errorResponse(res, 'User ID is required', 400);
      return;
    }

    const user = await userService.getUserById(id);

    if (!user) {
      errorResponse(res, 'User not found', 404);
      return;
    }

    successResponse(res, 'User retrieved successfully', user);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get user by ID error`, { error });
    errorResponse(res, 'Failed to get user', 500);
  }
}

/**
 * POST /users
 * Create user (admin only)
 */
export async function createUser(req: Request, res: Response): Promise<void> {
  try {
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
    };

    const { email, password, name, phone, role } = req.body;

    const user = await userService.createUser(
      { email, password, name, phone, role },
      actor
    );

    createdResponse(res, 'User created successfully', user);
  } catch (error: any) {
    logger.error(`${LOG_PREFIX} Create user error`, { error });
    
    if (error.code === '23505') {
      errorResponse(res, 'User with this email or phone already exists', 409);
      return;
    }
    
    errorResponse(res, 'Failed to create user', 500);
  }
}

/**
 * PUT /users/:id
 * Update user (admin only)
 */
export async function updateUser(req: Request, res: Response): Promise<void> {
  try {
    const id = req.params.id;
    
    if (!id) {
      errorResponse(res, 'User ID is required', 400);
      return;
    }
    
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
    };

    const { name, phone, role, isEmailVerified, isPhoneVerified, isActive } = req.body;

    const user = await userService.updateUser(
      id,
      { name, phone, role, isEmailVerified, isPhoneVerified, isActive },
      actor,
      { ipAddress: req.ip, userAgent: req.headers['user-agent'] }
    );

    if (!user) {
      errorResponse(res, 'User not found', 404);
      return;
    }

    successResponse(res, 'User updated successfully', user);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update user error`, { error });
    errorResponse(res, 'Failed to update user', 500);
  }
}

/**
 * PATCH /users/:id/block
 * Block/unblock user (admin only)
 */
export async function blockUser(req: Request, res: Response): Promise<void> {
  try {
    const id = req.params.id;
    
    if (!id) {
      errorResponse(res, 'User ID is required', 400);
      return;
    }
    
    const { isBlocked } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
    };

    // Prevent self-blocking
    if (id === req.user!.userId) {
      errorResponse(res, 'Cannot block yourself', 400);
      return;
    }

    const success = await userService.blockUser(id, isBlocked, actor, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    if (!success) {
      errorResponse(res, 'User not found', 404);
      return;
    }

    successResponse(res, `User ${isBlocked ? 'blocked' : 'unblocked'} successfully`);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Block user error`, { error });
    errorResponse(res, 'Failed to block user', 500);
  }
}

/**
 * DELETE /users/:id
 * Delete user (admin only) - soft delete
 */
export async function deleteUser(req: Request, res: Response): Promise<void> {
  try {
    const id = req.params.id;
    
    if (!id) {
      errorResponse(res, 'User ID is required', 400);
      return;
    }
    
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
    };

    // Prevent self-deletion
    if (id === req.user!.userId) {
      errorResponse(res, 'Cannot delete yourself', 400);
      return;
    }

    const success = await userService.deleteUser(id, actor, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    if (!success) {
      errorResponse(res, 'User not found', 404);
      return;
    }

    successResponse(res, 'User deleted successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete user error`, { error });
    errorResponse(res, 'Failed to delete user', 500);
  }
}

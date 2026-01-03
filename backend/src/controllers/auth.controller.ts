/**
 * Auth Controller
 * Handles authentication endpoints
 */

import type { Request, Response } from 'express';
import * as authService from '../services/auth.service';
import { successResponse, errorResponse, createdResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';
import { extractTokenFromHeader } from '../utils/jwt';

const LOG_PREFIX = '[AuthController]';

/**
 * POST /auth/signup
 * Register a new user
 */
export async function signup(req: Request, res: Response): Promise<void> {
  try {
    const { email, password, name, phone } = req.body;

    logger.info(`${LOG_PREFIX} Signup attempt`, { email });

    const result = await authService.signup({ email, password, name, phone });

    if (!result.success) {
      errorResponse(res, result.error || 'Registration failed', 400);
      return;
    }

    createdResponse(res, 'Registration successful', {
      user: result.user,
      tokens: result.tokens,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Signup error`, { error });
    errorResponse(res, 'Registration failed', 500);
  }
}

/**
 * POST /auth/login
 * Login user
 */
export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body;
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    logger.info(`${LOG_PREFIX} Login attempt`, { email });

    const result = await authService.login(
      { email, password },
      { ipAddress, userAgent }
    );

    if (!result.success) {
      const statusCode = result.errorCode === 'USER_BLOCKED' ? 403 : 401;
      errorResponse(res, result.error || 'Login failed', statusCode);
      return;
    }

    successResponse(res, 'Login successful', {
      user: result.user,
      tokens: result.tokens,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Login error`, { error });
    errorResponse(res, 'Login failed', 500);
  }
}

/**
 * POST /auth/refresh
 * Refresh access token
 */
export async function refresh(req: Request, res: Response): Promise<void> {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      errorResponse(res, 'Refresh token required', 400);
      return;
    }

    const result = await authService.refreshToken(refreshToken);

    if (!result) {
      errorResponse(res, 'Invalid or expired refresh token', 401);
      return;
    }

    successResponse(res, 'Token refreshed successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Refresh token error`, { error });
    errorResponse(res, 'Token refresh failed', 500);
  }
}

/**
 * POST /auth/logout
 * Logout user
 */
export async function logout(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.userId;
    const accessToken = extractTokenFromHeader(req.headers.authorization);
    const { refreshToken } = req.body;

    if (!userId || !accessToken) {
      errorResponse(res, 'Invalid session', 400);
      return;
    }

    await authService.logout(userId, accessToken, refreshToken, {
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
    });

    successResponse(res, 'Logout successful');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Logout error`, { error });
    errorResponse(res, 'Logout failed', 500);
  }
}

/**
 * POST /auth/send-otp
 * Send OTP for verification or password reset
 */
export async function sendOtp(req: Request, res: Response): Promise<void> {
  try {
    const { email, type } = req.body;

    logger.info(`${LOG_PREFIX} Send OTP request`, { email, type });

    await authService.sendOtp(email, type);

    // Always return success for security (don't reveal if user exists)
    successResponse(res, 'If the email exists, an OTP has been sent');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Send OTP error`, { error });
    errorResponse(res, 'Failed to send OTP', 500);
  }
}

/**
 * POST /auth/forgot-password
 * Send OTP for password reset
 */
export async function forgotPassword(req: Request, res: Response): Promise<void> {
  try {
    const { email } = req.body;

    logger.info(`${LOG_PREFIX} Forgot password request`, { email });

    await authService.sendOtp(email, 'reset_password');

    // Always return success for security (don't reveal if user exists)
    successResponse(res, 'If the email exists, a password reset OTP has been sent');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Forgot password error`, { error });
    errorResponse(res, 'Failed to send password reset OTP', 500);
  }
}

/**
 * POST /auth/verify-otp
 * Verify OTP
 */
export async function verifyOtp(req: Request, res: Response): Promise<void> {
  try {
    const { email, otp, type } = req.body;

    logger.info(`${LOG_PREFIX} Verify OTP request`, { email, type });

    const isValid = await authService.verifyOtp(email, otp, type);

    if (!isValid) {
      errorResponse(res, 'Invalid or expired OTP', 400);
      return;
    }

    successResponse(res, 'OTP verified successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Verify OTP error`, { error });
    errorResponse(res, 'OTP verification failed', 500);
  }
}

/**
 * POST /auth/reset-password
 * Reset password with OTP
 */
export async function resetPassword(req: Request, res: Response): Promise<void> {
  try {
    const { email, otp, newPassword } = req.body;

    logger.info(`${LOG_PREFIX} Reset password request`, { email });

    const success = await authService.resetPassword(email, otp, newPassword);

    if (!success) {
      errorResponse(res, 'Password reset failed. Invalid or expired OTP.', 400);
      return;
    }

    successResponse(res, 'Password reset successful. Please login with your new password.');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Reset password error`, { error });
    errorResponse(res, 'Password reset failed', 500);
  }
}

/**
 * POST /auth/change-password
 * Change password for authenticated user
 */
export async function changePassword(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.userId;
    const { currentPassword, newPassword } = req.body;

    if (!userId) {
      errorResponse(res, 'Authentication required', 401);
      return;
    }

    logger.info(`${LOG_PREFIX} Change password request`, { userId });

    const success = await authService.changePassword(userId, currentPassword, newPassword, {
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
    });

    if (!success) {
      errorResponse(res, 'Current password is incorrect', 400);
      return;
    }

    successResponse(res, 'Password changed successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Change password error`, { error });
    errorResponse(res, 'Password change failed', 500);
  }
}

/**
 * GET /auth/me
 * Get current user profile
 */
export async function me(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      errorResponse(res, 'Authentication required', 401);
      return;
    }

    const user = await authService.getUserById(userId);

    if (!user) {
      errorResponse(res, 'User not found', 404);
      return;
    }

    successResponse(res, 'User profile retrieved', user);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get profile error`, { error });
    errorResponse(res, 'Failed to get profile', 500);
  }
}

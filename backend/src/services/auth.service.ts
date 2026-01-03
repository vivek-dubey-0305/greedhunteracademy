/**
 * Auth Service
 * Handles all authentication logic
 */

import { db } from '../config/db';
import { users, refreshTokens } from '../db/schema';
import type { User, NewUser } from '../db/schema/users';
import { eq, or } from 'drizzle-orm';
import { hashPassword, verifyPassword } from '../utils/password';
import { generateTokenPair, hashToken, verifyRefreshToken, blacklistToken, generateAccessToken } from '../utils/jwt';
import { generateOTP } from '../utils/crypto';
import { getRedisClient } from '../config/redis';
import { logger } from '../utils/logger';
import { logAuthEvent } from '../utils/auditLog';
import { sendOtpEmail, sendWelcomeEmail, sendPasswordResetEmail, sendPasswordChangedEmail } from '../services/email.service';

const LOG_PREFIX = '[AuthService]';

// OTP Redis keys
const OTP_PREFIX = 'otp:';
const OTP_EXPIRY = 10 * 60; // 10 minutes

export interface SignupData {
  email: string;
  password: string;
  name?: string;
  phone?: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface AuthResult {
  success: boolean;
  user?: Omit<User, 'passwordHash'>;
  tokens?: {
    accessToken: string;
    refreshToken: string;
  };
  error?: string;
  errorCode?: string;
}

/**
 * Register a new user
 */
export async function signup(data: SignupData): Promise<AuthResult> {
  const { email, password, name, phone } = data;

  try {
    // Check if user already exists
    const [existingUser] = await db
      .select()
      .from(users)
      .where(or(eq(users.email, email.toLowerCase()), phone ? eq(users.phone, phone) : undefined))
      .limit(1);

    if (existingUser) {
      const field = existingUser.email === email.toLowerCase() ? 'email' : 'phone';
      logger.warn(`${LOG_PREFIX} Signup failed - ${field} already exists`, { email });
      return {
        success: false,
        error: `User with this ${field} already exists`,
        errorCode: 'USER_EXISTS',
      };
    }

    // Hash password
    const passwordHash = await hashPassword(password);

    // Create user
    const [newUser] = await db
      .insert(users)
      .values({
        email: email.toLowerCase(),
        passwordHash,
        name,
        phone,
        role: 'student',
        isEmailVerified: false,
        isPhoneVerified: false,
        isBlocked: false,
        isActive: true,
      })
      .returning();

    if (!newUser) {
      throw new Error('Failed to create user');
    }

    // Generate tokens
    const tokens = generateTokenPair({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role,
    });

    // Store refresh token
    await storeRefreshToken(newUser.id, tokens.refreshToken);

    // Send welcome email (async, don't wait)
    sendWelcomeEmail(newUser.email, newUser.name || 'User').catch((err: Error) => {
      logger.error(`${LOG_PREFIX} Failed to send welcome email`, { error: err.message });
    });

    // Log signup event
    await logAuthEvent('login', newUser.id, newUser.email, {});

    logger.info(`${LOG_PREFIX} User registered successfully`, { userId: newUser.id, email: newUser.email });

    // Return user without password hash
    const { passwordHash: _, ...userWithoutPassword } = newUser;
    return {
      success: true,
      user: userWithoutPassword,
      tokens,
    };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Signup error`, { error, email });
    throw error;
  }
}

/**
 * Login user
 */
export async function login(data: LoginData, context?: { ipAddress?: string; userAgent?: string }): Promise<AuthResult> {
  const { email, password } = data;

  try {
    // Find user
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (!user) {
      logger.warn(`${LOG_PREFIX} Login failed - user not found`, { email });
      return {
        success: false,
        error: 'Invalid email or password',
        errorCode: 'INVALID_CREDENTIALS',
      };
    }

    // Check if blocked
    if (user.isBlocked) {
      logger.warn(`${LOG_PREFIX} Login failed - user blocked`, { userId: user.id });
      return {
        success: false,
        error: 'Your account has been blocked. Please contact support.',
        errorCode: 'USER_BLOCKED',
      };
    }

    // Check if active
    if (!user.isActive) {
      logger.warn(`${LOG_PREFIX} Login failed - user inactive`, { userId: user.id });
      return {
        success: false,
        error: 'Your account is inactive. Please contact support.',
        errorCode: 'USER_INACTIVE',
      };
    }

    // Verify password
    const isValidPassword = await verifyPassword(password, user.passwordHash);
    if (!isValidPassword) {
      logger.warn(`${LOG_PREFIX} Login failed - invalid password`, { userId: user.id });
      return {
        success: false,
        error: 'Invalid email or password',
        errorCode: 'INVALID_CREDENTIALS',
      };
    }

    // Generate tokens
    const tokens = generateTokenPair({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    // Store refresh token
    await storeRefreshToken(user.id, tokens.refreshToken, context?.userAgent, context?.ipAddress);

    // Update last login
    await db
      .update(users)
      .set({
        lastLoginAt: new Date(),
        lastLoginIp: context?.ipAddress,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    // Log login event
    await logAuthEvent('login', user.id, user.email, context || {});

    logger.info(`${LOG_PREFIX} User logged in successfully`, { userId: user.id, email: user.email });

    // Return user without password hash
    const { passwordHash: _, ...userWithoutPassword } = user;
    return {
      success: true,
      user: userWithoutPassword,
      tokens,
    };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Login error`, { error, email });
    throw error;
  }
}

/**
 * Refresh access token
 */
export async function refreshToken(token: string): Promise<{ accessToken: string } | null> {
  try {
    // Verify the refresh token
    const decoded = verifyRefreshToken(token);

    // Check if token is in database and not revoked
    const tokenHash = hashToken(token);
    const [storedToken] = await db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, tokenHash))
      .limit(1);

    if (!storedToken || storedToken.isRevoked) {
      logger.warn(`${LOG_PREFIX} Refresh token invalid or revoked`);
      return null;
    }

    // Check expiry
    if (new Date() > storedToken.expiresAt) {
      logger.warn(`${LOG_PREFIX} Refresh token expired`);
      return null;
    }

    // Generate new access token
    const accessToken = generateAccessToken({
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    });

    // Update last used
    await db
      .update(refreshTokens)
      .set({ lastUsedAt: new Date() })
      .where(eq(refreshTokens.id, storedToken.id));

    logger.info(`${LOG_PREFIX} Token refreshed successfully`, { userId: decoded.userId });

    return { accessToken };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Token refresh error`, { error });
    return null;
  }
}

/**
 * Logout user - revoke tokens
 */
export async function logout(
  userId: string,
  accessToken: string,
  refreshTokenValue?: string,
  context?: { ipAddress?: string; userAgent?: string }
): Promise<void> {
  try {
    // Blacklist access token
    await blacklistToken(accessToken, 15 * 60); // 15 minutes (access token expiry)

    // Revoke refresh token if provided
    if (refreshTokenValue) {
      const tokenHash = hashToken(refreshTokenValue);
      await db
        .update(refreshTokens)
        .set({
          isRevoked: true,
          revokedAt: new Date(),
          revokedReason: 'User logout',
        })
        .where(eq(refreshTokens.tokenHash, tokenHash));
    }

    // Get user email for audit
    const [user] = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
    
    if (user) {
      await logAuthEvent('logout', userId, user.email, context || {});
    }

    logger.info(`${LOG_PREFIX} User logged out successfully`, { userId });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Logout error`, { error, userId });
    throw error;
  }
}

/**
 * Send OTP for email verification or password reset
 */
export async function sendOtp(email: string, type: 'verify_email' | 'reset_password'): Promise<boolean> {
  try {
    // Check if user exists
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (!user) {
      // For security, don't reveal if user exists
      logger.warn(`${LOG_PREFIX} OTP request for non-existent user`, { email });
      return true; // Return true anyway for security
    }

    // Generate OTP
    const otp = generateOTP(6);

    // Store OTP in Redis
    const redis = getRedisClient();
    const otpKey = `${OTP_PREFIX}${type}:${email.toLowerCase()}`;
    await redis.setEx(otpKey, OTP_EXPIRY, otp);

    // Send OTP email
    if (type === 'verify_email') {
      await sendOtpEmail(email, otp, 'verification');
    } else {
      await sendPasswordResetEmail(email, otp, user.name || 'User');
    }

    logger.info(`${LOG_PREFIX} OTP sent successfully`, { email, type });
    return true;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Send OTP error`, { error, email, type });
    throw error;
  }
}

/**
 * Verify OTP
 */
export async function verifyOtp(email: string, otp: string, type: 'verify_email' | 'reset_password'): Promise<boolean> {
  try {
    const redis = getRedisClient();
    const otpKey = `${OTP_PREFIX}${type}:${email.toLowerCase()}`;
    const storedOtp = await redis.get(otpKey);

    if (!storedOtp || storedOtp !== otp) {
      logger.warn(`${LOG_PREFIX} Invalid OTP`, { email, type });
      return false;
    }

    // Delete OTP after successful verification
    await redis.del(otpKey);

    // If email verification, update user
    if (type === 'verify_email') {
      await db
        .update(users)
        .set({ isEmailVerified: true, updatedAt: new Date() })
        .where(eq(users.email, email.toLowerCase()));
    }

    logger.info(`${LOG_PREFIX} OTP verified successfully`, { email, type });
    return true;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Verify OTP error`, { error, email, type });
    throw error;
  }
}

/**
 * Reset password with OTP
 */
export async function resetPassword(email: string, otp: string, newPassword: string): Promise<boolean> {
  try {
    // Verify OTP first
    const isValidOtp = await verifyOtp(email, otp, 'reset_password');
    if (!isValidOtp) {
      return false;
    }

    // Hash new password
    const passwordHash = await hashPassword(newPassword);

    // Update password
    const [updatedUser] = await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.email, email.toLowerCase()))
      .returning({ id: users.id, email: users.email, name: users.name });

    if (!updatedUser) {
      logger.warn(`${LOG_PREFIX} Reset password failed - user not found`, { email });
      return false;
    }

    // Revoke all refresh tokens for this user
    await db
      .update(refreshTokens)
      .set({
        isRevoked: true,
        revokedAt: new Date(),
        revokedReason: 'Password reset',
      })
      .where(eq(refreshTokens.userId, updatedUser.id));

    // Send confirmation email
    await sendPasswordChangedEmail(updatedUser.email, updatedUser.name || 'User');

    // Log event
    await logAuthEvent('password_reset', updatedUser.id, updatedUser.email, {});

    logger.info(`${LOG_PREFIX} Password reset successfully`, { userId: updatedUser.id });
    return true;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Reset password error`, { error, email });
    throw error;
  }
}

/**
 * Change password for authenticated user
 */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
  context?: { ipAddress?: string; userAgent?: string }
): Promise<boolean> {
  try {
    // Get user
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      logger.warn(`${LOG_PREFIX} Change password failed - user not found`, { userId });
      return false;
    }

    // Verify current password
    const isValidPassword = await verifyPassword(currentPassword, user.passwordHash);
    if (!isValidPassword) {
      logger.warn(`${LOG_PREFIX} Change password failed - invalid current password`, { userId });
      return false;
    }

    // Hash new password
    const passwordHash = await hashPassword(newPassword);

    // Update password
    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, userId));

    // Send confirmation email
    await sendPasswordChangedEmail(user.email, user.name || 'User');

    // Log event
    await logAuthEvent('password_changed', userId, user.email, context || {});

    logger.info(`${LOG_PREFIX} Password changed successfully`, { userId });
    return true;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Change password error`, { error, userId });
    throw error;
  }
}

/**
 * Store refresh token in database
 */
async function storeRefreshToken(
  userId: string,
  token: string,
  userAgent?: string,
  ipAddress?: string
): Promise<void> {
  const tokenHash = hashToken(token);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

  await db.insert(refreshTokens).values({
    userId,
    tokenHash,
    userAgent,
    ipAddress,
    expiresAt,
    isRevoked: false,
  });
}

/**
 * Get user by ID
 */
export async function getUserById(userId: string): Promise<Omit<User, 'passwordHash'> | null> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) return null;

  const { passwordHash: _, ...userWithoutPassword } = user;
  return userWithoutPassword;
}

/**
 * Get user by email
 */
export async function getUserByEmail(email: string): Promise<User | null> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email.toLowerCase()))
    .limit(1);

  return user || null;
}

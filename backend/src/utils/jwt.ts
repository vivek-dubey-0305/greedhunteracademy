import jwt from 'jsonwebtoken';
import { createHash } from 'crypto';
import { env } from '../config/env';
import { getRedisClient } from '../config/redis';

export interface JWTPayload {
  userId: string;  // UUID user ID
  email: string;
  role: string;
  // Alias for userId for convenience
  id?: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

// Token blacklist prefix for Redis
const BLACKLIST_PREFIX = 'token:blacklist:';

// Generate access token
export const generateAccessToken = (payload: JWTPayload): string => {
  // Add id as alias for userId
  const tokenPayload = { ...payload, id: payload.userId };
  return jwt.sign(tokenPayload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
};

// Generate refresh token
export const generateRefreshToken = (payload: JWTPayload): string => {
  const tokenPayload = { ...payload, id: payload.userId };
  return jwt.sign(tokenPayload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
};

// Generate both tokens
export const generateTokenPair = (payload: JWTPayload): TokenPair => {
  return {
    accessToken: generateAccessToken(payload),
    refreshToken: generateRefreshToken(payload),
  };
};

// Verify access token
export const verifyAccessToken = (token: string): JWTPayload => {
  try {
    return jwt.verify(token, env.JWT_SECRET) as JWTPayload;
  } catch (error) {
    throw new Error('Invalid or expired access token');
  }
};

// Verify refresh token
export const verifyRefreshToken = (token: string): JWTPayload => {
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET) as JWTPayload;
  } catch (error) {
    throw new Error('Invalid or expired refresh token');
  }
};

// Extract token from Authorization header
export const extractTokenFromHeader = (authHeader: string | undefined): string | null => {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  return authHeader.substring(7); // Remove 'Bearer ' prefix
};

// Refresh access token using refresh token
export const refreshAccessToken = (refreshToken: string): string => {
  const payload = verifyRefreshToken(refreshToken);
  return generateAccessToken(payload);
};

/**
 * Hash token for storage (prevents storing raw tokens)
 * @param token - JWT token to hash
 * @returns SHA-256 hash of token
 */
export const hashToken = (token: string): string => {
  return createHash('sha256').update(token).digest('hex');
};

/**
 * Add token to blacklist (for logout)
 * @param token - Token to blacklist
 * @param expiresInSeconds - Time until token expires (should match JWT expiry)
 */
export const blacklistToken = async (token: string, expiresInSeconds: number): Promise<void> => {
  const tokenHash = hashToken(token);
  const redis = getRedisClient();
  await redis.setEx(`${BLACKLIST_PREFIX}${tokenHash}`, expiresInSeconds, '1');
};

/**
 * Check if token is blacklisted
 * @param token - Token to check
 * @returns Whether token is blacklisted
 */
export const isTokenBlacklisted = async (token: string): Promise<boolean> => {
  const tokenHash = hashToken(token);
  const redis = getRedisClient();
  const result = await redis.get(`${BLACKLIST_PREFIX}${tokenHash}`);
  return result === '1';
};

/**
 * Blacklist all tokens for a user (for password change, account compromise)
 * This uses a "user version" approach - increment version to invalidate all old tokens
 * @param userId - User ID to invalidate tokens for
 */
export const invalidateUserTokens = async (userId: string): Promise<void> => {
  const redis = getRedisClient();
  const key = `user:token:version:${userId}`;
  await redis.incr(key);
};

/**
 * Get current token version for user
 * @param userId - User ID
 * @returns Current token version
 */
export const getUserTokenVersion = async (userId: string): Promise<number> => {
  const redis = getRedisClient();
  const version = await redis.get(`user:token:version:${userId}`);
  return version ? parseInt(version, 10) : 0;
};

/**
 * Decode token without verification (for extracting payload from expired tokens)
 * @param token - JWT token
 * @returns Decoded payload or null
 */
export const decodeToken = (token: string): JWTPayload | null => {
  try {
    return jwt.decode(token) as JWTPayload;
  } catch {
    return null;
  }
};

/**
 * Get token expiration time in seconds
 * @param token - JWT token
 * @returns Seconds until expiration, or 0 if expired/invalid
 */
export const getTokenExpiry = (token: string): number => {
  try {
    const decoded = jwt.decode(token) as { exp?: number } | null;
    if (!decoded?.exp) return 0;
    
    const now = Math.floor(Date.now() / 1000);
    const remaining = decoded.exp - now;
    
    return remaining > 0 ? remaining : 0;
  } catch {
    return 0;
  }
};

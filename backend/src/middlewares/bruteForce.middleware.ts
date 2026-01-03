/**
 * Brute Force Protection Middleware
 * Protects authentication endpoints from brute force attacks
 * 
 * Features:
 * - Progressive lockout (increasing wait times)
 * - IP-based and user-based tracking
 * - Redis-backed for distributed systems
 * - Account lockout after failed attempts
 */

import type { Request, Response, NextFunction } from 'express';
import { getRedisClient } from '../config/redis';
import { logger } from '../utils/logger';
import config from '../config/config';

const LOG_PREFIX = '[BruteForce]';

interface BruteForceRecord {
  attempts: number;
  lastAttempt: number;
  lockedUntil: number | null;
}

/**
 * Get brute force key for Redis
 */
function getBruteForceKey(type: 'ip' | 'user', identifier: string): string {
  return `${config.redis.keyPrefix}bf:${type}:${identifier}`;
}

/**
 * Get current brute force record
 */
async function getBruteForceRecord(key: string): Promise<BruteForceRecord | null> {
  try {
    const redis = getRedisClient();
    const data = await redis.get(key);
    if (!data) return null;
    return JSON.parse(data);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting record`, { error, key });
    return null;
  }
}

/**
 * Set brute force record
 */
async function setBruteForceRecord(key: string, record: BruteForceRecord): Promise<void> {
  try {
    const redis = getRedisClient();
    await redis.setEx(
      key,
      config.bruteForce.lifetime,
      JSON.stringify(record)
    );
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error setting record`, { error, key });
  }
}

/**
 * Reset brute force record (on successful login)
 */
export async function resetBruteForceRecord(type: 'ip' | 'user', identifier: string): Promise<void> {
  try {
    const redis = getRedisClient();
    const key = getBruteForceKey(type, identifier);
    await redis.del(key);
    logger.debug(`${LOG_PREFIX} Reset record`, { type, identifier });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error resetting record`, { error, type, identifier });
  }
}

/**
 * Record a failed attempt
 */
export async function recordFailedAttempt(
  type: 'ip' | 'user',
  identifier: string
): Promise<{ locked: boolean; retryAfter: number | null }> {
  const key = getBruteForceKey(type, identifier);
  const now = Date.now();

  try {
    const record = await getBruteForceRecord(key) || {
      attempts: 0,
      lastAttempt: now,
      lockedUntil: null,
    };

    record.attempts++;
    record.lastAttempt = now;

    // Check if we should lock
    if (record.attempts >= config.bruteForce.freeRetries) {
      // Calculate progressive lockout time
      const excessAttempts = record.attempts - config.bruteForce.freeRetries;
      const lockoutDuration = Math.min(
        config.bruteForce.minWait * Math.pow(2, excessAttempts),
        config.bruteForce.maxWait
      );
      
      record.lockedUntil = now + lockoutDuration;
      
      logger.warn(`${LOG_PREFIX} Account locked`, {
        type,
        identifier,
        attempts: record.attempts,
        lockoutDuration: lockoutDuration / 1000,
      });
    }

    await setBruteForceRecord(key, record);

    if (record.lockedUntil && record.lockedUntil > now) {
      return {
        locked: true,
        retryAfter: Math.ceil((record.lockedUntil - now) / 1000),
      };
    }

    return { locked: false, retryAfter: null };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error recording failed attempt`, { error, type, identifier });
    return { locked: false, retryAfter: null };
  }
}

/**
 * Check if locked
 */
export async function isLocked(
  type: 'ip' | 'user',
  identifier: string
): Promise<{ locked: boolean; retryAfter: number | null; attempts: number }> {
  const key = getBruteForceKey(type, identifier);
  const now = Date.now();

  try {
    const record = await getBruteForceRecord(key);
    
    if (!record) {
      return { locked: false, retryAfter: null, attempts: 0 };
    }

    // Check if lock has expired
    if (record.lockedUntil && record.lockedUntil > now) {
      return {
        locked: true,
        retryAfter: Math.ceil((record.lockedUntil - now) / 1000),
        attempts: record.attempts,
      };
    }

    // Lock has expired, but record still exists
    return { locked: false, retryAfter: null, attempts: record.attempts };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error checking lock status`, { error, type, identifier });
    return { locked: false, retryAfter: null, attempts: 0 };
  }
}

/**
 * Brute force protection middleware for login endpoints
 */
export function bruteForceProtection(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const email = req.body?.email?.toLowerCase();

  // Check IP-based lock
  isLocked('ip', ip).then(async (ipStatus) => {
    if (ipStatus.locked) {
      logger.warn(`${LOG_PREFIX} IP blocked`, { ip, retryAfter: ipStatus.retryAfter });
      
      res.status(429).json({
        success: false,
        message: 'Too many failed attempts. Please try again later.',
        retryAfter: ipStatus.retryAfter,
        code: 'RATE_LIMITED',
      });
      return;
    }

    // Check user-based lock if email provided
    if (email) {
      const userStatus = await isLocked('user', email);
      
      if (userStatus.locked) {
        logger.warn(`${LOG_PREFIX} User blocked`, { email, retryAfter: userStatus.retryAfter });
        
        res.status(429).json({
          success: false,
          message: 'Account temporarily locked due to failed attempts. Please try again later.',
          retryAfter: userStatus.retryAfter,
          code: 'ACCOUNT_LOCKED',
        });
        return;
      }
    }

    next();
  }).catch((error) => {
    logger.error(`${LOG_PREFIX} Middleware error`, { error });
    next(); // Allow request on error to prevent lockout
  });
}

/**
 * Record failed login attempt (call after failed login)
 */
export async function recordFailedLogin(ip: string, email?: string): Promise<void> {
  await recordFailedAttempt('ip', ip);
  
  if (email) {
    await recordFailedAttempt('user', email.toLowerCase());
  }
}

/**
 * Reset on successful login (call after successful login)
 */
export async function resetOnSuccessfulLogin(ip: string, email: string): Promise<void> {
  await resetBruteForceRecord('ip', ip);
  await resetBruteForceRecord('user', email.toLowerCase());
}

/**
 * Get remaining attempts before lockout
 */
export async function getRemainingAttempts(
  type: 'ip' | 'user',
  identifier: string
): Promise<number> {
  const status = await isLocked(type, identifier);
  return Math.max(0, config.bruteForce.freeRetries - status.attempts);
}

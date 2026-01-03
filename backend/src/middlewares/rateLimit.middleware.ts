/**
 * Rate Limiting Middleware
 * Comprehensive rate limiting with different tiers for different endpoints
 * 
 * Security features:
 * - Strict limits for authentication (prevents brute force)
 * - Separate limits for sensitive operations
 * - Request ID propagation
 * - Custom error responses
 */

import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { Request, Response, NextFunction } from 'express';
import config from '../config/config';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[RateLimit]';

/**
 * Custom key generator - uses IP + optional user ID with proper IPv6 support
 */
function keyGenerator(req: Request): string {
  const ip = ipKeyGenerator(req);
  const userId = (req as any).user?.userId;
  return userId ? `${ip}:${userId}` : ip;
}

/**
 * Custom handler for rate limit exceeded
 */
function limitHandler(req: Request, res: Response): void {
  const ip = req.ip || 'unknown';
  logger.warn(`${LOG_PREFIX} Rate limit exceeded`, {
    ip,
    path: req.path,
    method: req.method,
    requestId: req.requestId,
  });

  res.status(429).json({
    success: false,
    message: 'Too many requests. Please try again later.',
    code: 'RATE_LIMITED',
    retryAfter: res.getHeader('Retry-After'),
    requestId: req.requestId,
  });
}

// General API rate limiter
export const apiLimiter = rateLimit({
  windowMs: config.rateLimit.api.windowMs,
  max: config.rateLimit.api.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator,
  handler: limitHandler,
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === '/api/health' || req.path === '/api/ready';
  },
});

// Authentication routes limiter (reduced from 200 to 10!)
export const authLimiter = rateLimit({
  windowMs: config.rateLimit.auth.windowMs,
  max: config.rateLimit.auth.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator,
  handler: (req, res) => {
    logger.warn(`${LOG_PREFIX} Auth rate limit exceeded`, {
      ip: req.ip,
      path: req.path,
      requestId: req.requestId,
    });
    res.status(429).json({
      success: false,
      message: 'Too many authentication attempts. Please try again later.',
      code: 'AUTH_RATE_LIMITED',
      retryAfter: res.getHeader('Retry-After'),
    });
  },
});

// Strict auth limiter (for login/signup - 5 attempts per hour)
export const strictAuthLimiter = rateLimit({
  windowMs: config.rateLimit.strictAuth.windowMs,
  max: config.rateLimit.strictAuth.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator,
  handler: (req, res) => {
    logger.warn(`${LOG_PREFIX} Strict auth rate limit exceeded`, {
      ip: req.ip,
      path: req.path,
    });
    res.status(429).json({
      success: false,
      message: 'Too many login attempts. Please try again in an hour.',
      code: 'LOGIN_RATE_LIMITED',
      retryAfter: res.getHeader('Retry-After'),
    });
  },
});

// Password reset limiter (3 attempts per hour)
export const passwordResetLimiter = rateLimit({
  windowMs: config.rateLimit.passwordReset.windowMs,
  max: config.rateLimit.passwordReset.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator,
  handler: (req, res) => {
    logger.warn(`${LOG_PREFIX} Password reset rate limit exceeded`, {
      ip: req.ip,
    });
    res.status(429).json({
      success: false,
      message: 'Too many password reset attempts. Please try again later.',
      code: 'RESET_RATE_LIMITED',
      retryAfter: res.getHeader('Retry-After'),
    });
  },
});

// Payment routes limiter
export const paymentLimiter = rateLimit({
  windowMs: config.rateLimit.payment.windowMs,
  max: config.rateLimit.payment.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator,
  handler: (req, res) => {
    logger.warn(`${LOG_PREFIX} Payment rate limit exceeded`, {
      ip: req.ip,
      userId: (req as any).user?.userId,
    });
    res.status(429).json({
      success: false,
      message: 'Too many payment requests. Please try again later.',
      code: 'PAYMENT_RATE_LIMITED',
      retryAfter: res.getHeader('Retry-After'),
    });
  },
});

// File upload limiter (20 uploads per hour)
export const uploadLimiter = rateLimit({
  windowMs: config.rateLimit.upload.windowMs,
  max: config.rateLimit.upload.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator,
  handler: (req, res) => {
    logger.warn(`${LOG_PREFIX} Upload rate limit exceeded`, {
      ip: req.ip,
      userId: (req as any).user?.userId,
    });
    res.status(429).json({
      success: false,
      message: 'Too many file uploads. Please try again later.',
      code: 'UPLOAD_RATE_LIMITED',
      retryAfter: res.getHeader('Retry-After'),
    });
  },
});

// General rate limit middleware (route-based)
export function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Apply different limits based on route
  if (req.path.startsWith('/api/auth/login') || req.path.startsWith('/api/auth/signup')) {
    strictAuthLimiter(req, res, next);
    return;
  }

  if (req.path.startsWith('/api/auth/forgot-password') || req.path.startsWith('/api/auth/reset-password')) {
    passwordResetLimiter(req, res, next);
    return;
  }

  if (req.path.startsWith('/api/auth')) {
    authLimiter(req, res, next);
    return;
  }

  if (req.path.startsWith('/api/payments')) {
    paymentLimiter(req, res, next);
    return;
  }

  if (req.path.includes('/upload')) {
    uploadLimiter(req, res, next);
    return;
  }

  // Default API limiter
  apiLimiter(req, res, next);
}

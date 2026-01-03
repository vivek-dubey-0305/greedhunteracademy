/**
 * CSRF Protection Middleware
 * Implements double-submit cookie pattern for CSRF protection
 * Uses crypto for secure token generation and timing-safe comparison
 */

import { randomBytes, createHash, timingSafeEqual } from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import config from '../config/config';
import { logger } from '../utils/logger';

// Extend Express Request interface
declare global {
  namespace Express {
    interface Request {
      csrfToken?: () => string;
    }
  }
}

const LOG_PREFIX = '[CSRF]';

// Use config for cookie/header names
const CSRF_COOKIE_NAME = config.csrf.cookieName;
const CSRF_HEADER_NAME = config.csrf.headerName;
const CSRF_TOKEN_EXPIRY = config.csrf.expiry;

/**
 * Generate a secure CSRF token
 */
function generateCSRFToken(): string {
  return randomBytes(config.csrf.tokenLength).toString('hex');
}

/**
 * Hash the CSRF token for storage (defense in depth)
 */
function hashCSRFToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Timing-safe comparison of CSRF tokens
 * Prevents timing attacks by comparing in constant time
 */
function safeCompareTokens(token1: string, token2: string): boolean {
  if (!token1 || !token2) {
    return false;
  }

  // Ensure both strings are the same length for timingSafeEqual
  const buf1 = Buffer.from(token1);
  const buf2 = Buffer.from(token2);

  if (buf1.length !== buf2.length) {
    return false;
  }

  try {
    return timingSafeEqual(buf1, buf2);
  } catch {
    return false;
  }
}

/**
 * CSRF Protection Middleware
 * Sets CSRF token in cookie and provides csrfToken() method
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  // Generate new CSRF token if not exists
  let csrfToken = req.cookies[CSRF_COOKIE_NAME];

  if (!csrfToken) {
    csrfToken = generateCSRFToken();

    // Set CSRF token as httpOnly cookie
    // Note: For double-submit cookie pattern, this should NOT be httpOnly
    // so JavaScript can read it and send in header
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: false, // JavaScript needs to read this
      secure: config.cookie.secure,
      sameSite: config.cookie.sameSite,
      maxAge: CSRF_TOKEN_EXPIRY,
      path: config.cookie.path,
    });
  }

  // Provide csrfToken method to response for forms
  res.locals.csrfToken = () => csrfToken;

  // Add csrfToken to request for validation
  req.csrfToken = () => csrfToken;

  next();
}

/**
 * CSRF Validation Middleware
 * Validates CSRF token from header against cookie using timing-safe comparison
 */
export function validateCSRF(req: Request, res: Response, next: NextFunction): void {
  const cookieToken = req.cookies[CSRF_COOKIE_NAME];
  const headerToken = req.headers[CSRF_HEADER_NAME] as string;

  // Check if both tokens exist
  if (!cookieToken || !headerToken) {
    logger.warn(`${LOG_PREFIX} Token missing`, {
      hasCookie: !!cookieToken,
      hasHeader: !!headerToken,
      path: req.path,
      ip: req.ip,
    });

    res.status(403).json({
      success: false,
      message: 'CSRF token missing',
      code: 'CSRF_MISSING',
    });
    return;
  }

  // Validate tokens match using timing-safe comparison
  if (!safeCompareTokens(cookieToken, headerToken)) {
    logger.warn(`${LOG_PREFIX} Token mismatch`, {
      path: req.path,
      ip: req.ip,
      requestId: req.requestId,
    });

    res.status(403).json({
      success: false,
      message: 'CSRF token invalid',
      code: 'CSRF_INVALID',
    });
    return;
  }

  next();
}

/**
 * Optional CSRF Validation
 * For routes that might not always require CSRF (like API endpoints)
 */
export function optionalValidateCSRF(req: Request, res: Response, next: NextFunction): void {
  const cookieToken = req.cookies[CSRF_COOKIE_NAME];
  const headerToken = req.headers[CSRF_HEADER_NAME] as string;

  // If no tokens provided, skip validation (for backward compatibility)
  if (!cookieToken && !headerToken) {
    next();
    return;
  }

  // If partial tokens provided, validate
  if (cookieToken && headerToken && cookieToken === headerToken) {
    next();
  } else {
    res.status(403).json({
      success: false,
      message: 'CSRF token validation failed',
      code: 'CSRF_VALIDATION_FAILED'
    });
  }
}
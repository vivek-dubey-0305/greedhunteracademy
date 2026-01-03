/**
 * Socket Middleware
 * Authentication, rate limiting, and validation for socket connections
 */

import type { Socket } from 'socket.io';
import { verifyAccessToken, type JWTPayload } from '../utils/jwt';
import { logger } from '../utils/logger';

// Extended error type for socket middleware
type ExtendedError = Error & { data?: Record<string, unknown> };

// Extend Socket type to include user data
declare module 'socket.io' {
  interface Socket {
    user?: JWTPayload;
  }
}

// Simple in-memory rate limiter for sockets
class SocketRateLimiter {
  private requests: Map<string, { count: number; resetAt: number }> = new Map();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests = 30, windowMs = 1000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    
    // Cleanup old entries periodically
    setInterval(() => this.cleanup(), 60000);
  }

  /**
   * Check if request is allowed
   * @returns true if allowed, false if rate limited
   */
  isAllowed(identifier: string): boolean {
    const now = Date.now();
    const entry = this.requests.get(identifier);
    
    if (!entry || entry.resetAt <= now) {
      // New window
      this.requests.set(identifier, {
        count: 1,
        resetAt: now + this.windowMs,
      });
      return true;
    }
    
    if (entry.count >= this.maxRequests) {
      return false;
    }
    
    entry.count++;
    return true;
  }

  /**
   * Cleanup expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.requests) {
      if (entry.resetAt <= now) {
        this.requests.delete(key);
      }
    }
  }
}

// Singleton rate limiter
const rateLimiter = new SocketRateLimiter(30, 1000); // 30 events per second

/**
 * Socket authentication middleware
 * Verifies JWT token and attaches user to socket
 */
export function socketAuth(
  socket: Socket,
  next: (err?: ExtendedError) => void
): void {
  try {
    // Get token from auth object or headers
    const token = 
      socket.handshake.auth.token || 
      socket.handshake.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      // Allow unauthenticated connections for public features
      logger.debug(`[SocketMiddleware] Socket ${socket.id} connected without auth`);
      return next();
    }
    
    // Verify token
    const decoded = verifyAccessToken(token);
    socket.user = decoded;
    
    logger.debug(`[SocketMiddleware] Socket ${socket.id} authenticated as user ${decoded.userId}`);
    next();
  } catch (error) {
    // Don't reject - allow connection but without user context
    logger.debug(`[SocketMiddleware] Socket ${socket.id} auth failed, continuing anonymously`);
    next();
  }
}

/**
 * Socket authentication middleware (strict)
 * Rejects connections without valid token
 */
export function socketAuthStrict(
  socket: Socket,
  next: (err?: ExtendedError) => void
): void {
  try {
    const token = 
      socket.handshake.auth.token || 
      socket.handshake.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      const err = new Error('Authentication required') as ExtendedError;
      err.data = { code: 'AUTH_REQUIRED' };
      return next(err);
    }
    
    const decoded = verifyAccessToken(token);
    socket.user = decoded;
    
    next();
  } catch (error) {
    const err = new Error('Invalid or expired token') as ExtendedError;
    err.data = { code: 'INVALID_TOKEN' };
    next(err);
  }
}

/**
 * Create rate limiter middleware for socket events
 * @param maxRequests - Maximum requests per window
 * @param windowMs - Window size in milliseconds
 */
export function createSocketRateLimiter(
  maxRequests = 30,
  windowMs = 1000
) {
  const limiter = new SocketRateLimiter(maxRequests, windowMs);
  
  return (socket: Socket, next: (err?: ExtendedError) => void): void => {
    const identifier = socket.user?.userId || socket.id;
    
    if (!limiter.isAllowed(identifier)) {
      logger.warn(`[SocketMiddleware] Rate limit exceeded for ${identifier}`);
      const err = new Error('Rate limit exceeded') as ExtendedError;
      err.data = { code: 'RATE_LIMITED' };
      return next(err);
    }
    
    next();
  };
}

/**
 * Rate limit wrapper for socket event handlers
 */
export function withRateLimit<T extends unknown[]>(
  identifier: string,
  handler: (...args: T) => void | Promise<void>
): (...args: T) => void | Promise<void> {
  return (...args: T) => {
    if (!rateLimiter.isAllowed(identifier)) {
      logger.warn(`[SocketMiddleware] Rate limit exceeded for event handler: ${identifier}`);
      return;
    }
    return handler(...args);
  };
}

/**
 * Require authentication for event handler
 */
export function requireAuth(
  socket: Socket,
  handler: () => void | Promise<void>
): void {
  if (!socket.user) {
    socket.emit('error', { 
      code: 'AUTH_REQUIRED', 
      message: 'Authentication required for this action' 
    });
    return;
  }
  
  handler();
}

/**
 * Error handler wrapper for socket events
 */
export function withErrorHandler<T extends unknown[]>(
  socket: Socket,
  handler: (...args: T) => void | Promise<void>
): (...args: T) => Promise<void> {
  return async (...args: T) => {
    try {
      await handler(...args);
    } catch (error) {
      logger.error(`[Socket] Error in event handler:`, error);
      socket.emit('error', {
        code: 'INTERNAL_ERROR',
        message: 'An error occurred processing your request',
      });
    }
  };
}

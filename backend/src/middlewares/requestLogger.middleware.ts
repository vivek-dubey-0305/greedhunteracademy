/**
 * Request Logger Middleware
 * Logs HTTP requests with timing and context
 */

import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { logger } from '../utils/logger';

/**
 * Generate unique request ID for tracing
 */
function generateRequestId(): string {
  return `req_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

/**
 * Get client IP address from request
 * Handles proxies and load balancers
 */
function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string') {
    const firstIp = forwarded.split(',')[0];
    return firstIp?.trim() ?? 'unknown';
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0];
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/**
 * Format response time for logging
 */
function formatDuration(ms: number): string {
  if (ms < 1000) {
    return `${ms}ms`;
  }
  return `${(ms / 1000).toFixed(2)}s`;
}

/**
 * Request Logger Middleware
 * Logs incoming requests and outgoing responses with timing
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  // Generate and attach request ID
  const requestId = generateRequestId();
  req.requestId = requestId;
  req.startTime = Date.now();

  // Add request ID to response headers for client-side correlation
  res.setHeader('X-Request-Id', requestId);

  // Skip logging for health checks and static assets
  const skipPaths = ['/api/health', '/favicon.ico', '/robots.txt'];
  if (skipPaths.some(path => req.path === path)) {
    return next();
  }

  // Log request on completion
  res.on('finish', () => {
    const duration = Date.now() - (req.startTime || Date.now());
    const statusCode = res.statusCode;
    const method = req.method;
    const url = req.originalUrl || req.url;
    const userId = req.user?.userId || 'anonymous';
    const ip = getClientIp(req);

    // Determine log level based on status code
    const logData = {
      requestId,
      method,
      url,
      statusCode,
      duration: formatDuration(duration),
      durationMs: duration,
      ip,
      userId,
      userAgent: req.get('User-Agent'),
      contentLength: res.get('Content-Length'),
    };

    if (statusCode >= 500) {
      logger.error(`${method} ${url} ${statusCode} ${formatDuration(duration)}`, logData);
    } else if (statusCode >= 400) {
      logger.warn(`${method} ${url} ${statusCode} ${formatDuration(duration)}`, logData);
    } else {
      logger.http(`${method} ${url} ${statusCode} ${formatDuration(duration)}`, logData);
    }
  });

  next();
}

/**
 * Request context middleware
 * Attaches useful context to request object
 */
export function requestContext(req: Request, _res: Response, next: NextFunction): void {
  req.requestId = req.requestId || generateRequestId();
  req.startTime = req.startTime || Date.now();
  next();
}

export { getClientIp, generateRequestId };

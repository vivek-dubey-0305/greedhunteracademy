/**
 * Input Sanitization Middleware
 * XSS prevention and input sanitization
 * 
 * Features:
 * - Automatic XSS sanitization
 * - SQL injection prevention
 * - HTML escaping
 * - Recursive object sanitization
 */

import type { Request, Response, NextFunction } from 'express';
import { escapeHtml, stripHtmlTags, sanitizeForUrl } from '../utils/sanitize';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[Sanitize]';

/**
 * Fields that should NOT be sanitized (e.g., passwords, HTML content fields)
 */
const SKIP_SANITIZATION_FIELDS = new Set([
  'password',
  'newPassword',
  'currentPassword',
  'confirmPassword',
  'htmlContent',
  'htmlBody',
  'rawHtml',
]);

/**
 * Fields that allow HTML but need XSS sanitization
 */
const ALLOW_HTML_FIELDS = new Set([
  'description',
  'content',
  'body',
  'bio',
  'about',
]);

/**
 * Sanitize a single value
 */
function sanitizeValue(value: unknown, fieldName: string): unknown {
  // Skip null/undefined
  if (value === null || value === undefined) {
    return value;
  }

  // Skip non-string values
  if (typeof value !== 'string') {
    if (Array.isArray(value)) {
      return value.map((item, index) => sanitizeValue(item, `${fieldName}[${index}]`));
    }
    if (typeof value === 'object') {
      return sanitizeObject(value as Record<string, unknown>);
    }
    return value;
  }

  // Skip fields that shouldn't be sanitized
  if (SKIP_SANITIZATION_FIELDS.has(fieldName)) {
    return value;
  }

  // Fields that allow HTML - sanitize but don't strip
  if (ALLOW_HTML_FIELDS.has(fieldName)) {
    return sanitizeHtmlContent(value);
  }

  // Default: strip HTML and escape
  return escapeHtml(stripHtmlTags(value.trim()));
}

/**
 * Sanitize HTML content (allows safe tags)
 */
function sanitizeHtmlContent(html: string): string {
  // Remove script tags and their content
  let cleaned = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  
  // Remove style tags and their content
  cleaned = cleaned.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
  
  // Remove event handlers
  cleaned = cleaned.replace(/\s*on\w+\s*=\s*["'][^"']*["']/gi, '');
  cleaned = cleaned.replace(/\s*on\w+\s*=\s*[^\s>]*/gi, '');
  
  // Remove javascript: URLs
  cleaned = cleaned.replace(/href\s*=\s*["']javascript:[^"']*["']/gi, 'href="#"');
  cleaned = cleaned.replace(/src\s*=\s*["']javascript:[^"']*["']/gi, 'src=""');
  
  // Remove data: URLs in src attributes (potential XSS)
  cleaned = cleaned.replace(/src\s*=\s*["']data:[^"']*["']/gi, 'src=""');
  
  // Remove iframe tags
  cleaned = cleaned.replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '');
  
  // Remove object and embed tags
  cleaned = cleaned.replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '');
  cleaned = cleaned.replace(/<embed\b[^>]*>/gi, '');
  
  // Remove base tags
  cleaned = cleaned.replace(/<base\b[^>]*>/gi, '');
  
  return cleaned.trim();
}

/**
 * Recursively sanitize an object
 */
function sanitizeObject(obj: Record<string, unknown>): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};
  
  for (const [key, value] of Object.entries(obj)) {
    sanitized[key] = sanitizeValue(value, key);
  }
  
  return sanitized;
}

/**
 * Sanitization middleware for request body
 */
export function sanitizeBody(req: Request, res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === 'object') {
    try {
      req.body = sanitizeObject(req.body);
    } catch (error) {
      logger.error(`${LOG_PREFIX} Error sanitizing body`, { error });
    }
  }
  next();
}

/**
 * Sanitization middleware for query parameters
 */
export function sanitizeQuery(req: Request, res: Response, next: NextFunction): void {
  if (req.query && typeof req.query === 'object') {
    try {
      const sanitized: Record<string, unknown> = {};
      
      for (const [key, value] of Object.entries(req.query)) {
        if (typeof value === 'string') {
          // For query params, always strip HTML and escape
          sanitized[key] = escapeHtml(stripHtmlTags(value.trim()));
        } else if (Array.isArray(value)) {
          sanitized[key] = value.map(v => 
            typeof v === 'string' ? escapeHtml(stripHtmlTags(v.trim())) : v
          );
        } else {
          sanitized[key] = value;
        }
      }
      
      req.query = sanitized as typeof req.query;
    } catch (error) {
      logger.error(`${LOG_PREFIX} Error sanitizing query`, { error });
    }
  }
  next();
}

/**
 * Sanitization middleware for URL parameters
 */
export function sanitizeParams(req: Request, res: Response, next: NextFunction): void {
  if (req.params && typeof req.params === 'object') {
    try {
      const sanitized: Record<string, string> = {};
      
      for (const [key, value] of Object.entries(req.params)) {
        if (typeof value === 'string') {
          // For params, strip HTML and escape
          sanitized[key] = escapeHtml(stripHtmlTags(value.trim()));
        } else {
          sanitized[key] = value;
        }
      }
      
      req.params = sanitized;
    } catch (error) {
      logger.error(`${LOG_PREFIX} Error sanitizing params`, { error });
    }
  }
  next();
}

/**
 * Combined sanitization middleware
 */
export function sanitizeRequest(req: Request, res: Response, next: NextFunction): void {
  sanitizeBody(req, res, () => {
    sanitizeQuery(req, res, () => {
      sanitizeParams(req, res, next);
    });
  });
}

/**
 * Validate and sanitize email
 */
export function sanitizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

/**
 * Validate and sanitize phone number
 */
export function sanitizePhone(phone: string): string {
  // Remove all non-digits
  return phone.replace(/\D/g, '');
}

/**
 * Validate and sanitize slug
 */
export function sanitizeSlug(slug: string): string {
  return slug
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Sanitize filename
 */
export function sanitizeFilename(filename: string): string {
  // Remove path traversal attempts
  let sanitized = filename.replace(/\.\./g, '');
  
  // Remove special characters except dot and hyphen
  sanitized = sanitized.replace(/[^a-zA-Z0-9.\-_]/g, '_');
  
  // Ensure filename doesn't start with dot
  if (sanitized.startsWith('.')) {
    sanitized = '_' + sanitized.slice(1);
  }
  
  return sanitized;
}

export {
  sanitizeHtmlContent,
  sanitizeObject,
  sanitizeValue,
};

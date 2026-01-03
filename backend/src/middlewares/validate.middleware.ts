/**
 * Validation Middleware
 * Uses Zod schemas to validate request data
 */

import type { Request, Response, NextFunction } from 'express';
import type { ZodSchema, ZodError } from 'zod';
import { errorResponse } from '../utils/response';
import { logger } from '../utils/logger';

// Types for validation targets
type ValidationTarget = 'body' | 'query' | 'params';

interface ValidationOptions {
  /** Strip unknown keys from the validated object */
  stripUnknown?: boolean;
  /** Allow partial validation (all fields optional) */
  partial?: boolean;
}

/**
 * Format Zod errors into user-friendly messages
 */
function formatZodErrors(error: ZodError): { field: string; message: string }[] {
  return error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : 'value',
    message: issue.message,
  }));
}

/**
 * Create a validation middleware for request body
 * @param schema - Zod schema to validate against
 * @param options - Validation options
 */
export function validateBody<T extends ZodSchema>(schema: T, options?: ValidationOptions) {
  return function(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = schema.safeParse(req.body);

      if (!result.success) {
        const errors = formatZodErrors(result.error);
        
        logger.warn('Body validation failed', {
          url: req.url,
          method: req.method,
          errors,
        });

        res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors,
          meta: {
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Replace body with validated and transformed data
      req.body = result.data;
      next();
    } catch (error) {
      logger.error('Validation middleware error', { error });
      errorResponse(res, 'Validation error', 400);
    }
  };
}

/**
 * Create a validation middleware for query parameters
 * @param schema - Zod schema to validate against
 */
export function validateQuery<T extends ZodSchema>(schema: T) {
  return function(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = schema.safeParse(req.query);

      if (!result.success) {
        const errors = formatZodErrors(result.error);
        
        logger.warn('Query validation failed', {
          url: req.url,
          errors,
        });

        res.status(400).json({
          success: false,
          message: 'Invalid query parameters',
          errors,
          meta: {
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Replace query with validated data
      req.query = result.data as typeof req.query;
      next();
    } catch (error) {
      logger.error('Query validation middleware error', { error });
      errorResponse(res, 'Validation error', 400);
    }
  };
}

/**
 * Create a validation middleware for URL parameters
 * @param schema - Zod schema to validate against
 */
export function validateParams<T extends ZodSchema>(schema: T) {
  return function(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = schema.safeParse(req.params);

      if (!result.success) {
        const errors = formatZodErrors(result.error);
        
        logger.warn('Params validation failed', {
          url: req.url,
          errors,
        });

        res.status(400).json({
          success: false,
          message: 'Invalid URL parameters',
          errors,
          meta: {
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      // Replace params with validated data
      req.params = result.data as typeof req.params;
      next();
    } catch (error) {
      logger.error('Params validation middleware error', { error });
      errorResponse(res, 'Validation error', 400);
    }
  };
}

/**
 * Legacy validation middleware factory (for backward compatibility)
 * @param schema - Zod schema to validate request body against
 */
export function validateRequest<T extends ZodSchema>(schema: T) {
  return validateBody(schema);
}

/**
 * Combined validation middleware
 * Validates multiple parts of the request in one go
 */
export function validate<
  TBody extends ZodSchema | undefined = undefined,
  TQuery extends ZodSchema | undefined = undefined,
  TParams extends ZodSchema | undefined = undefined
>(schemas: {
  body?: TBody;
  query?: TQuery;
  params?: TParams;
}) {
  return function(req: Request, res: Response, next: NextFunction): void {
    try {
      const allErrors: { target: string; field: string; message: string }[] = [];

      // Validate body
      if (schemas.body) {
        const result = schemas.body.safeParse(req.body);
        if (!result.success) {
          allErrors.push(
            ...formatZodErrors(result.error).map((e) => ({ ...e, target: 'body' }))
          );
        } else {
          req.body = result.data;
        }
      }

      // Validate query
      if (schemas.query) {
        const result = schemas.query.safeParse(req.query);
        if (!result.success) {
          allErrors.push(
            ...formatZodErrors(result.error).map((e) => ({ ...e, target: 'query' }))
          );
        } else {
          req.query = result.data as typeof req.query;
        }
      }

      // Validate params
      if (schemas.params) {
        const result = schemas.params.safeParse(req.params);
        if (!result.success) {
          allErrors.push(
            ...formatZodErrors(result.error).map((e) => ({ ...e, target: 'params' }))
          );
        } else {
          req.params = result.data as typeof req.params;
        }
      }

      if (allErrors.length > 0) {
        logger.warn('Request validation failed', {
          url: req.url,
          method: req.method,
          errors: allErrors,
        });

        res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: allErrors,
          meta: {
            timestamp: new Date().toISOString(),
          },
        });
        return;
      }

      next();
    } catch (error) {
      logger.error('Combined validation middleware error', { error });
      errorResponse(res, 'Validation error', 400);
    }
  };
}

// ==========================================
// Common Validation Helpers
// ==========================================

/**
 * UUID validation regex
 */
export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Common validation rules for direct use
 */
export const validationRules = {
  email: (value: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value);
  },

  password: (value: string): boolean => {
    return value.length >= 8;
  },

  required: (value: unknown): boolean => {
    return value !== null && value !== undefined && value !== '';
  },

  minLength: (value: string, min: number): boolean => {
    return value.length >= min;
  },

  maxLength: (value: string, max: number): boolean => {
    return value.length <= max;
  },

  numeric: (value: unknown): boolean => {
    return !isNaN(Number(value));
  },

  positive: (value: number): boolean => {
    return value > 0;
  },

  uuid: (value: string): boolean => {
    return UUID_REGEX.test(value);
  },

  phone: (value: string): boolean => {
    // Indian phone number format
    return /^[6-9]\d{9}$/.test(value);
  },

  slug: (value: string): boolean => {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
  },
};


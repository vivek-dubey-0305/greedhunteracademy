/**
 * Request Helper Utilities
 * Common helpers for handling request params and validation
 */

import type { Request, Response } from 'express';
import { errorResponse } from './response';

/**
 * Get required param from request with type safety
 * Returns null if missing and sends 400 response
 */
export function getRequiredParam(
  req: Request,
  res: Response,
  paramName: string,
  errorMessage?: string
): string | null {
  const value = req.params[paramName];
  
  if (!value) {
    errorResponse(res, errorMessage || `${paramName} is required`, 400);
    return null;
  }
  
  return value;
}

/**
 * Get required query param from request with type safety
 */
export function getRequiredQuery(
  req: Request,
  res: Response,
  queryName: string,
  errorMessage?: string
): string | null {
  const value = req.query[queryName];
  
  if (!value || typeof value !== 'string') {
    errorResponse(res, errorMessage || `${queryName} is required`, 400);
    return null;
  }
  
  return value;
}

/**
 * Get optional param from request
 */
export function getOptionalParam(req: Request, paramName: string): string | undefined {
  const value = req.params[paramName];
  return value || undefined;
}

/**
 * Get optional query param from request
 */
export function getOptionalQuery(req: Request, queryName: string): string | undefined {
  const value = req.query[queryName];
  return typeof value === 'string' ? value : undefined;
}

/**
 * Parse numeric query param
 */
export function parseNumericQuery(req: Request, queryName: string, defaultValue: number): number {
  const value = req.query[queryName];
  if (!value || typeof value !== 'string') {
    return defaultValue;
  }
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Parse boolean query param
 */
export function parseBooleanQuery(req: Request, queryName: string): boolean | undefined {
  const value = req.query[queryName];
  if (!value || typeof value !== 'string') {
    return undefined;
  }
  return value === 'true' || value === '1';
}

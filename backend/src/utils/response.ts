import { Response } from 'express';

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  meta?: {
    timestamp: string;
    requestId?: string;
  };
}

// Success response
export const successResponse = <T>(
  res: Response,
  message: string,
  data?: T,
  statusCode: number = 200
): Response => {
  const response: ApiResponse<T> = {
    success: true,
    message,
    data,
    meta: {
      timestamp: new Date().toISOString(),
    },
  };

  return res.status(statusCode).json(response);
};

// Error response
export const errorResponse = (
  res: Response,
  message: string,
  statusCode: number = 500,
  error?: string
): Response => {
  const response: ApiResponse = {
    success: false,
    message,
    error,
    meta: {
      timestamp: new Date().toISOString(),
    },
  };

  return res.status(statusCode).json(response);
};

// Created response
export const createdResponse = <T>(
  res: Response,
  message: string,
  data?: T
): Response => {
  return successResponse(res, message, data, 201);
};

// No content response
export const noContentResponse = (res: Response): Response => {
  return res.status(204).send();
};

// Paginated response
export interface PaginatedData<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

/**
 * Send paginated response
 * Supports two signatures:
 * 1. paginatedResponse(res, message, items, page, limit, total, statusCode)
 * 2. paginatedResponse(res, message, items, paginationMeta, statusCode)
 */
export function paginatedResponse<T>(
  res: Response,
  message: string,
  items: T[],
  pageOrMeta: number | PaginationMeta,
  limitOrStatusCode?: number,
  total?: number,
  statusCode: number = 200
): Response {
  let pagination: PaginationMeta;

  if (typeof pageOrMeta === 'object') {
    // New signature: paginatedResponse(res, message, items, paginationMeta, statusCode?)
    pagination = pageOrMeta;
    statusCode = typeof limitOrStatusCode === 'number' ? limitOrStatusCode : 200;
  } else {
    // Old signature: paginatedResponse(res, message, items, page, limit, total, statusCode)
    const page = pageOrMeta;
    const limit = limitOrStatusCode || 20;
    const totalCount = total || 0;
    const totalPages = Math.ceil(totalCount / limit);
    
    pagination = {
      page,
      limit,
      total: totalCount,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }

  const data: PaginatedData<T> = {
    items,
    pagination,
  };
  
  return successResponse(res, message, data, statusCode);
}

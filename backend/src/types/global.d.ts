/**
 * Global Type Definitions
 * Extends Express types and defines global interfaces
 */

import type { JWTPayload } from '../utils/jwt';

declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
      rawBody?: Buffer;
      csrfToken?: () => string;
      csrfValidated?: boolean;
      requestId?: string;
      startTime?: number;
    }

    interface Response {
      // Add response helpers
      success: <T>(message: string, data?: T, statusCode?: number) => Response;
      error: (message: string, statusCode?: number, details?: unknown) => Response;
    }
  }
}

// Error categories for structured error handling
export type ErrorCategory =
  | 'validation'
  | 'authentication'
  | 'authorization'
  | 'not_found'
  | 'rate_limit'
  | 'payment'
  | 'database'
  | 'third_party'
  | 'internal';

// API Response types
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  errorCode?: string;
  category?: ErrorCategory;
  meta?: {
    timestamp: string;
    requestId?: string;
    pagination?: PaginationMeta;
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

// Utility types
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type Nullable<T> = T | null;

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

// Re-export for convenience
export {};

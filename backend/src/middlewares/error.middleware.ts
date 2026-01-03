import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { errorResponse } from '../utils/response';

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

export interface CustomError extends Error {
  statusCode?: number;
  isOperational?: boolean;
  code?: string | number;
  constraint?: string;
  detail?: string;
  table?: string;
  column?: string;
  category?: ErrorCategory;
  errorCode?: string;
}

// PostgreSQL error codes mapping
// Reference: https://www.postgresql.org/docs/current/errcodes-appendix.html
const PG_ERROR_CODES = {
  // Integrity Constraint Violations (Class 23)
  NOT_NULL_VIOLATION: '23502',
  FOREIGN_KEY_VIOLATION: '23503',
  UNIQUE_VIOLATION: '23505',
  CHECK_VIOLATION: '23514',
  EXCLUSION_VIOLATION: '23P01',
  
  // Invalid Text Representation (Class 22)
  INVALID_TEXT_REPRESENTATION: '22P02', // Invalid UUID format
  NUMERIC_VALUE_OUT_OF_RANGE: '22003',
  STRING_DATA_RIGHT_TRUNCATION: '22001',
  
  // Data Exception (Class 22)
  DATA_EXCEPTION: '22000',
  DIVISION_BY_ZERO: '22012',
  
  // Connection Exception (Class 08)
  CONNECTION_EXCEPTION: '08000',
  CONNECTION_FAILURE: '08006',
  
  // Insufficient Resources (Class 53)
  INSUFFICIENT_RESOURCES: '53000',
  DISK_FULL: '53100',
  OUT_OF_MEMORY: '53200',
  TOO_MANY_CONNECTIONS: '53300',
  
  // Operator Intervention (Class 57)
  QUERY_CANCELED: '57014',
  ADMIN_SHUTDOWN: '57P01',
  CRASH_SHUTDOWN: '57P02',
  CANNOT_CONNECT_NOW: '57P03',
  
  // System Error (Class 58)
  IO_ERROR: '58030',
  
  // Drizzle/Query errors
  UNDEFINED_COLUMN: '42703',
  UNDEFINED_TABLE: '42P01',
  SYNTAX_ERROR: '42601',
} as const;

/**
 * Parse PostgreSQL error and return user-friendly message
 */
function parsePostgresError(err: CustomError): { message: string; statusCode: number } | null {
  const code = String(err.code);
  
  // Check if this is a PostgreSQL error
  if (!code || code.length < 5) return null;
  
  switch (code) {
    // Unique constraint violation (duplicate entry)
    case PG_ERROR_CODES.UNIQUE_VIOLATION: {
      const field = err.constraint?.replace(/_key$|_unique$/i, '').split('_').pop() || 'field';
      const detail = err.detail || '';
      
      // Try to extract the value from the detail message
      const valueMatch = detail.match(/Key \(([^)]+)\)=\(([^)]+)\)/);
      if (valueMatch) {
        return {
          message: `The ${valueMatch[1]} '${valueMatch[2]}' is already in use`,
          statusCode: 409,
        };
      }
      
      return {
        message: `Duplicate value for ${field}. This ${field} is already registered`,
        statusCode: 409,
      };
    }
    
    // Foreign key violation
    case PG_ERROR_CODES.FOREIGN_KEY_VIOLATION: {
      const table = err.table || 'resource';
      
      if (err.detail?.includes('is not present in table')) {
        return {
          message: `Referenced ${table} not found`,
          statusCode: 404,
        };
      }
      
      if (err.detail?.includes('is still referenced from table')) {
        return {
          message: `Cannot delete this ${table} because it is still in use`,
          statusCode: 409,
        };
      }
      
      return {
        message: 'Related resource not found or constraint violation',
        statusCode: 400,
      };
    }
    
    // Not null violation
    case PG_ERROR_CODES.NOT_NULL_VIOLATION: {
      const column = err.column || 'field';
      return {
        message: `${column.charAt(0).toUpperCase() + column.slice(1)} is required`,
        statusCode: 400,
      };
    }
    
    // Check constraint violation
    case PG_ERROR_CODES.CHECK_VIOLATION: {
      const constraint = err.constraint || '';
      
      // Common check constraints
      if (constraint.includes('email')) {
        return { message: 'Invalid email format', statusCode: 400 };
      }
      if (constraint.includes('phone')) {
        return { message: 'Invalid phone number format', statusCode: 400 };
      }
      if (constraint.includes('price') || constraint.includes('amount')) {
        return { message: 'Invalid amount. Value must be positive', statusCode: 400 };
      }
      
      return {
        message: 'Data validation failed. Please check your input',
        statusCode: 400,
      };
    }
    
    // Invalid UUID format
    case PG_ERROR_CODES.INVALID_TEXT_REPRESENTATION: {
      if (err.message?.includes('uuid')) {
        return {
          message: 'Invalid ID format',
          statusCode: 400,
        };
      }
      return {
        message: 'Invalid data format',
        statusCode: 400,
      };
    }
    
    // Value out of range
    case PG_ERROR_CODES.NUMERIC_VALUE_OUT_OF_RANGE:
      return {
        message: 'Numeric value is out of allowed range',
        statusCode: 400,
      };
    
    // String too long
    case PG_ERROR_CODES.STRING_DATA_RIGHT_TRUNCATION:
      return {
        message: 'Input text is too long',
        statusCode: 400,
      };
    
    // Connection errors
    case PG_ERROR_CODES.CONNECTION_EXCEPTION:
    case PG_ERROR_CODES.CONNECTION_FAILURE:
    case PG_ERROR_CODES.CANNOT_CONNECT_NOW:
      return {
        message: 'Database connection error. Please try again later',
        statusCode: 503,
      };
    
    // Resource exhaustion
    case PG_ERROR_CODES.TOO_MANY_CONNECTIONS:
    case PG_ERROR_CODES.OUT_OF_MEMORY:
    case PG_ERROR_CODES.INSUFFICIENT_RESOURCES:
      return {
        message: 'Server is currently overloaded. Please try again later',
        statusCode: 503,
      };
    
    // Query canceled (usually timeout)
    case PG_ERROR_CODES.QUERY_CANCELED:
      return {
        message: 'Request timed out. Please try again',
        statusCode: 504,
      };
    
    // Undefined table/column (programming error)
    case PG_ERROR_CODES.UNDEFINED_TABLE:
    case PG_ERROR_CODES.UNDEFINED_COLUMN:
    case PG_ERROR_CODES.SYNTAX_ERROR:
      logger.error('Database schema error - this is a programming error', {
        code,
        message: err.message,
        table: err.table,
        column: err.column,
      });
      return {
        message: 'Internal server error',
        statusCode: 500,
      };
    
    default:
      // Log unknown PostgreSQL errors for investigation
      if (code.startsWith('22') || code.startsWith('23') || code.startsWith('53')) {
        logger.warn('Unhandled PostgreSQL error code', { code, message: err.message });
      }
      return null;
  }
}

/**
 * Check if error is from Drizzle ORM
 */
function isDrizzleError(err: CustomError): boolean {
  return err.name === 'DrizzleError' || 
         err.message?.includes('drizzle') ||
         (typeof err.code === 'string' && err.code.length === 5);
}

/**
 * Parse Zod validation errors
 */
function parseZodError(err: CustomError): { message: string; statusCode: number } | null {
  if (err.name === 'ZodError' || (err as any).issues) {
    const issues = (err as any).issues || [];
    const messages = issues.map((issue: any) => {
      const path = issue.path?.join('.') || 'value';
      return `${path}: ${issue.message}`;
    });
    
    return {
      message: messages.length > 0 ? messages.join(', ') : 'Validation failed',
      statusCode: 400,
    };
  }
  return null;
}

// Global error handler
export const errorHandler = (
  err: CustomError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Prevent sending headers twice
  if (res.headersSent) {
    return next(err);
  }

  let error = { ...err };
  error.message = err.message;
  error.code = err.code;

  // Log error with context
  logger.error('Error occurred:', {
    name: err.name,
    message: err.message,
    code: err.code,
    constraint: (err as any).constraint,
    detail: (err as any).detail,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userId: req.user?.userId,
    userAgent: req.get('User-Agent'),
  });

  // 1. PostgreSQL/Drizzle errors
  if (isDrizzleError(err) || err.code) {
    const pgError = parsePostgresError(err);
    if (pgError) {
      error = createError(pgError.message, pgError.statusCode);
    }
  }

  // 2. Zod validation errors
  const zodError = parseZodError(err);
  if (zodError) {
    error = createError(zodError.message, zodError.statusCode);
  }

  // 3. JWT errors
  if (err.name === 'JsonWebTokenError') {
    error = createError('Invalid token', 401);
  }

  if (err.name === 'TokenExpiredError') {
    error = createError('Token expired. Please login again', 401);
  }

  // 4. Syntax errors (malformed JSON)
  if (err.name === 'SyntaxError' && 'body' in err) {
    error = createError('Invalid JSON in request body', 400);
  }

  // 5. Request body too large
  if (err.name === 'PayloadTooLargeError' || err.message?.includes('too large')) {
    error = createError('Request body too large', 413);
  }

  // 6. Rate limit errors
  if (err.statusCode === 429 || err.message?.includes('rate limit')) {
    error = createError('Too many requests. Please try again later', 429);
  }

  // 7. Multer file upload errors
  if (err.name === 'MulterError') {
    const multerMessages: Record<string, string> = {
      LIMIT_FILE_SIZE: 'File is too large',
      LIMIT_FILE_COUNT: 'Too many files',
      LIMIT_UNEXPECTED_FILE: 'Unexpected file field',
      LIMIT_FIELD_KEY: 'Field name is too long',
      LIMIT_FIELD_VALUE: 'Field value is too long',
      LIMIT_FIELD_COUNT: 'Too many fields',
      LIMIT_PART_COUNT: 'Too many parts',
    };
    
    const code = (err as any).code;
    error = createError(multerMessages[code] || 'File upload error', 400);
  }

  // Default error
  const statusCode = error.statusCode || 500;
  const message = error.message || 'Internal Server Error';

  // Don't expose internal errors in production
  const isProduction = process.env.NODE_ENV === 'production';
  const isOperational = error.isOperational ?? (statusCode < 500);

  // Send error response
  if (!isProduction) {
    // Development: send full error details
    errorResponse(res, message, statusCode, JSON.stringify({
      stack: err.stack,
      code: err.code,
      constraint: (err as any).constraint,
      detail: (err as any).detail,
    }));
  } else if (isOperational) {
    // Production operational error: send user-friendly message
    errorResponse(res, message, statusCode);
  } else {
    // Production programming error: send generic message
    logger.error('UNHANDLED ERROR - This needs immediate attention', {
      originalMessage: err.message,
      stack: err.stack,
    });
    errorResponse(res, 'Something went wrong. Please try again later', 500);
  }
};

// Create custom error
export const createError = (message: string, statusCode: number): CustomError => {
  const error: CustomError = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;

  // Capture stack trace
  Error.captureStackTrace(error, createError);

  return error;
};

// Async error handler wrapper
export const catchAsync = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
};

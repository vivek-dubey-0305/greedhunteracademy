/**
 * CORS Configuration
 * Cross-Origin Resource Sharing settings
 */

import type { CorsOptions } from 'cors';
import { env } from './env';

/**
 * Allowed origins for CORS
 * In production, this should be your frontend domain(s)
 */
const allowedOrigins: string[] = [
  env.FRONTEND_URL,
  'http://localhost:3000',   // Local React dev server
  'http://localhost:5173',   // Local Vite dev server
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

// Add additional origins from env if provided
if (process.env.ADDITIONAL_CORS_ORIGINS) {
  const additional = process.env.ADDITIONAL_CORS_ORIGINS.split(',').map(o => o.trim());
  allowedOrigins.push(...additional);
}

/**
 * Dynamic origin validator
 * Validates origin against allowed list
 */
function originValidator(
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void
): void {
  // Allow requests with no origin (mobile apps, curl, etc.)
  if (!origin) {
    callback(null, true);
    return;
  }

  // Check if origin is in allowed list
  if (allowedOrigins.includes(origin)) {
    callback(null, true);
    return;
  }

  // In development, allow localhost with any port
  if (env.NODE_ENV === 'development') {
    if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      callback(null, true);
      return;
    }
  }

  // Reject other origins
  callback(new Error('Not allowed by CORS'));
}

/**
 * CORS configuration options
 */
export const corsOptions: CorsOptions = {
  // Dynamic origin validation
  origin: originValidator,

  // Allow credentials (cookies, authorization headers)
  credentials: true,

  // Allowed HTTP methods
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],

  // Allowed request headers
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'X-CSRF-Token',
    'X-Request-Id',
    'Accept',
    'Origin',
    'Cache-Control',
    'Pragma',
  ],

  // Headers to expose to the client
  exposedHeaders: [
    'X-Request-Id',
    'X-RateLimit-Limit',
    'X-RateLimit-Remaining',
    'X-RateLimit-Reset',
    'Content-Disposition',
  ],

  // Preflight cache duration (24 hours)
  maxAge: 86400,

  // Don't pass the CORS preflight response to the next handler
  preflightContinue: false,

  // Provide a status code for successful OPTIONS requests
  optionsSuccessStatus: 204,
};

/**
 * Simple CORS config for development/testing
 */
export const simpleCorsOptions: CorsOptions = {
  origin: '*',
  credentials: false,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
};

/**
 * Get appropriate CORS config based on environment
 */
export function getCorsConfig(): CorsOptions {
  if (env.NODE_ENV === 'test') {
    return simpleCorsOptions;
  }
  return corsOptions;
}

export { allowedOrigins };

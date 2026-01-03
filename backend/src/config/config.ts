/**
 * Centralized Configuration Management
 * All configurable values in one place for easy maintenance
 */

import { env } from './env';

/**
 * Application Configuration
 */
export const config = {
  // Server Configuration
  server: {
    port: env.PORT,
    environment: env.NODE_ENV,
    name: env.APP_NAME,
    frontendUrl: env.FRONTEND_URL,
    requestTimeout: 30000, // 30 seconds
    bodyLimit: '10mb',
    uploadLimit: '50mb',
  },

  // Database Configuration
  database: {
    url: env.DATABASE_URL,
    pool: {
      max: 20, // Maximum connections in pool
      min: 2, // Minimum connections in pool
      idleTimeout: 20, // Close idle connections after 20 seconds
      connectionTimeout: 10, // Connection timeout in seconds
      acquireTimeout: 30, // Max time to acquire connection
    },
  },

  // Redis Configuration
  redis: {
    url: env.REDIS_URL,
    keyPrefix: 'gh:', // GreedhunterAcademy prefix
    defaultTTL: 3600, // 1 hour default cache TTL
    socket: {
      connectTimeout: 60000,
      reconnectStrategy: (retries: number) => Math.min(retries * 100, 5000),
    },
  },

  // JWT Configuration
  jwt: {
    secret: env.JWT_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    accessTokenExpiry: env.JWT_EXPIRES_IN,
    refreshTokenExpiry: env.JWT_REFRESH_EXPIRES_IN,
    issuer: env.APP_NAME,
    audience: env.FRONTEND_URL,
  },

  // Rate Limiting Configuration
  rateLimit: {
    // General API
    api: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // 100 requests per window
    },
    // Authentication endpoints
    auth: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 10, // 10 attempts per window (reduced from 200!)
    },
    // Strict auth (login/signup)
    strictAuth: {
      windowMs: 60 * 60 * 1000, // 1 hour
      max: 5, // 5 attempts per hour
    },
    // Password reset
    passwordReset: {
      windowMs: 60 * 60 * 1000, // 1 hour
      max: 3, // 3 attempts per hour
    },
    // Payment endpoints
    payment: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 10, // 10 requests per window
    },
    // File upload
    upload: {
      windowMs: 60 * 60 * 1000, // 1 hour
      max: 20, // 20 uploads per hour
    },
  },

  // Brute Force Protection
  bruteForce: {
    freeRetries: 3, // Allow 3 attempts before locking
    minWait: 5 * 60 * 1000, // 5 minutes initial lockout
    maxWait: 60 * 60 * 1000, // 1 hour max lockout
    lifetime: 24 * 60 * 60, // 24 hours (in seconds) to remember attempts
    blockDuration: 15 * 60 * 1000, // 15 minutes block duration
  },

  // Cookie Configuration
  cookie: {
    secure: true, // Always secure (set to false only for local HTTP dev)
    httpOnly: true,
    sameSite: 'strict' as const,
    domain: env.NODE_ENV === 'production' ? '.greedhunter.com' : undefined,
    path: '/',
    refreshToken: {
      name: 'refreshToken',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    },
    csrf: {
      name: 'csrf-token',
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    },
  },

  // CSRF Configuration
  csrf: {
    headerName: 'x-csrf-token',
    cookieName: 'csrf-token',
    tokenLength: 32, // bytes
    expiry: 24 * 60 * 60 * 1000, // 24 hours
  },

  // OTP Configuration
  otp: {
    length: 6,
    expiryMinutes: 10,
    maxAttempts: 3,
  },

  // File Upload Configuration
  upload: {
    maxFileSize: 5 * 1024 * 1024, // 5MB
    maxImageSize: 5 * 1024 * 1024, // 5MB
    maxVideoSize: 100 * 1024 * 1024, // 100MB
    maxDocumentSize: 10 * 1024 * 1024, // 10MB
    allowedImageTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    allowedDocumentTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    allowedVideoTypes: ['video/mp4', 'video/webm', 'video/quicktime'],
  },

  // Pagination Defaults
  pagination: {
    defaultPage: 1,
    defaultLimit: 20,
    maxLimit: 100,
  },

  // Cache TTLs (in seconds)
  cache: {
    courses: 300, // 5 minutes
    courseDetail: 600, // 10 minutes
    userProfile: 300, // 5 minutes
    categories: 3600, // 1 hour
    announcements: 300, // 5 minutes
    notifications: 60, // 1 minute
    session: 900, // 15 minutes
  },

  // Cleanup/Retention Configuration
  retention: {
    refreshTokenDays: 7,
    readNotificationDays: 30,
    auditLogDays: 90,
    expiredPaymentDays: 7,
    failedLoginAttemptsDays: 30,
  },

  // Email Configuration
  email: {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    from: env.SMTP_FROM,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
    retryAttempts: 3,
    retryDelay: 1000, // 1 second
  },

  // Webhook Configuration
  webhook: {
    razorpay: {
      secret: env.RAZORPAY_WEBHOOK_SECRET,
      maxRetries: 5,
      retryDelay: 5000, // 5 seconds
      timeout: 30000, // 30 seconds
    },
  },

  // Logging Configuration
  logging: {
    level: env.NODE_ENV === 'production' ? 'info' : 'debug',
    maxFiles: 14, // Keep 14 days of logs
    maxSize: '20m', // 20MB max file size
  },

  // Security Configuration
  security: {
    bcryptRounds: 12,
    encryptionKey: env.ENCRYPTION_KEY,
    maxLoginAttempts: 5,
    lockoutDuration: 15 * 60 * 1000, // 15 minutes
    passwordMinLength: 8,
    passwordMaxLength: 100,
  },
} as const;

/**
 * Get cache key with prefix
 */
export function getCacheKey(namespace: string, id: string): string {
  return `${config.redis.keyPrefix}${namespace}:${id}`;
}

/**
 * Cache key namespaces
 */
export const CACHE_KEYS = {
  USER: 'user',
  COURSE: 'course',
  COURSES_LIST: 'courses_list',
  ENROLLMENT: 'enrollment',
  SESSION: 'session',
  RATE_LIMIT: 'rl',
  BRUTE_FORCE: 'bf',
  OTP: 'otp',
  RESET_TOKEN: 'reset',
  BATCHES: 'batches',
  PAYMENTS: 'payments',
  QUIZZES: 'quizzes',
  QUIZ_ATTEMPTS: 'quiz_attempts',
  NOTIFICATIONS: 'notifications',
  NOTIFICATION_TEMPLATES: 'notification_templates',
  TICKETS: 'tickets',
  COMMUNITY_POSTS: 'community_posts',
  ANNOUNCEMENTS: 'announcements',
  REVIEWS: 'reviews',
  CERTIFICATES: 'certificates',
  USER_PROGRESS: 'user_progress',
  DASHBOARD: 'dashboard',
} as const;

export default config;

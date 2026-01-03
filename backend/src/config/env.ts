import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

export const env = {
  // App
  APP_NAME: process.env.APP_NAME || 'GreedhunterAcademy',

  // Database
  DATABASE_URL: process.env.DATABASE_URL || '',

  // JWT
  JWT_SECRET: process.env.JWT_SECRET || 'fallback-secret-key',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'fallback-refresh-secret',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  // Razorpay
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || '',

  // Redis
  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',

  // Server
  PORT: parseInt(process.env.PORT || '5000', 10),
  NODE_ENV: process.env.NODE_ENV || 'development',

  // Admin
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || 'admin@greedhunter.com',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'secure-admin-password',
  ADMIN_USER_ID: process.env.ADMIN_USER_ID || '',

  // Frontend URL for CORS
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:3000',

  // SMTP Configuration for Email
  SMTP_HOST: process.env.SMTP_HOST || 'smtp.gmail.com',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || 'noreply@greedhunter.com',

  // Firebase (for Push Notifications)
  FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID || '',
  FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY || '',
  FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL || '',

  // Encryption key for sensitive data
  ENCRYPTION_KEY: process.env.ENCRYPTION_KEY || 'default-encryption-key-change-me',

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),

  // Cloudinary
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY || '',
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
} as const;

// Required environment variables for all environments
const requiredEnvVars = [
  'DATABASE_URL',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
];

// Additional required vars for production
const productionRequiredVars = [
  'SMTP_USER',
  'SMTP_PASS',
  'ADMIN_USER_ID',
  'ENCRYPTION_KEY',
];

/**
 * Validate environment variables
 * Throws error if required variables are missing
 */
export const validateEnv = (): void => {
  const missing = requiredEnvVars.filter(envVar => !process.env[envVar]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  // Additional production checks
  if (env.NODE_ENV === 'production') {
    const missingProd = productionRequiredVars.filter(envVar => !process.env[envVar]);
    if (missingProd.length > 0) {
      throw new Error(`Missing production environment variables: ${missingProd.join(', ')}`);
    }

    // Security checks for production
    if (env.JWT_SECRET === 'fallback-secret-key') {
      throw new Error('JWT_SECRET must be set in production');
    }

    if (env.JWT_REFRESH_SECRET === 'fallback-refresh-secret') {
      throw new Error('JWT_REFRESH_SECRET must be set in production');
    }

    if (env.ENCRYPTION_KEY === 'default-encryption-key-change-me') {
      throw new Error('ENCRYPTION_KEY must be set in production');
    }
  }
};

/**
 * Check if running in development mode
 */
export const isDevelopment = (): boolean => env.NODE_ENV === 'development';

/**
 * Check if running in production mode
 */
export const isProduction = (): boolean => env.NODE_ENV === 'production';

/**
 * Check if running in test mode
 */
export const isTest = (): boolean => env.NODE_ENV === 'test';

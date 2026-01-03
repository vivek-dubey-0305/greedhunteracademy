/**
 * Configuration Index
 * Central export for all configuration modules
 */

// Environment
export { env, validateEnv, isDevelopment, isProduction, isTest } from './env';

// Centralized Configuration
export { default as config, getCacheKey, CACHE_KEYS } from './config';

// Database
export { db, testConnection, closeConnection, isConnectionHealthy, getPoolStats } from './db';

// Redis
export {
  createRedisClient,
  getRedisClient,
  connectRedis,
  disconnectRedis,
  setCache,
  getCache,
  deleteCache,
  setMultipleCache,
} from './redis';

// Socket.IO
export {
  initializeSocket,
  getIO,
  isSocketInitialized,
  emitToUser,
  emitToCourse,
  io,
} from './socket';

// Razorpay
export {
  razorpay,
  verifyWebhookSignature,
  createOrderOptions,
  validatePaymentAmount,
} from './razorpay';

// CORS
export {
  corsOptions,
  simpleCorsOptions,
  getCorsConfig,
  allowedOrigins,
} from './cors';

// Cloudinary
export {
  uploadToCloudinary,
  uploadAvatar,
  uploadCourseImage,
  uploadCourseThumbnail,
  uploadAnnouncementImage,
  uploadCommunityImage,
  destroyFromCloudinary,
  destroyAvatar,
  destroyCourseImage,
  destroyCourseThumbnail,
  getOptimizedUrl,
  getAvatarUrl,
  getCourseImageUrl,
  isCloudinaryConfigured,
  testCloudinaryConnection,
  CLOUDINARY_FOLDERS,
  DEFAULT_TRANSFORMATIONS,
  cloudinary,
} from './cloudinary';

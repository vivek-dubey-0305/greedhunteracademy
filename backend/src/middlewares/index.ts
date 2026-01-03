/**
 * Middleware Index
 * Central export for all middleware functions
 */

// Authentication & Authorization
export {
  authenticate,
  authMiddleware,
  requireAdmin,
  requireInstructor,
  requireAdminOrInstructor,
  optionalAuth,
  requireOwnershipOrAdmin,
  requireOwnershipOrStaff,
} from './auth.middleware';

export {
  adminOnly,
  instructorOnly,
  staffOnly,
  adminOrResourceOwner,
  staffOrResourceOwner,
  requireCourseAccess,
} from './admin.middleware';

// Security
export { csrfProtection, validateCSRF } from './csrf.middleware';
export {
  securityMiddleware,
  additionalSecurityHeaders,
  noCacheMiddleware,
  corsPreflightHandler,
} from './security.middleware';

// Rate Limiting
export {
  apiLimiter,
  authLimiter,
  strictAuthLimiter,
  passwordResetLimiter,
  paymentLimiter,
  uploadLimiter,
  rateLimitMiddleware,
} from './rateLimit.middleware';

// Brute Force Protection
export {
  bruteForceProtection,
  recordFailedLogin,
  resetOnSuccessfulLogin,
  isLocked,
  getRemainingAttempts,
} from './bruteForce.middleware';

// Input Sanitization
export {
  sanitizeBody,
  sanitizeQuery,
  sanitizeParams,
  sanitizeRequest,
  sanitizeEmail,
  sanitizePhone,
  sanitizeSlug,
  sanitizeFilename,
} from './sanitize.middleware';

// Validation
export {
  validateBody,
  validateQuery,
  validateParams,
  validateRequest,
  validate,
  validationRules,
  UUID_REGEX,
} from './validate.middleware';

// Error Handling
export {
  errorHandler,
  createError,
  catchAsync,
  type CustomError,
} from './error.middleware';

// Logging
export {
  requestLogger,
  requestContext,
  getClientIp,
  generateRequestId,
} from './requestLogger.middleware';

// File Upload
export {
  createUploader,
  imageUploader,
  documentUploader,
  avatarUploader,
  courseImageUploader,
  uploadAvatarMiddleware,
  uploadCourseImageMiddleware,
  uploadToCloudinaryMiddleware,
  validateFile,
  handleMulterError,
  FILE_SIZE_LIMITS,
  ALLOWED_MIME_TYPES,
  CLOUDINARY_FOLDERS,
} from './fileUpload.middleware';

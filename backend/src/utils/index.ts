/**
 * Utilities Index
 * Central export for all utility functions
 */

// Constants
export {
  USER_ROLES,
  COURSE_TYPES,
  PAYMENT_STATUSES,
  TICKET_STATUSES,
  BATCH_LIMITS,
  BATCH_MAX_SEATS,
  JWT_CONSTANTS,
  RATE_LIMITS,
  SOCKET_EVENTS,
  ERROR_MESSAGES,
  SUCCESS_MESSAGES,
  type UserRole,
  type CourseType,
  type PaymentStatus,
  type TicketStatus,
} from './constants';

// JWT & Authentication
export {
  generateAccessToken,
  generateRefreshToken,
  generateTokenPair,
  verifyAccessToken,
  verifyRefreshToken,
  extractTokenFromHeader,
  refreshAccessToken,
  hashToken,
  blacklistToken,
  isTokenBlacklisted,
  invalidateUserTokens,
  getUserTokenVersion,
  decodeToken,
  getTokenExpiry,
  type JWTPayload,
  type TokenPair,
} from './jwt';

// Password
export {
  hashPassword,
  verifyPassword,
  generateRandomPassword,
} from './password';

// Response Helpers
export {
  successResponse,
  errorResponse,
  createdResponse,
  noContentResponse,
  paginatedResponse,
  type ApiResponse,
  type PaginatedData,
  type PaginationMeta,
} from './response';

// Logger
export { logger } from './logger';

// Crypto
export {
  generateOTP,
  generateAPIKey,
  generateSecureId,
  generateToken,
  sha256,
  sha512,
  createHmac,
  verifyHmac,
  encryptText,
  decryptText,
  generateShortCode,
  secureCompare,
} from './crypto';

// Date Utilities
export {
  formatISO,
  formatDate,
  formatHumanDate,
  formatDateTime,
  addDays,
  addMonths,
  addHours,
  addMinutes,
  calculateTimeRemaining,
  isBefore,
  isAfter,
  isToday,
  isWeekend,
  isWorkingHours,
  startOfDay,
  endOfDay,
  startOfMonth,
  endOfMonth,
  diffInDays,
  getRelativeTime,
  parseDate,
  toTimezone,
  getCurrentIST,
} from './date';

// Sanitization
export {
  stripHtmlTags,
  escapeHtml,
  unescapeHtml,
  sanitizeHtml,
  sanitizeForUrl,
  createSlug,
  sanitizeFilename,
  sanitizeObject,
  removeNullish,
  truncate,
  normalizeWhitespace,
  removeControlChars,
  sanitizeForLogging,
} from './sanitize';

// GeoIP
export {
  isPrivateIP,
  isValidIP,
  normalizeIP,
  getGeoLocation,
  getCountryCode,
  isIndianIP,
  extractClientIP,
  type GeoLocation,
} from './geoip';

// Audit Logging
export {
  createAuditLog,
  logAuthEvent,
  logUserEvent,
  logCourseEvent,
  logBatchEvent,
  logPaymentEvent,
  logEnrollmentEvent,
  logResourceEvent,
  type AuditLogInput,
} from './auditLog';

// Caching
export {
  getFromCache,
  setInCache,
  deleteFromCache,
  deleteByPattern,
  getOrSet,
  invalidateUserCache,
  invalidateCourseCache,
  invalidateEnrollmentCache,
  cacheUserProfile,
  getCachedUserProfile,
  cacheCourse,
  getCachedCourse,
  cacheSession,
  getCachedSession,
  incrementCounter,
  existsInCache,
  getTTL,
  CACHE_KEYS,
} from './cache';

// Email Templates
export {
  welcomeEmail,
  emailVerificationOtp,
  passwordResetOtp,
  passwordChangedConfirmation,
  enrollmentConfirmation,
  paymentReceipt,
  refundConfirmation,
  newAnnouncement,
  accountBlocked,
  interpolateVariables,
  type EmailTemplate,
} from './emailTemplates';

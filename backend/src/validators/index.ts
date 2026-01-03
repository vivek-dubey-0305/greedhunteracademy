/**
 * Validators Index
 * Central export for all validation schemas
 */

// Auth validators
export {
  signupSchema,
  loginSchema,
  refreshTokenSchema,
  sendOtpSchema,
  type SignupInput,
  type LoginInput,
  type RefreshTokenInput,
  type SendOtpInput,
} from './auth.schema';

// Payment validators
export {
  createOrderSchema,
  verifyPaymentSchema,
  checkCouponSchema,
} from './payment.schema';

// Common validators
export {
  // Primitives
  uuidSchema,
  emailSchema,
  passwordSchema,
  phoneSchema,
  slugSchema,
  urlSchema,
  optionalUrlSchema,
  // Pagination
  paginationSchema,
  dateRangeSchema,
  paginatedDateRangeSchema,
  type PaginationInput,
  type DateRangeInput,
  // ID params
  idParamSchema,
  courseIdParamSchema,
  batchIdParamSchema,
  userIdParamSchema,
  // Bulk operations
  bulkActionSchema,
  bulkUpdateSchema,
  type BulkActionInput,
  type BulkUpdateInput,
  // Filters
  courseFilterSchema,
  userFilterSchema,
  paymentFilterSchema,
  type CourseFilterInput,
  type UserFilterInput,
  type PaymentFilterInput,
} from './common.schema';

// File validators
export {
  fileSchema,
  imageFileSchema,
  avatarFileSchema,
  documentFileSchema,
  videoFileSchema,
  avatarUploadSchema,
  courseThumbnailSchema,
  resourceUploadSchema,
  validateFile,
  getExtensionFromMimetype,
  MAX_FILE_SIZE,
  ALLOWED_IMAGE_TYPES,
  ALLOWED_DOCUMENT_TYPES,
  ALLOWED_VIDEO_TYPES,
  type FileInput,
} from './file.schema';

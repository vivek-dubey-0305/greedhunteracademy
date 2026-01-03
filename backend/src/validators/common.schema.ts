/**
 * Common Validators
 * Shared Zod schemas for reuse across endpoints
 */

import { z } from 'zod';

// ==========================================
// Primitive Validators
// ==========================================

/**
 * UUID validation schema
 */
export const uuidSchema = z
  .string()
  .uuid({ message: 'Invalid UUID format' });

/**
 * Email validation schema
 */
export const emailSchema = z
  .string()
  .email({ message: 'Invalid email address' })
  .max(255, 'Email must be less than 255 characters')
  .transform((val) => val.toLowerCase().trim());

/**
 * Password validation schema (for signup/change password)
 */
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(100, 'Password must be less than 100 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

/**
 * Phone validation schema (Indian format)
 */
export const phoneSchema = z
  .string()
  .regex(/^[6-9]\d{9}$/, 'Invalid Indian phone number (must be 10 digits starting with 6-9)');

/**
 * Slug validation schema
 */
export const slugSchema = z
  .string()
  .min(2, 'Slug must be at least 2 characters')
  .max(100, 'Slug must be less than 100 characters')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must contain only lowercase letters, numbers, and hyphens');

/**
 * URL validation schema
 */
export const urlSchema = z
  .string()
  .url({ message: 'Invalid URL format' })
  .max(500, 'URL must be less than 500 characters');

/**
 * Optional URL validation schema
 */
export const optionalUrlSchema = urlSchema.optional().or(z.literal(''));

// ==========================================
// Pagination Validators
// ==========================================

/**
 * Pagination query parameters schema
 */
export const paginationSchema = z.object({
  page: z.coerce
    .number()
    .int('Page must be an integer')
    .positive('Page must be positive')
    .default(1),
  limit: z.coerce
    .number()
    .int('Limit must be an integer')
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit cannot exceed 100')
    .default(20),
  sortBy: z.string().max(50).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  search: z.string().max(100).optional(),
});

export type PaginationInput = z.infer<typeof paginationSchema>;

/**
 * Date range query parameters schema
 */
export const dateRangeSchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  timezone: z.string().max(50).optional(),
}).refine(
  (data) => {
    if (data.startDate && data.endDate) {
      return new Date(data.startDate) <= new Date(data.endDate);
    }
    return true;
  },
  { message: 'Start date must be before or equal to end date' }
);

export type DateRangeInput = z.infer<typeof dateRangeSchema>;

/**
 * Combined pagination with date range
 */
export const paginatedDateRangeSchema = paginationSchema.merge(dateRangeSchema);

// ==========================================
// ID Parameters
// ==========================================

/**
 * Single ID parameter schema
 */
export const idParamSchema = z.object({
  id: uuidSchema,
});

/**
 * Course ID parameter schema
 */
export const courseIdParamSchema = z.object({
  courseId: uuidSchema,
});

/**
 * Batch ID parameter schema
 */
export const batchIdParamSchema = z.object({
  batchId: uuidSchema,
});

/**
 * User ID parameter schema
 */
export const userIdParamSchema = z.object({
  userId: uuidSchema,
});

// ==========================================
// Bulk Operations
// ==========================================

/**
 * Bulk action schema
 */
export const bulkActionSchema = z.object({
  ids: z
    .array(uuidSchema)
    .min(1, 'At least one ID is required')
    .max(100, 'Cannot process more than 100 items at once'),
  action: z.enum(['delete', 'archive', 'publish', 'unpublish', 'block', 'unblock']),
  reason: z.string().max(500).optional(),
});

export type BulkActionInput = z.infer<typeof bulkActionSchema>;

/**
 * Bulk update schema
 */
export const bulkUpdateSchema = z.object({
  ids: z
    .array(uuidSchema)
    .min(1, 'At least one ID is required')
    .max(100, 'Cannot process more than 100 items at once'),
  updates: z
    .record(z.string(), z.unknown())
    .refine(
      (obj) => Object.keys(obj).length > 0,
      { message: 'At least one update field is required' }
    ),
});

export type BulkUpdateInput = z.infer<typeof bulkUpdateSchema>;

// ==========================================
// Filter Schemas
// ==========================================

/**
 * Course filter schema
 */
export const courseFilterSchema = z.object({
  type: z.enum(['live', 'offline', 'youtube']).optional(),
  status: z.enum(['draft', 'pending_review', 'published', 'archived']).optional(),
  category: z.string().max(100).optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  instructorId: uuidSchema.optional(),
  isFeatured: z.coerce.boolean().optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
});

export type CourseFilterInput = z.infer<typeof courseFilterSchema>;

/**
 * User filter schema
 */
export const userFilterSchema = z.object({
  role: z.enum(['student', 'instructor', 'admin']).optional(),
  isBlocked: z.coerce.boolean().optional(),
  isEmailVerified: z.coerce.boolean().optional(),
  createdAfter: z.string().datetime().optional(),
  createdBefore: z.string().datetime().optional(),
});

export type UserFilterInput = z.infer<typeof userFilterSchema>;

/**
 * Payment filter schema
 */
export const paymentFilterSchema = z.object({
  status: z.enum(['created', 'pending', 'authorized', 'captured', 'failed', 'refunded', 'expired']).optional(),
  method: z.enum(['razorpay', 'upi', 'card', 'netbanking', 'wallet', 'emi']).optional(),
  courseId: uuidSchema.optional(),
  userId: uuidSchema.optional(),
  minAmount: z.coerce.number().min(0).optional(),
  maxAmount: z.coerce.number().min(0).optional(),
});

export type PaymentFilterInput = z.infer<typeof paymentFilterSchema>;

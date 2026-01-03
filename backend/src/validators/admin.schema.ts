/**
 * Admin Validators
 * Zod schemas for admin endpoints
 */

import { z } from 'zod';
import { paginationSchema } from './common.schema';

// UUID regex pattern
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// ==========================================
// User Management Schemas
// ==========================================

/**
 * Block user schema
 */
export const blockUserSchema = z.object({
  reason: z.string()
    .max(500, 'Reason must be less than 500 characters')
    .optional(),
});

export type BlockUserInput = z.infer<typeof blockUserSchema>;

/**
 * Change user role schema
 */
export const changeUserRoleSchema = z.object({
  role: z.enum(['student', 'instructor', 'admin'], {
    message: 'Role must be student, instructor, or admin',
  }),
});

export type ChangeUserRoleInput = z.infer<typeof changeUserRoleSchema>;

// ==========================================
// Payment Management Schemas
// ==========================================

/**
 * Initiate refund schema
 */
export const initiateRefundSchema = z.object({
  reason: z.string()
    .min(5, 'Reason must be at least 5 characters')
    .max(500, 'Reason must be less than 500 characters'),
  amount: z.number()
    .positive('Amount must be positive')
    .optional(),
});

export type InitiateRefundInput = z.infer<typeof initiateRefundSchema>;

// ==========================================
// Ticket Management Schemas
// ==========================================

/**
 * Assign ticket schema
 */
export const assignTicketSchema = z.object({
  assigneeId: z.string()
    .regex(UUID_REGEX, 'Invalid assignee ID format'),
});

export type AssignTicketInput = z.infer<typeof assignTicketSchema>;

// ==========================================
// Coupon Management Schemas
// ==========================================

/**
 * Create coupon schema
 */
export const createCouponSchema = z.object({
  code: z.string()
    .min(3, 'Code must be at least 3 characters')
    .max(50, 'Code must be less than 50 characters')
    .regex(/^[A-Z0-9_-]+$/i, 'Code can only contain letters, numbers, underscores, and dashes')
    .transform(val => val.toUpperCase()),
  description: z.string()
    .max(255, 'Description must be less than 255 characters')
    .optional(),
  type: z.enum(['percentage', 'fixed'], {
    message: 'Type must be percentage or fixed',
  }),
  value: z.number()
    .positive('Value must be positive')
    .max(100000, 'Value is too large'),
  minPurchaseAmount: z.number()
    .positive('Minimum purchase amount must be positive')
    .optional(),
  maxDiscountAmount: z.number()
    .positive('Maximum discount amount must be positive')
    .optional(),
  usageLimit: z.number()
    .int('Usage limit must be an integer')
    .positive('Usage limit must be positive')
    .optional(),
  perUserLimit: z.number()
    .int('Per user limit must be an integer')
    .positive('Per user limit must be positive')
    .default(1),
  courseId: z.string()
    .regex(UUID_REGEX, 'Invalid course ID format')
    .optional()
    .nullable(),
  startsAt: z.string()
    .datetime({ message: 'Invalid start date format' })
    .optional()
    .nullable(),
  expiresAt: z.string()
    .datetime({ message: 'Invalid expiry date format' })
    .optional()
    .nullable(),
}).refine(
  data => {
    if (data.type === 'percentage' && data.value > 100) {
      return false;
    }
    return true;
  },
  {
    message: 'Percentage discount cannot exceed 100%',
    path: ['value'],
  }
);

export type CreateCouponInput = z.infer<typeof createCouponSchema>;

/**
 * Update coupon schema
 */
export const updateCouponSchema = z.object({
  description: z.string()
    .max(255, 'Description must be less than 255 characters')
    .optional(),
  isActive: z.boolean().optional(),
  usageLimit: z.number()
    .int('Usage limit must be an integer')
    .positive('Usage limit must be positive')
    .optional()
    .nullable(),
  perUserLimit: z.number()
    .int('Per user limit must be an integer')
    .positive('Per user limit must be positive')
    .optional(),
  minPurchaseAmount: z.number()
    .positive('Minimum purchase amount must be positive')
    .optional()
    .nullable(),
  maxDiscountAmount: z.number()
    .positive('Maximum discount amount must be positive')
    .optional()
    .nullable(),
  startsAt: z.string()
    .datetime({ message: 'Invalid start date format' })
    .optional()
    .nullable(),
  expiresAt: z.string()
    .datetime({ message: 'Invalid expiry date format' })
    .optional()
    .nullable(),
});

export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;

// ==========================================
// Announcement Schemas
// ==========================================

/**
 * Create announcement schema
 */
export const createAnnouncementSchema = z.object({
  title: z.string()
    .min(3, 'Title must be at least 3 characters')
    .max(255, 'Title must be less than 255 characters'),
  content: z.string()
    .min(10, 'Content must be at least 10 characters')
    .max(5000, 'Content must be less than 5000 characters'),
  type: z.enum(['general', 'course', 'batch', 'maintenance', 'update']).default('general'),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  targetAudience: z.enum(['all', 'students', 'admins']).default('all'),
  courseId: z.string()
    .regex(UUID_REGEX, 'Invalid course ID format')
    .optional()
    .nullable(),
  batchId: z.string()
    .regex(UUID_REGEX, 'Invalid batch ID format')
    .optional()
    .nullable(),
  publishAt: z.string()
    .datetime({ message: 'Invalid publish date format' })
    .optional()
    .nullable(),
  expiresAt: z.string()
    .datetime({ message: 'Invalid expiry date format' })
    .optional()
    .nullable(),
  isPinned: z.boolean().default(false),
});

export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;

// ==========================================
// Query Schemas (for pagination and filtering)
// ==========================================

/**
 * User list query schema
 */
export const userListQuerySchema = paginationSchema.extend({
  role: z.enum(['student', 'instructor', 'admin']).optional(),
  search: z.string().max(100).optional(),
  isBlocked: z.coerce.boolean().optional(),
});

/**
 * Payment list query schema
 */
export const paymentListQuerySchema = paginationSchema.extend({
  status: z.enum(['created', 'pending', 'authorized', 'captured', 'failed', 'refunded', 'expired']).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

/**
 * Ticket list query schema
 */
export const ticketListQuerySchema = paginationSchema.extend({
  status: z.enum(['open', 'in_progress', 'awaiting_user', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  assignedTo: z.string().regex(UUID_REGEX).optional(),
});

/**
 * Audit log query schema
 */
export const auditLogQuerySchema = paginationSchema.extend({
  action: z.string().max(30).optional(),
  resource: z.enum(['user', 'course', 'batch', 'enrollment', 'payment', 'ticket', 'announcement', 'community_post']).optional(),
  userId: z.string().regex(UUID_REGEX).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

// ==========================================
// UUID Param Schema
// ==========================================

export const uuidParamSchema = z.object({
  id: z.string().regex(UUID_REGEX, 'Invalid ID format'),
});

export const userIdParamSchema = z.object({
  userId: z.string().regex(UUID_REGEX, 'Invalid user ID format'),
});

export const paymentIdParamSchema = z.object({
  paymentId: z.string().regex(UUID_REGEX, 'Invalid payment ID format'),
});

export const ticketIdParamSchema = z.object({
  ticketId: z.string().regex(UUID_REGEX, 'Invalid ticket ID format'),
});

export const couponIdParamSchema = z.object({
  couponId: z.string().regex(UUID_REGEX, 'Invalid coupon ID format'),
});

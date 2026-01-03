/**
 * Batch Validators
 * Zod schemas for batch (live class) validation
 */

import { z } from 'zod';

// NOTE: Use centralized validateBody from validate.middleware.ts instead

// ==========================================
// Batch Schemas
// ==========================================

/**
 * Create batch schema
 */
export const createBatchSchema = z.object({
  courseId: z
    .string()
    .uuid({ message: 'Invalid course ID' }),
  title: z
    .string()
    .min(3, 'Title must be at least 3 characters')
    .max(200, 'Title must be less than 200 characters'),
  description: z
    .string()
    .max(2000, 'Description must be less than 2000 characters')
    .optional(),
  startDate: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), 'Invalid start date')
    .transform((val) => new Date(val)),
  endDate: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), 'Invalid end date')
    .transform((val) => new Date(val))
    .optional(),
  meetLink: z
    .string()
    .url('Invalid meet link URL')
    .optional(),
  seatLimit: z
    .number()
    .int()
    .min(1, 'Seat limit must be at least 1')
    .max(500, 'Seat limit cannot exceed 500')
    .optional(),
  classTime: z
    .string()
    .regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid class time format (HH:MM)')
    .optional(),
  classDays: z
    .string()
    .max(100, 'Class days must be less than 100 characters')
    .optional(),
  timezone: z
    .string()
    .max(50, 'Timezone must be less than 50 characters')
    .optional(),
});

/**
 * Update batch schema
 */
export const updateBatchSchema = z.object({
  title: z
    .string()
    .min(3, 'Title must be at least 3 characters')
    .max(200, 'Title must be less than 200 characters')
    .optional(),
  description: z
    .string()
    .max(2000, 'Description must be less than 2000 characters')
    .optional(),
  startDate: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), 'Invalid start date')
    .transform((val) => new Date(val))
    .optional(),
  endDate: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), 'Invalid end date')
    .transform((val) => new Date(val))
    .optional(),
  meetLink: z
    .string()
    .url('Invalid meet link URL')
    .optional(),
  seatLimit: z
    .number()
    .int()
    .min(1, 'Seat limit must be at least 1')
    .max(500, 'Seat limit cannot exceed 500')
    .optional(),
  classTime: z
    .string()
    .regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid class time format (HH:MM)')
    .optional(),
  classDays: z
    .string()
    .max(100, 'Class days must be less than 100 characters')
    .optional(),
  timezone: z
    .string()
    .max(50, 'Timezone must be less than 50 characters')
    .optional(),
});

/**
 * Update batch status schema
 */
export const updateBatchStatusSchema = z.object({
  status: z.enum(['upcoming', 'ongoing', 'completed', 'cancelled'], {
    message: 'Status must be one of: upcoming, ongoing, completed, cancelled',
  }),
});

/**
 * Update meet link schema
 */
export const updateMeetLinkSchema = z.object({
  meetLink: z
    .string()
    .url('Invalid meet link URL'),
});

/**
 * Lock batch schema
 */
export const lockBatchSchema = z.object({
  reason: z
    .string()
    .max(500, 'Lock reason must be less than 500 characters')
    .optional(),
});

// Types
export type CreateBatchInput = z.infer<typeof createBatchSchema>;
export type UpdateBatchInput = z.infer<typeof updateBatchSchema>;
export type UpdateBatchStatusInput = z.infer<typeof updateBatchStatusSchema>;
export type UpdateMeetLinkInput = z.infer<typeof updateMeetLinkSchema>;
export type LockBatchInput = z.infer<typeof lockBatchSchema>;

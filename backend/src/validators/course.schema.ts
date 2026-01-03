/**
 * Course Validators
 * Zod schemas for course endpoints
 */

import { z } from 'zod';

// Course type enum
const courseTypeSchema = z.enum(['live', 'offline', 'youtube']);

// Course level enum
const courseLevelSchema = z.enum(['beginner', 'intermediate', 'advanced']);

// Resource type enum
const resourceTypeSchema = z.enum(['youtube', 'download', 'document', 'link']);

// ==========================================
// Create Course Schema
// ==========================================
export const createCourseSchema = z.object({
  title: z
    .string()
    .min(3, 'Title must be at least 3 characters')
    .max(255, 'Title must be less than 255 characters'),
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens')
    .max(255, 'Slug must be less than 255 characters')
    .optional(),
  description: z.string().optional(),
  shortDescription: z.string().max(500).optional(),
  type: courseTypeSchema,
  price: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Invalid price format'),
  originalPrice: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Invalid price format')
    .optional(),
  thumbnailUrl: z.string().url().optional(),
  previewVideoUrl: z.string().url().optional(),
  category: z.string().max(100).optional(),
  level: courseLevelSchema.optional(),
  tags: z.array(z.string()).optional(),
  durationMinutes: z.number().int().positive().optional(),
});

export type CreateCourseInput = z.infer<typeof createCourseSchema>;

// ==========================================
// Update Course Schema
// ==========================================
export const updateCourseSchema = z.object({
  title: z.string().min(3).max(255).optional(),
  description: z.string().optional(),
  shortDescription: z.string().max(500).optional(),
  price: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Invalid price format')
    .optional(),
  originalPrice: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Invalid price format')
    .optional(),
  thumbnailUrl: z.string().url().optional(),
  previewVideoUrl: z.string().url().optional(),
  category: z.string().max(100).optional(),
  level: courseLevelSchema.optional(),
  tags: z.array(z.string()).optional(),
  durationMinutes: z.number().int().positive().optional(),
});

export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;

// ==========================================
// Add Resource Schema
// ==========================================
export const addResourceSchema = z.object({
  title: z
    .string()
    .min(1, 'Title is required')
    .max(255, 'Title must be less than 255 characters'),
  description: z.string().optional(),
  type: resourceTypeSchema,
  url: z.string().url('Invalid URL'),
  fileName: z.string().max(255).optional(),
  fileSize: z.number().int().positive().optional(),
  mimeType: z.string().max(100).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isPreview: z.boolean().optional(),
});

export type AddResourceInput = z.infer<typeof addResourceSchema>;

// ==========================================
// Update Resource Schema
// ==========================================
export const updateResourceSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  type: resourceTypeSchema.optional(),
  url: z.string().url().optional(),
  fileName: z.string().max(255).optional(),
  fileSize: z.number().int().positive().optional(),
  mimeType: z.string().max(100).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isPreview: z.boolean().optional(),
});

export type UpdateResourceInput = z.infer<typeof updateResourceSchema>;

// ==========================================
// Reorder Resources Schema
// ==========================================
export const reorderResourcesSchema = z.object({
  resourceOrder: z.array(z.object({
    id: z.string().uuid(),
    sortOrder: z.number().int().min(0),
  })),
});

export type ReorderResourcesInput = z.infer<typeof reorderResourcesSchema>;

// ==========================================
// Publish Course Schema
// ==========================================
export const publishCourseSchema = z.object({
  published: z.boolean(),
});

// ==========================================
// Feature Course Schema
// ==========================================
export const featureCourseSchema = z.object({
  featured: z.boolean(),
});

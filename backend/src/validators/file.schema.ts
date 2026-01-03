/**
 * File Upload Validators
 * Schemas for file upload validation
 */

import { z } from 'zod';

// ==========================================
// File Constants
// ==========================================

export const MAX_FILE_SIZE = {
  IMAGE: 5 * 1024 * 1024, // 5MB
  DOCUMENT: 10 * 1024 * 1024, // 10MB
  VIDEO: 100 * 1024 * 1024, // 100MB
  AVATAR: 2 * 1024 * 1024, // 2MB
} as const;

export const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
] as const;

export const ALLOWED_DOCUMENT_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
] as const;

export const ALLOWED_VIDEO_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
] as const;

// ==========================================
// File Upload Schemas
// ==========================================

/**
 * Base file schema
 */
export const fileSchema = z.object({
  fieldname: z.string(),
  originalname: z.string(),
  encoding: z.string(),
  mimetype: z.string(),
  size: z.number().positive('File size must be positive'),
  buffer: z.any().optional(), // For memory storage
  destination: z.string().optional(),
  filename: z.string().optional(),
  path: z.string().optional(),
});

export type FileInput = z.infer<typeof fileSchema>;

/**
 * Image file schema
 */
export const imageFileSchema = fileSchema
  .refine(
    (file) => ALLOWED_IMAGE_TYPES.includes(file.mimetype as any),
    { message: `File must be an image (${ALLOWED_IMAGE_TYPES.join(', ')})` }
  )
  .refine(
    (file) => file.size <= MAX_FILE_SIZE.IMAGE,
    { message: `Image must be smaller than ${MAX_FILE_SIZE.IMAGE / 1024 / 1024}MB` }
  );

/**
 * Avatar file schema (stricter size limit)
 */
export const avatarFileSchema = fileSchema
  .refine(
    (file) => ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype),
    { message: 'Avatar must be JPEG, PNG, or WebP' }
  )
  .refine(
    (file) => file.size <= MAX_FILE_SIZE.AVATAR,
    { message: `Avatar must be smaller than ${MAX_FILE_SIZE.AVATAR / 1024 / 1024}MB` }
  );

/**
 * Document file schema
 */
export const documentFileSchema = fileSchema
  .refine(
    (file) => ALLOWED_DOCUMENT_TYPES.includes(file.mimetype as any),
    { message: `File must be a document (PDF, DOC, DOCX, XLS, XLSX, TXT)` }
  )
  .refine(
    (file) => file.size <= MAX_FILE_SIZE.DOCUMENT,
    { message: `Document must be smaller than ${MAX_FILE_SIZE.DOCUMENT / 1024 / 1024}MB` }
  );

/**
 * Video file schema
 */
export const videoFileSchema = fileSchema
  .refine(
    (file) => ALLOWED_VIDEO_TYPES.includes(file.mimetype as any),
    { message: `File must be a video (MP4, WebM, MOV)` }
  )
  .refine(
    (file) => file.size <= MAX_FILE_SIZE.VIDEO,
    { message: `Video must be smaller than ${MAX_FILE_SIZE.VIDEO / 1024 / 1024}MB` }
  );

// ==========================================
// Upload Request Schemas
// ==========================================

/**
 * Avatar upload request schema
 */
export const avatarUploadSchema = z.object({
  avatar: avatarFileSchema,
});

/**
 * Course thumbnail upload schema
 */
export const courseThumbnailSchema = z.object({
  thumbnail: imageFileSchema,
  courseId: z.string().uuid(),
});

/**
 * Resource upload schema
 */
export const resourceUploadSchema = z.object({
  file: documentFileSchema.or(videoFileSchema),
  courseId: z.string().uuid(),
  lessonId: z.string().uuid().optional(),
  title: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
});

// ==========================================
// Validation Helpers
// ==========================================

/**
 * Validate file against allowed types and size
 */
export function validateFile(
  file: { mimetype: string; size: number },
  options: {
    allowedTypes?: readonly string[];
    maxSize?: number;
  }
): { valid: boolean; error?: string } {
  const { allowedTypes, maxSize } = options;

  if (allowedTypes && !allowedTypes.includes(file.mimetype)) {
    return {
      valid: false,
      error: `File type ${file.mimetype} is not allowed. Allowed: ${allowedTypes.join(', ')}`,
    };
  }

  if (maxSize && file.size > maxSize) {
    return {
      valid: false,
      error: `File size ${(file.size / 1024 / 1024).toFixed(2)}MB exceeds maximum ${(maxSize / 1024 / 1024).toFixed(2)}MB`,
    };
  }

  return { valid: true };
}

/**
 * Get file extension from mimetype
 */
export function getExtensionFromMimetype(mimetype: string): string {
  const mimeToExt: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'image/webp': 'webp',
    'image/svg+xml': 'svg',
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.ms-excel': 'xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'text/plain': 'txt',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
  };

  return mimeToExt[mimetype] || 'bin';
}

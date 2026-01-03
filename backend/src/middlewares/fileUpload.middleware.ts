/**
 * File Upload Middleware
 * Configures file uploads with validation and Cloudinary integration
 * 
 * Features:
 * - Memory storage for Cloudinary uploads
 * - File type validation
 * - Size limits
 * - Cloudinary upload helpers
 */

import multer, { type FileFilterCallback, type StorageEngine } from 'multer';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import path from 'path';
import crypto from 'crypto';
import {
  uploadToCloudinary,
  uploadAvatar,
  uploadCourseImage,
  destroyFromCloudinary,
  type CloudinaryUploadResult,
  CLOUDINARY_FOLDERS,
} from '../config/cloudinary';
import { logger } from '../utils/logger';
import config from '../config/config';

const LOG_PREFIX = '[FileUpload]';

// File type definitions (compatible with multer)
export interface UploadedFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  destination?: string;
  filename?: string;
  path?: string;
  buffer?: Buffer;
}

// File size limits in bytes
export const FILE_SIZE_LIMITS = {
  IMAGE: config.upload.maxImageSize,
  DOCUMENT: config.upload.maxDocumentSize,
  VIDEO: config.upload.maxVideoSize,
  DEFAULT: config.upload.maxFileSize,
  AVATAR: 2 * 1024 * 1024, // 2MB
} as const;

// Allowed MIME types
export const ALLOWED_MIME_TYPES = {
  IMAGES: config.upload.allowedImageTypes,
  DOCUMENTS: config.upload.allowedDocumentTypes,
  VIDEOS: config.upload.allowedVideoTypes,
  ALL: [
    ...config.upload.allowedImageTypes,
    ...config.upload.allowedDocumentTypes,
    ...config.upload.allowedVideoTypes,
  ],
} as const;

export interface FileUploadOptions {
  maxSize?: number;
  allowedTypes?: readonly string[];
  maxFiles?: number;
  fieldName?: string;
}

/**
 * Generate secure filename
 */
function generateFilename(originalName: string): string {
  const ext = path.extname(originalName);
  const timestamp = Date.now().toString(36);
  const random = crypto.randomBytes(8).toString('hex');
  return `${timestamp}_${random}${ext}`;
}

/**
 * Create file filter based on allowed types
 */
function createFileFilter(allowedTypes: readonly string[]) {
  return (
    _req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback
  ): void => {
    if (allowedTypes.length === 0 || allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} is not allowed. Allowed types: ${allowedTypes.join(', ')}`));
    }
  };
}

/**
 * Memory storage for Cloudinary uploads
 */
const memoryStorage: StorageEngine = multer.memoryStorage();

/**
 * Create memory storage multer instance
 * Files are stored in memory as Buffer for uploading to Cloudinary
 */
export function createUploader(options: FileUploadOptions = {}): RequestHandler {
  const {
    maxSize = FILE_SIZE_LIMITS.DEFAULT,
    allowedTypes = ALLOWED_MIME_TYPES.ALL,
    maxFiles = 1,
    fieldName = 'file',
  } = options;

  const upload = multer({
    storage: memoryStorage,
    limits: {
      fileSize: maxSize,
      files: maxFiles,
    },
    fileFilter: createFileFilter(allowedTypes),
  });

  return maxFiles === 1 
    ? upload.single(fieldName) 
    : upload.array(fieldName, maxFiles);
}

// Pre-configured uploaders
export const imageUploader = createUploader({
  maxSize: FILE_SIZE_LIMITS.IMAGE,
  allowedTypes: ALLOWED_MIME_TYPES.IMAGES,
  maxFiles: 1,
  fieldName: 'image',
});

export const documentUploader = createUploader({
  maxSize: FILE_SIZE_LIMITS.DOCUMENT,
  allowedTypes: ALLOWED_MIME_TYPES.DOCUMENTS,
  maxFiles: 5,
  fieldName: 'documents',
});

export const avatarUploader = createUploader({
  maxSize: FILE_SIZE_LIMITS.AVATAR,
  allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
  maxFiles: 1,
  fieldName: 'avatar',
});

export const courseImageUploader = createUploader({
  maxSize: FILE_SIZE_LIMITS.IMAGE,
  allowedTypes: ALLOWED_MIME_TYPES.IMAGES,
  maxFiles: 1,
  fieldName: 'courseImage',
});

/**
 * Middleware to upload file to Cloudinary after multer processes it
 */
export function uploadToCloudinaryMiddleware(
  folder: string,
  publicIdGenerator?: (req: Request) => string
): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const file = req.file;

    if (!file || !file.buffer) {
      return next();
    }

    try {
      const publicId = publicIdGenerator?.(req);
      
      const result = await uploadToCloudinary(file.buffer, {
        folder: folder as any,
        publicId,
        transformation: {
          quality: 'auto',
          format: 'webp',
        },
      });

      if (!result.success) {
        logger.error(`${LOG_PREFIX} Cloudinary upload failed`, { error: result.error });
        res.status(500).json({
          success: false,
          message: 'Failed to upload file',
          error: result.error,
        });
        return;
      }

      // Attach Cloudinary result to request for controller to use
      (req as any).cloudinaryResult = result;
      
      logger.info(`${LOG_PREFIX} File uploaded to Cloudinary`, {
        publicId: result.publicId,
        folder,
      });

      next();
    } catch (error) {
      logger.error(`${LOG_PREFIX} Upload middleware error`, { error });
      next(error);
    }
  };
}

/**
 * Upload avatar middleware (combines multer + Cloudinary)
 */
export const uploadAvatarMiddleware: RequestHandler[] = [
  avatarUploader,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const file = req.file;
    const userId = (req as any).user?.userId;

    if (!file || !file.buffer) {
      return next();
    }

    if (!userId) {
      res.status(401).json({
        success: false,
        message: 'Authentication required for avatar upload',
      });
      return;
    }

    try {
      const result = await uploadAvatar(file.buffer, userId);

      if (!result.success) {
        res.status(500).json({
          success: false,
          message: 'Failed to upload avatar',
          error: result.error,
        });
        return;
      }

      (req as any).avatarUrl = result.secureUrl;
      (req as any).cloudinaryResult = result;
      
      next();
    } catch (error) {
      logger.error(`${LOG_PREFIX} Avatar upload error`, { error, userId });
      next(error);
    }
  },
];

/**
 * Upload course image middleware
 */
export const uploadCourseImageMiddleware: RequestHandler[] = [
  courseImageUploader,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const file = req.file;
    const courseId = req.params.courseId || req.body.courseId;

    if (!file || !file.buffer) {
      return next();
    }

    try {
      const result = await uploadCourseImage(
        file.buffer,
        courseId || crypto.randomBytes(8).toString('hex')
      );

      if (!result.success) {
        res.status(500).json({
          success: false,
          message: 'Failed to upload course image',
          error: result.error,
        });
        return;
      }

      (req as any).courseImageUrl = result.secureUrl;
      (req as any).cloudinaryResult = result;
      
      next();
    } catch (error) {
      logger.error(`${LOG_PREFIX} Course image upload error`, { error, courseId });
      next(error);
    }
  },
];

/**
 * Validate uploaded file (for manual validation)
 */
export function validateFile(
  file: UploadedFile,
  options: { maxSize?: number; allowedTypes?: readonly string[] }
): { valid: boolean; error?: string } {
  const { maxSize = FILE_SIZE_LIMITS.DEFAULT, allowedTypes = [] } = options;

  if (file.size > maxSize) {
    return {
      valid: false,
      error: `File size ${(file.size / 1024 / 1024).toFixed(2)}MB exceeds maximum ${(maxSize / 1024 / 1024).toFixed(2)}MB`,
    };
  }

  if (allowedTypes.length > 0 && !allowedTypes.includes(file.mimetype)) {
    return {
      valid: false,
      error: `File type ${file.mimetype} is not allowed`,
    };
  }

  return { valid: true };
}

/**
 * Handle multer errors
 */
export function handleMulterError(
  err: Error,
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  if (err) {
    // Handle common multer errors
    if (err instanceof multer.MulterError) {
      const multerErrors: Record<string, { status: number; message: string }> = {
        'LIMIT_FILE_SIZE': { status: 413, message: 'File size too large' },
        'LIMIT_FILE_COUNT': { status: 400, message: 'Too many files' },
        'LIMIT_UNEXPECTED_FILE': { status: 400, message: 'Unexpected field' },
        'LIMIT_PART_COUNT': { status: 400, message: 'Too many parts' },
        'LIMIT_FIELD_KEY': { status: 400, message: 'Field name too long' },
        'LIMIT_FIELD_VALUE': { status: 400, message: 'Field value too long' },
        'LIMIT_FIELD_COUNT': { status: 400, message: 'Too many fields' },
      };

      const errorInfo = multerErrors[err.code];
      if (errorInfo) {
        res.status(errorInfo.status).json({
          success: false,
          message: errorInfo.message,
          code: err.code,
        });
        return;
      }
    }

    res.status(400).json({
      success: false,
      message: 'File upload error',
      error: err.message,
    });
    return;
  }
  next();
}

export { CLOUDINARY_FOLDERS, destroyFromCloudinary };

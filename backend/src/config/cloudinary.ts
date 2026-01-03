/**
 * Cloudinary Configuration & Utilities
 * Handles image uploads for user avatars and course images
 * 
 * Features:
 * - Separate folders for avatars and course images
 * - Automatic image optimization
 * - Secure upload with signed URLs
 * - Image transformation utilities
 * - Cleanup/destroy functionality
 */

import { v2 as cloudinary, UploadApiResponse, UploadApiErrorResponse } from 'cloudinary';
import { env } from './env';
import { logger } from '../utils/logger';

// Initialize Cloudinary
cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

// Folder structure in Cloudinary
export const CLOUDINARY_FOLDERS = {
  USER_AVATARS: 'greedhunter/avatars',
  COURSE_IMAGES: 'greedhunter/courses',
  COURSE_THUMBNAILS: 'greedhunter/courses/thumbnails',
  CERTIFICATES: 'greedhunter/certificates',
  ANNOUNCEMENTS: 'greedhunter/announcements',
  COMMUNITY: 'greedhunter/community',
} as const;

export type CloudinaryFolder = typeof CLOUDINARY_FOLDERS[keyof typeof CLOUDINARY_FOLDERS];

// Upload options by type
export interface UploadOptions {
  folder: CloudinaryFolder;
  publicId?: string;
  overwrite?: boolean;
  transformation?: {
    width?: number;
    height?: number;
    crop?: 'fill' | 'fit' | 'scale' | 'thumb' | 'limit';
    quality?: 'auto' | number;
    format?: 'auto' | 'webp' | 'jpg' | 'png';
    gravity?: 'face' | 'center' | 'auto';
  };
  resourceType?: 'image' | 'video' | 'raw' | 'auto';
}

// Default transformations
export const DEFAULT_TRANSFORMATIONS = {
  AVATAR: {
    width: 200,
    height: 200,
    crop: 'fill' as const,
    quality: 'auto' as const,
    format: 'webp' as const,
    gravity: 'face' as const,
  },
  COURSE_IMAGE: {
    width: 800,
    height: 450,
    crop: 'fill' as const,
    quality: 'auto' as const,
    format: 'webp' as const,
  },
  COURSE_THUMBNAIL: {
    width: 400,
    height: 225,
    crop: 'fill' as const,
    quality: 'auto' as const,
    format: 'webp' as const,
  },
  ANNOUNCEMENT: {
    width: 1200,
    height: 630,
    crop: 'fill' as const,
    quality: 'auto' as const,
    format: 'webp' as const,
  },
};

export interface CloudinaryUploadResult {
  success: boolean;
  url?: string;
  secureUrl?: string;
  publicId?: string;
  width?: number;
  height?: number;
  format?: string;
  size?: number;
  error?: string;
}

/**
 * Upload image to Cloudinary
 * @param file - File buffer or base64 string or URL
 * @param options - Upload options
 */
export async function uploadToCloudinary(
  file: Buffer | string,
  options: UploadOptions
): Promise<CloudinaryUploadResult> {
  const startTime = Date.now();
  
  try {
    // Convert buffer to base64 data URI if needed
    let uploadSource: string;
    if (Buffer.isBuffer(file)) {
      uploadSource = `data:image/jpeg;base64,${file.toString('base64')}`;
    } else {
      uploadSource = file;
    }

    // Build transformation options
    const transformations: any = {};
    if (options.transformation) {
      const t = options.transformation;
      if (t.width) transformations.width = t.width;
      if (t.height) transformations.height = t.height;
      if (t.crop) transformations.crop = t.crop;
      if (t.quality) transformations.quality = t.quality;
      if (t.format) transformations.fetch_format = t.format;
      if (t.gravity) transformations.gravity = t.gravity;
    }

    const uploadOptions: any = {
      folder: options.folder,
      resource_type: options.resourceType || 'image',
      overwrite: options.overwrite ?? true,
      unique_filename: true,
      ...transformations,
    };

    if (options.publicId) {
      uploadOptions.public_id = options.publicId;
    }

    const result: UploadApiResponse = await cloudinary.uploader.upload(
      uploadSource,
      uploadOptions
    );

    logger.info('[Cloudinary] Upload successful', {
      publicId: result.public_id,
      folder: options.folder,
      size: result.bytes,
      duration: Date.now() - startTime,
    });

    return {
      success: true,
      url: result.url,
      secureUrl: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
      format: result.format,
      size: result.bytes,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Upload failed';
    
    logger.error('[Cloudinary] Upload failed', {
      error: errorMessage,
      folder: options.folder,
      duration: Date.now() - startTime,
    });

    return {
      success: false,
      error: errorMessage,
    };
  }
}

/**
 * Upload user avatar
 * @param file - File buffer or base64 string
 * @param userId - User ID for public_id
 */
export async function uploadAvatar(
  file: Buffer | string,
  userId: string
): Promise<CloudinaryUploadResult> {
  return uploadToCloudinary(file, {
    folder: CLOUDINARY_FOLDERS.USER_AVATARS,
    publicId: `avatar_${userId}`,
    overwrite: true,
    transformation: DEFAULT_TRANSFORMATIONS.AVATAR,
  });
}

/**
 * Upload course image
 * @param file - File buffer or base64 string
 * @param courseId - Course ID for public_id
 */
export async function uploadCourseImage(
  file: Buffer | string,
  courseId: string
): Promise<CloudinaryUploadResult> {
  return uploadToCloudinary(file, {
    folder: CLOUDINARY_FOLDERS.COURSE_IMAGES,
    publicId: `course_${courseId}`,
    overwrite: true,
    transformation: DEFAULT_TRANSFORMATIONS.COURSE_IMAGE,
  });
}

/**
 * Upload course thumbnail
 * @param file - File buffer or base64 string
 * @param courseId - Course ID for public_id
 */
export async function uploadCourseThumbnail(
  file: Buffer | string,
  courseId: string
): Promise<CloudinaryUploadResult> {
  return uploadToCloudinary(file, {
    folder: CLOUDINARY_FOLDERS.COURSE_THUMBNAILS,
    publicId: `thumb_${courseId}`,
    overwrite: true,
    transformation: DEFAULT_TRANSFORMATIONS.COURSE_THUMBNAIL,
  });
}

/**
 * Upload announcement image
 * @param file - File buffer or base64 string
 * @param announcementId - Announcement ID for public_id
 */
export async function uploadAnnouncementImage(
  file: Buffer | string,
  announcementId: string
): Promise<CloudinaryUploadResult> {
  return uploadToCloudinary(file, {
    folder: CLOUDINARY_FOLDERS.ANNOUNCEMENTS,
    publicId: `announcement_${announcementId}`,
    overwrite: true,
    transformation: DEFAULT_TRANSFORMATIONS.ANNOUNCEMENT,
  });
}

/**
 * Upload community post image
 * @param file - File buffer or base64 string
 * @param postId - Post ID for public_id
 */
export async function uploadCommunityImage(
  file: Buffer | string,
  postId: string
): Promise<CloudinaryUploadResult> {
  return uploadToCloudinary(file, {
    folder: CLOUDINARY_FOLDERS.COMMUNITY,
    transformation: {
      width: 1200,
      crop: 'limit',
      quality: 'auto',
      format: 'webp',
    },
  });
}

/**
 * Delete image from Cloudinary
 * @param publicId - The public ID of the image to delete
 * @param resourceType - Type of resource (default: 'image')
 */
export async function destroyFromCloudinary(
  publicId: string,
  resourceType: 'image' | 'video' | 'raw' = 'image'
): Promise<{ success: boolean; error?: string }> {
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
    });

    if (result.result === 'ok' || result.result === 'not found') {
      logger.info('[Cloudinary] Destroy successful', { publicId });
      return { success: true };
    }

    logger.warn('[Cloudinary] Destroy returned unexpected result', { publicId, result });
    return { success: false, error: `Unexpected result: ${result.result}` };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Delete failed';
    
    logger.error('[Cloudinary] Destroy failed', {
      error: errorMessage,
      publicId,
    });

    return { success: false, error: errorMessage };
  }
}

/**
 * Delete user avatar
 * @param userId - User ID
 */
export async function destroyAvatar(userId: string): Promise<{ success: boolean; error?: string }> {
  return destroyFromCloudinary(`${CLOUDINARY_FOLDERS.USER_AVATARS}/avatar_${userId}`);
}

/**
 * Delete course image
 * @param courseId - Course ID
 */
export async function destroyCourseImage(courseId: string): Promise<{ success: boolean; error?: string }> {
  return destroyFromCloudinary(`${CLOUDINARY_FOLDERS.COURSE_IMAGES}/course_${courseId}`);
}

/**
 * Delete course thumbnail
 * @param courseId - Course ID
 */
export async function destroyCourseThumbnail(courseId: string): Promise<{ success: boolean; error?: string }> {
  return destroyFromCloudinary(`${CLOUDINARY_FOLDERS.COURSE_THUMBNAILS}/thumb_${courseId}`);
}

/**
 * Generate optimized URL for an image
 * @param publicId - The public ID of the image
 * @param options - Transformation options
 */
export function getOptimizedUrl(
  publicId: string,
  options?: {
    width?: number;
    height?: number;
    crop?: string;
    quality?: string | number;
    format?: string;
  }
): string {
  return cloudinary.url(publicId, {
    secure: true,
    transformation: [
      {
        width: options?.width,
        height: options?.height,
        crop: options?.crop || 'fill',
        quality: options?.quality || 'auto',
        fetch_format: options?.format || 'auto',
      },
    ],
  });
}

/**
 * Get avatar URL with transformations
 * @param publicId - The public ID of the avatar
 * @param size - Size of the avatar (default: 200)
 */
export function getAvatarUrl(publicId: string, size: number = 200): string {
  return cloudinary.url(publicId, {
    secure: true,
    transformation: [
      {
        width: size,
        height: size,
        crop: 'fill',
        gravity: 'face',
        quality: 'auto',
        fetch_format: 'auto',
      },
    ],
  });
}

/**
 * Get course image URL with transformations
 * @param publicId - The public ID of the course image
 * @param width - Width of the image (default: 800)
 */
export function getCourseImageUrl(publicId: string, width: number = 800): string {
  const height = Math.round(width * (9 / 16)); // 16:9 aspect ratio
  
  return cloudinary.url(publicId, {
    secure: true,
    transformation: [
      {
        width,
        height,
        crop: 'fill',
        quality: 'auto',
        fetch_format: 'auto',
      },
    ],
  });
}

/**
 * Check if Cloudinary is properly configured
 */
export function isCloudinaryConfigured(): boolean {
  return !!(
    env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET
  );
}

/**
 * Test Cloudinary connection
 */
export async function testCloudinaryConnection(): Promise<boolean> {
  if (!isCloudinaryConfigured()) {
    logger.warn('[Cloudinary] Not configured - missing credentials');
    return false;
  }

  try {
    const result = await cloudinary.api.ping();
    logger.info('[Cloudinary] Connection successful', { status: result.status });
    return result.status === 'ok';
  } catch (error) {
    logger.error('[Cloudinary] Connection failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return false;
  }
}

export { cloudinary };

/**
 * Course Service
 * Handles course management operations
 */

import { db } from '../config/db';
import { courses, courseLessons, courseSubmodules, courseResources, batches, enrollments, reviews } from '../db/schema';
import type { Course, NewCourse, CourseStatus, CourseType, CourseLevel } from '../db/schema/courses';
import { eq, and, or, ilike, desc, asc, sql, count, isNull, ne } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { logCourseEvent } from '../utils/auditLog';
import { invalidateCourseCache, getOrSet, deleteFromCache, deleteByPattern, TTL } from '../utils/cache';
import { CACHE_KEYS } from '../config/config';
import { uploadCourseImage, destroyCourseImage } from '../config/cloudinary';

const LOG_PREFIX = '[CourseService]';

export interface CourseFilters {
  search?: string;
  type?: CourseType;
  status?: CourseStatus;
  level?: CourseLevel;
  category?: string;
  isFeatured?: boolean;
  isDeleted?: boolean;
  instructorId?: string;
  minPrice?: number;
  maxPrice?: number;
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateCourseData {
  title: string;
  slug?: string;
  subtitle?: string;
  description?: string;
  shortDescription?: string;
  type: CourseType;
  price: string;
  originalPrice?: string;
  currency?: string;
  coverImageUrl?: string;
  thumbnailUrl?: string;
  previewVideoUrl?: string;
  category?: string;
  subcategory?: string;
  level?: CourseLevel;
  tags?: string[];
  learningObjectives?: string[];
  prerequisites?: string[];
  skillsGained?: string[];
  targetAudience?: string;
  instructorId?: string;
  instructorName?: string;
  instructorBio?: string;
  instructorAvatarUrl?: string;
  languageId?: string;
  certificateOffered?: boolean;
  metaTitle?: string;
  metaDescription?: string;
}

export interface UpdateCourseData extends Partial<CreateCourseData> {
  status?: CourseStatus;
  isFeatured?: boolean;
  platformSharePercent?: number;
  instructorSharePercent?: number;
}

/**
 * Generate slug from title
 */
function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

/**
 * Get all courses with pagination and filters
 */
export async function getCourses(
  filters: CourseFilters,
  pagination: PaginationParams
): Promise<{ courses: Course[]; total: number }> {
  try {
    // Create cache key based on filters and pagination
    const cacheKey = `courses:${JSON.stringify(filters)}:${JSON.stringify(pagination)}`;

    return await getOrSet(
      CACHE_KEYS.COURSE,
      cacheKey,
      async () => {
        const { page, limit, sortBy = 'createdAt', sortOrder = 'desc' } = pagination;
        const offset = (page - 1) * limit;

        // Build where conditions
        const conditions = [];

        // Default: exclude deleted courses
        if (filters.isDeleted !== true) {
          conditions.push(eq(courses.isDeleted, false));
        }

        if (filters.search) {
          conditions.push(
            or(
              ilike(courses.title, `%${filters.search}%`),
              ilike(courses.description, `%${filters.search}%`),
              ilike(courses.category, `%${filters.search}%`)
            )
          );
        }

        if (filters.type) {
          conditions.push(eq(courses.type, filters.type));
        }

        if (filters.status) {
          conditions.push(eq(courses.status, filters.status));
        }

        if (filters.level) {
          conditions.push(eq(courses.level, filters.level));
        }

        if (filters.category) {
          conditions.push(eq(courses.category, filters.category));
        }

        if (filters.isFeatured !== undefined) {
          conditions.push(eq(courses.isFeatured, filters.isFeatured));
        }

        if (filters.instructorId) {
          conditions.push(eq(courses.instructorId, filters.instructorId));
        }

        const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

        // Get total count
        const [countResult] = await db
          .select({ count: count() })
          .from(courses)
          .where(whereClause);

        const total = countResult?.count || 0;

        // Get courses with pagination
        const orderColumn = sortBy === 'title' ? courses.title :
                           sortBy === 'price' ? courses.price :
                           sortBy === 'totalEnrollments' ? courses.totalEnrollments :
                           sortBy === 'averageRating' ? courses.averageRating :
                           courses.createdAt;

        const orderDirection = sortOrder === 'asc' ? asc : desc;

        const result = await db
          .select()
          .from(courses)
          .where(whereClause)
          .orderBy(orderDirection(orderColumn))
          .limit(limit)
          .offset(offset);

        return { courses: result, total };
      },
      TTL.LONG // Cache for longer since course listings don't change frequently
    );
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get courses error`, { error, filters });
    throw error;
  }
}

/**
 * Get published courses (for public view)
 */
export async function getPublishedCourses(
  filters: Omit<CourseFilters, 'status' | 'isDeleted'>,
  pagination: PaginationParams
): Promise<{ courses: Course[]; total: number }> {
  // Create cache key for published courses
  const cacheKey = `published:${JSON.stringify(filters)}:${JSON.stringify(pagination)}`;

  return await getOrSet(
    CACHE_KEYS.COURSE,
    cacheKey,
    async () => {
      return getCourses(
        { ...filters, status: 'published', isDeleted: false },
        pagination
      );
    },
    TTL.LONG
  );
}

/**
 * Get course by ID
 */
export async function getCourseById(courseId: string): Promise<Course | null> {
  try {
    return await getOrSet(
      CACHE_KEYS.COURSE,
      courseId,
      async () => {
        const [course] = await db
          .select()
          .from(courses)
          .where(eq(courses.id, courseId))
          .limit(1);

        return course || null;
      },
      3600 // 1 hour cache
    );
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get course by ID error`, { error, courseId });
    throw error;
  }
}

/**
 * Get course by slug
 */
export async function getCourseBySlug(slug: string): Promise<Course | null> {
  try {
    const [course] = await db
      .select()
      .from(courses)
      .where(and(eq(courses.slug, slug), eq(courses.isDeleted, false)))
      .limit(1);

    return course || null;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get course by slug error`, { error, slug });
    throw error;
  }
}

/**
 * Get course with full details (lessons, submodules, resources)
 */
export async function getCourseWithDetails(courseId: string): Promise<{
  course: Course;
  lessons: any[];
  batches: any[];
  stats: {
    enrollmentsCount: number;
    reviewsCount: number;
    averageRating: number;
  };
} | null> {
  try {
    const course = await getCourseById(courseId);
    if (!course) return null;

    // Get lessons with submodules
    const lessonsData = await db
      .select()
      .from(courseLessons)
      .where(eq(courseLessons.courseId, courseId))
      .orderBy(asc(courseLessons.sortOrder));

    // Get submodules for each lesson
    const lessonsWithSubmodules = await Promise.all(
      lessonsData.map(async (lesson) => {
        const submodules = await db
          .select()
          .from(courseSubmodules)
          .where(eq(courseSubmodules.lessonId, lesson.id))
          .orderBy(asc(courseSubmodules.sortOrder));

        return { ...lesson, submodules };
      })
    );

    // Get batches (for live courses)
    const batchesData = await db
      .select()
      .from(batches)
      .where(eq(batches.courseId, courseId))
      .orderBy(asc(batches.startDate));

    // Get stats
    const [enrollmentsCount] = await db
      .select({ count: count() })
      .from(enrollments)
      .where(eq(enrollments.courseId, courseId));

    const [reviewsStats] = await db
      .select({
        count: count(),
        avgRating: sql<number>`AVG(${reviews.rating})`,
      })
      .from(reviews)
      .where(and(eq(reviews.courseId, courseId), isNull(reviews.parentId)));

    return {
      course,
      lessons: lessonsWithSubmodules,
      batches: batchesData,
      stats: {
        enrollmentsCount: enrollmentsCount?.count || 0,
        reviewsCount: reviewsStats?.count || 0,
        averageRating: reviewsStats?.avgRating || 0,
      },
    };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get course with details error`, { error, courseId });
    throw error;
  }
}

/**
 * Create course
 */
export async function createCourse(
  data: CreateCourseData,
  creatorId: string,
  actor: { userId: string; email: string; role: string }
): Promise<Course> {
  try {
    // Generate slug if not provided
    const slug = data.slug || generateSlug(data.title);

    // Check for duplicate slug
    const [existingCourse] = await db
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.slug, slug))
      .limit(1);

    if (existingCourse) {
      throw new Error('A course with this slug already exists');
    }

    const [newCourse] = await db
      .insert(courses)
      .values({
        ...data,
        slug,
        tags: data.tags || null,
        learningObjectives: data.learningObjectives || null,
        prerequisites: data.prerequisites || null,
        skillsGained: data.skillsGained || null,
        status: 'draft',
        createdBy: creatorId,
        instructorId: data.instructorId || creatorId,
      })
      .returning();

    // Log event
    if (!newCourse) {
      throw new Error('Failed to create course');
    }
    
    await logCourseEvent('course_created', newCourse.id, actor, {
      newData: { title: data.title, type: data.type },
    });

    // Invalidate courses list cache
    await deleteByPattern(`${CACHE_KEYS.COURSES_LIST}:*`);

    logger.info(`${LOG_PREFIX} Course created`, { courseId: newCourse.id, title: data.title });
    return newCourse;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Create course error`, { error });
    throw error;
  }
}

/**
 * Update course
 */
export async function updateCourse(
  courseId: string,
  data: UpdateCourseData,
  actor: { userId: string; email: string; role: string }
): Promise<Course | null> {
  try {
    // Get existing course for audit
    const [existingCourse] = await db
      .select()
      .from(courses)
      .where(eq(courses.id, courseId))
      .limit(1);

    if (!existingCourse) {
      return null;
    }

    // If slug is being updated, check for duplicates
    if (data.slug && data.slug !== existingCourse.slug) {
      const [duplicateSlug] = await db
        .select({ id: courses.id })
        .from(courses)
        .where(and(eq(courses.slug, data.slug), ne(courses.id, courseId)))
        .limit(1);

      if (duplicateSlug) {
        throw new Error('A course with this slug already exists');
      }
    }

    const [updatedCourse] = await db
      .update(courses)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(courses.id, courseId))
      .returning();

    // Invalidate cache
    await invalidateCourseCache(courseId);

    // Log event
    await logCourseEvent('course_updated', courseId, actor, {
      previousData: { title: existingCourse.title, status: existingCourse.status },
      newData: data as Record<string, unknown>,
    });

    logger.info(`${LOG_PREFIX} Course updated`, { courseId });
    return updatedCourse ?? null;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update course error`, { error, courseId });
    throw error;
  }
}

/**
 * Publish/unpublish course
 */
export async function publishCourse(
  courseId: string,
  publish: boolean,
  actor: { userId: string; email: string; role: string }
): Promise<Course | null> {
  try {
    const status: CourseStatus = publish ? 'published' : 'draft';
    const publishedAt = publish ? new Date() : null;

    const [updatedCourse] = await db
      .update(courses)
      .set({
        status,
        publishedAt,
        updatedAt: new Date(),
      })
      .where(eq(courses.id, courseId))
      .returning();

    if (!updatedCourse) {
      return null;
    }

    // Invalidate cache
    await invalidateCourseCache(courseId);

    // Log event
    const action = publish ? 'course_published' : 'course_unpublished';
    await logCourseEvent(action, courseId, actor, {});

    logger.info(`${LOG_PREFIX} Course ${publish ? 'published' : 'unpublished'}`, { courseId });
    return updatedCourse;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Publish course error`, { error, courseId });
    throw error;
  }
}

/**
 * Feature/unfeature course
 */
export async function featureCourse(
  courseId: string,
  featured: boolean,
  actor: { userId: string; email: string; role: string }
): Promise<Course | null> {
  try {
    const [updatedCourse] = await db
      .update(courses)
      .set({
        isFeatured: featured,
        updatedAt: new Date(),
      })
      .where(eq(courses.id, courseId))
      .returning();

    if (!updatedCourse) {
      return null;
    }

    // Invalidate cache
    await invalidateCourseCache(courseId);

    logger.info(`${LOG_PREFIX} Course ${featured ? 'featured' : 'unfeatured'}`, { courseId });
    return updatedCourse;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Feature course error`, { error, courseId });
    throw error;
  }
}

/**
 * Delete course (soft delete)
 */
export async function deleteCourse(
  courseId: string,
  actor: { userId: string; email: string; role: string }
): Promise<boolean> {
  try {
    const [deletedCourse] = await db
      .update(courses)
      .set({
        isDeleted: true,
        deletedAt: new Date(),
        deletedBy: actor.userId,
        status: 'archived',
        updatedAt: new Date(),
      })
      .where(eq(courses.id, courseId))
      .returning({ id: courses.id });

    if (!deletedCourse) {
      return false;
    }

    // Invalidate cache
    await invalidateCourseCache(courseId);

    // Log event
    await logCourseEvent('course_deleted', courseId, actor, {});

    logger.info(`${LOG_PREFIX} Course deleted`, { courseId, by: actor.userId });
    return true;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete course error`, { error, courseId });
    throw error;
  }
}

/**
 * Get course categories
 */
export async function getCategories(): Promise<string[]> {
  try {
    const result = await db
      .selectDistinct({ category: courses.category })
      .from(courses)
      .where(and(eq(courses.isDeleted, false), eq(courses.status, 'published')));

    return result.map((r) => r.category).filter((c): c is string => c !== null);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get categories error`, { error });
    throw error;
  }
}

/**
 * Update course image
 */
export async function updateCourseImage(
  courseId: string,
  file: Express.Multer.File,
  imageType: 'cover' | 'thumbnail'
): Promise<{ url: string } | null> {
  try {
    // Get existing course
    const [course] = await db
      .select({ coverImageUrl: courses.coverImageUrl, thumbnailUrl: courses.thumbnailUrl })
      .from(courses)
      .where(eq(courses.id, courseId))
      .limit(1);

    if (!course) {
      return null;
    }

    // Delete old image if exists
    const oldUrl = imageType === 'cover' ? course.coverImageUrl : course.thumbnailUrl;
    if (oldUrl) {
      await destroyCourseImage(courseId);
    }

    // Upload new image
    const result = await uploadCourseImage(file.buffer, courseId);
    
    if (!result.success || !result.secureUrl) {
      throw new Error('Failed to upload course image');
    }
    
    const url = result.secureUrl;

    // Update course
    const updateData = imageType === 'cover'
      ? { coverImageUrl: url }
      : { thumbnailUrl: url };

    await db
      .update(courses)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(courses.id, courseId));

    // Invalidate cache
    await invalidateCourseCache(courseId);

    logger.info(`${LOG_PREFIX} Course ${imageType} image updated`, { courseId });
    return { url };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update course image error`, { error, courseId });
    throw error;
  }
}

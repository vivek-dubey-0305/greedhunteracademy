import {
  pgTable,
  uuid,
  varchar,
  text,
  jsonb,
  decimal,
  timestamp,
  boolean as bool,
  integer,
} from 'drizzle-orm/pg-core';
import { users } from './users';
import { languages } from './languages';

// Type definitions
export type CourseType = 'live' | 'offline' | 'youtube';
export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';
export type CourseStatus = 'draft' | 'pending_review' | 'published' | 'archived';

export const courses = pgTable('courses', {
  id: uuid('id').defaultRandom().primaryKey(),

  // Basic info
  title: varchar('title', { length: 255 }).notNull(),
  slug: varchar('slug', { length: 255 }).unique().notNull(), // URL-friendly identifier
  subtitle: varchar('subtitle', { length: 300 }), // Brief tagline
  description: text('description'), // Rich text detailed description
  shortDescription: varchar('short_description', { length: 500 }),

  // Course type (determines delivery method)
  type: varchar('type', { length: 20 })
    .$type<CourseType>()
    .notNull(),

  // Course status
  status: varchar('status', { length: 20 })
    .$type<CourseStatus>()
    .default('draft')
    .notNull(),

  // Pricing
  price: decimal('price', { precision: 10, scale: 2 }).notNull(),
  originalPrice: decimal('original_price', { precision: 10, scale: 2 }), // For showing discounts
  currency: varchar('currency', { length: 10 }).default('INR').notNull(),

  // Media (Coursera-style cover images)
  coverImageUrl: varchar('cover_image_url', { length: 500 }), // Main banner/cover image
  thumbnailUrl: varchar('thumbnail_url', { length: 500 }), // Card thumbnail
  previewVideoUrl: varchar('preview_video_url', { length: 500 }),

  // Categorization
  category: varchar('category', { length: 100 }),
  subcategory: varchar('subcategory', { length: 100 }),
  level: varchar('level', { length: 20 }).$type<CourseLevel>(),
  tags: jsonb('tags'), // JSON array of strings

  // Coursera-style metadata
  learningObjectives: jsonb('learning_objectives'), // What you'll learn - array of strings
  prerequisites: jsonb('prerequisites'), // Prerequisites - array of strings
  skillsGained: jsonb('skills_gained'), // Skills you'll gain - array of strings
  targetAudience: text('target_audience'), // Who is this course for

  // Instructor info
  instructorId: uuid('instructor_id').references(() => users.id),
  instructorName: varchar('instructor_name', { length: 255 }),
  instructorBio: text('instructor_bio'),
  instructorAvatarUrl: varchar('instructor_avatar_url', { length: 500 }),

  // Course details
  languageId: uuid('language_id').references(() => languages.id),
  certificateOffered: bool('certificate_offered').default(true),
  totalLessons: integer('total_lessons').default(0),
  totalDurationMinutes: integer('total_duration_minutes').default(0),
  totalEnrollments: integer('total_enrollments').default(0),
  averageRating: decimal('average_rating', { precision: 3, scale: 2 }).default('0'),
  totalReviews: integer('total_reviews').default(0),

  // Publishing
  isFeatured: bool('is_featured').default(false).notNull(),
  publishedAt: timestamp('published_at'),

  // Revenue sharing (20% platform, 80% instructor)
  platformSharePercent: integer('platform_share_percent').default(20),
  instructorSharePercent: integer('instructor_share_percent').default(80),

  // Soft delete for audit compliance
  isDeleted: bool('is_deleted').default(false).notNull(),
  deletedAt: timestamp('deleted_at'),
  deletedBy: uuid('deleted_by').references(() => users.id),

  // Admin control
  createdBy: uuid('created_by').references(() => users.id),

  // SEO
  metaTitle: varchar('meta_title', { length: 255 }),
  metaDescription: varchar('meta_description', { length: 500 }),

  // Timestamps
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type Course = typeof courses.$inferSelect;
export type NewCourse = typeof courses.$inferInsert;

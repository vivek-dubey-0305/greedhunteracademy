import { relations } from 'drizzle-orm';
import {
  users,
  courses,
  courseResources,
  batches,
  enrollments,
  payments,
  coupons,
  communityPosts,
  communityComments,
  announcements,
  notifications,
  tickets,
  ticketMessages,
  auditLogs,
  refreshTokens,
  languages,
  userProgress,
  reviews,
  certificates,
  quizzes,
  quizQuestions,
  quizAttempts,
  quizResults,
  liveQuizSessions,
  assignments,
  assignmentSubmissions,
  courseSubmodules,
  courseLessons,
} from './schema/index';

// ==========================================
// Users Relations
// ==========================================
export const usersRelations = relations(users, ({ many }) => ({
  // Courses created (for admins)
  createdCourses: many(courses),

  // Enrollments
  enrollments: many(enrollments),

  // Payments
  payments: many(payments),

  // Community
  communityPosts: many(communityPosts),
  communityComments: many(communityComments),

  // Announcements (for admins)
  announcements: many(announcements),

  // Notifications
  notifications: many(notifications),

  // Support
  tickets: many(tickets),
  ticketMessages: many(ticketMessages),

  // Audit
  auditLogs: many(auditLogs),

  // Quiz system
  createdQuizzes: many(quizzes),
  quizAttempts: many(quizAttempts),
  quizResults: many(quizResults),
  hostedQuizSessions: many(liveQuizSessions),

  // Assignments
  createdAssignments: many(assignments),
  assignmentSubmissions: many(assignmentSubmissions),

  // Sessions
  refreshTokens: many(refreshTokens),

  // Reviews
  reviews: many(reviews),

  // Certificates
  certificates: many(certificates),
}));

// ==========================================
// Courses Relations
// ==========================================
export const coursesRelations = relations(courses, ({ one, many }) => ({
  // Creator
  creator: one(users, {
    fields: [courses.createdBy],
    references: [users.id],
  }),

  // Language
  language: one(languages, {
    fields: [courses.languageId],
    references: [languages.id],
  }),

  // Resources (videos, downloads, etc.)
  resources: many(courseResources),

  // Batches (for live courses)
  batches: many(batches),

  // Enrollments
  enrollments: many(enrollments),

  // Payments
  payments: many(payments),

  // Community posts
  communityPosts: many(communityPosts),

  // Quizzes
  quizzes: many(quizzes),

  // Assignments
  assignments: many(assignments),

  // Announcements
  announcements: many(announcements),

  // Coupons
  coupons: many(coupons),

  // Reviews
  reviews: many(reviews),

  // Certificates
  certificates: many(certificates),
}));

// ==========================================
// Course Resources Relations
// ==========================================
export const courseResourcesRelations = relations(courseResources, ({ one }) => ({
  course: one(courses, {
    fields: [courseResources.courseId],
    references: [courses.id],
  }),
  lesson: one(courseLessons, {
    fields: [courseResources.lessonId],
    references: [courseLessons.id],
  }),
}));

// ==========================================
// Batches Relations
// ==========================================
export const batchesRelations = relations(batches, ({ one, many }) => ({
  // Parent course
  course: one(courses, {
    fields: [batches.courseId],
    references: [courses.id],
  }),

  // Instructor
  instructor: one(users, {
    fields: [batches.instructorId],
    references: [users.id],
  }),

  // Enrollments for this batch
  enrollments: many(enrollments),

  // Payments for this batch
  payments: many(payments),

  // Announcements
  announcements: many(announcements),
}));

// ==========================================
// Enrollments Relations
// ==========================================
export const enrollmentsRelations = relations(enrollments, ({ one, many }) => ({
  // Student
  user: one(users, {
    fields: [enrollments.userId],
    references: [users.id],
  }),

  // Course
  course: one(courses, {
    fields: [enrollments.courseId],
    references: [courses.id],
  }),

  // Batch (for live courses)
  batch: one(batches, {
    fields: [enrollments.batchId],
    references: [batches.id],
  }),

  // Associated payment
  payment: one(payments, {
    fields: [enrollments.paymentId],
    references: [payments.id],
  }),

  // Progress tracking
  progress: many(userProgress),
}));

// ==========================================
// Payments Relations
// ==========================================
export const paymentsRelations = relations(payments, ({ one, many }) => ({
  // Payer
  user: one(users, {
    fields: [payments.userId],
    references: [users.id],
  }),

  // Course purchased
  course: one(courses, {
    fields: [payments.courseId],
    references: [courses.id],
  }),

  // Batch (for live courses)
  batch: one(batches, {
    fields: [payments.batchId],
    references: [batches.id],
  }),

  // Enrollments created from this payment
  enrollments: many(enrollments),
}));

// ==========================================
// Coupons Relations
// ==========================================
export const couponsRelations = relations(coupons, ({ one }) => ({
  // Course (if course-specific)
  course: one(courses, {
    fields: [coupons.courseId],
    references: [courses.id],
  }),
}));

// ==========================================
// Languages Relations
// ==========================================
export const languagesRelations = relations(languages, ({ many }) => ({
  courses: many(courses),
}));

// ==========================================
// User Progress Relations
// ==========================================
export const userProgressRelations = relations(userProgress, ({ one }) => ({
  enrollment: one(enrollments, {
    fields: [userProgress.enrollmentId],
    references: [enrollments.id],
  }),
  submodule: one(courseSubmodules, {
    fields: [userProgress.submoduleId],
    references: [courseSubmodules.id],
  }),
}));

// ==========================================
// Reviews Relations
// ==========================================
export const reviewsRelations = relations(reviews, ({ one, many }) => ({
  user: one(users, {
    fields: [reviews.userId],
    references: [users.id],
  }),
  course: one(courses, {
    fields: [reviews.courseId],
    references: [courses.id],
  }),
  parent: one(reviews, {
    fields: [reviews.parentId],
    references: [reviews.id],
    relationName: 'reviewReplies',
  }),
  replies: many(reviews, {
    relationName: 'reviewReplies',
  }),
}));

// ==========================================
// Certificates Relations
// ==========================================
export const certificatesRelations = relations(certificates, ({ one }) => ({
  user: one(users, {
    fields: [certificates.userId],
    references: [users.id],
  }),
  course: one(courses, {
    fields: [certificates.courseId],
    references: [courses.id],
  }),
}));

// ==========================================
// Community Posts Relations
// ==========================================
export const communityPostsRelations = relations(communityPosts, ({ one, many }) => ({
  // Author
  user: one(users, {
    fields: [communityPosts.userId],
    references: [users.id],
  }),

  // Course context (optional)
  course: one(courses, {
    fields: [communityPosts.courseId],
    references: [courses.id],
  }),

  // Comments
  comments: many(communityComments),
}));

// ==========================================
// Community Comments Relations
// ==========================================
export const communityCommentsRelations = relations(communityComments, ({ one, many }) => ({
  // Parent post
  post: one(communityPosts, {
    fields: [communityComments.postId],
    references: [communityPosts.id],
  }),

  // Author
  user: one(users, {
    fields: [communityComments.userId],
    references: [users.id],
  }),

  // Parent comment (for nested replies) - self-referential
  parent: one(communityComments, {
    fields: [communityComments.parentId],
    references: [communityComments.id],
    relationName: 'commentReplies',
  }),

  // Child replies
  replies: many(communityComments, {
    relationName: 'commentReplies',
  }),
}));

// ==========================================
// Announcements Relations
// ==========================================
export const announcementsRelations = relations(announcements, ({ one }) => ({
  // Admin who created
  admin: one(users, {
    fields: [announcements.adminId],
    references: [users.id],
  }),

  // Target course (optional)
  course: one(courses, {
    fields: [announcements.courseId],
    references: [courses.id],
  }),

  // Target batch (optional)
  batch: one(batches, {
    fields: [announcements.batchId],
    references: [batches.id],
  }),
}));

// ==========================================
// Notifications Relations
// ==========================================
export const notificationsRelations = relations(notifications, ({ one }) => ({
  // Recipient
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
}));

// ==========================================
// Notification Templates Relations
// ==========================================
// No foreign key relations - standalone lookup table

// ==========================================
// Tickets Relations
// ==========================================
export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  // User who created the ticket
  user: one(users, {
    fields: [tickets.userId],
    references: [users.id],
    relationName: 'ticketCreator',
  }),

  // Admin assigned
  assignee: one(users, {
    fields: [tickets.assignedTo],
    references: [users.id],
    relationName: 'ticketAssignee',
  }),

  // Messages in this ticket
  messages: many(ticketMessages),
}));

// ==========================================
// Ticket Messages Relations
// ==========================================
export const ticketMessagesRelations = relations(ticketMessages, ({ one }) => ({
  // Parent ticket
  ticket: one(tickets, {
    fields: [ticketMessages.ticketId],
    references: [tickets.id],
  }),

  // Message sender
  user: one(users, {
    fields: [ticketMessages.userId],
    references: [users.id],
  }),
}));

// ==========================================
// Audit Logs Relations
// ==========================================
export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  // Actor (may be null if user deleted)
  user: one(users, {
    fields: [auditLogs.userId],
    references: [users.id],
  }),
}));

// ==========================================
// Refresh Tokens Relations
// ==========================================
export const refreshTokensRelations = relations(refreshTokens, ({ one }) => ({
  // Token owner
  user: one(users, {
    fields: [refreshTokens.userId],
    references: [users.id],
  }),

  // Token rotation chain (self-reference)
  rotatedFrom: one(refreshTokens, {
    fields: [refreshTokens.rotatedFromTokenId],
    references: [refreshTokens.id],
  }),
}));

// ==========================================
// Quizzes Relations
// ==========================================
export const quizzesRelations = relations(quizzes, ({ one, many }) => ({
  // Creator
  creator: one(users, {
    fields: [quizzes.createdBy],
    references: [users.id],
  }),

  // Course (null for global quizzes)
  course: one(courses, {
    fields: [quizzes.courseId],
    references: [courses.id],
  }),

  // Questions
  questions: many(quizQuestions),

  // Attempts
  attempts: many(quizAttempts),

  // Results
  results: many(quizResults),

  // Live sessions
  liveSessions: many(liveQuizSessions),
}));

// ==========================================
// Quiz Questions Relations
// ==========================================
export const quizQuestionsRelations = relations(quizQuestions, ({ one }) => ({
  // Quiz
  quiz: one(quizzes, {
    fields: [quizQuestions.quizId],
    references: [quizzes.id],
  }),
}));

// ==========================================
// Quiz Attempts Relations
// ==========================================
export const quizAttemptsRelations = relations(quizAttempts, ({ one }) => ({
  // Quiz
  quiz: one(quizzes, {
    fields: [quizAttempts.quizId],
    references: [quizzes.id],
  }),

  // User
  user: one(users, {
    fields: [quizAttempts.userId],
    references: [users.id],
  }),

  // Result
  result: one(quizResults, {
    fields: [quizAttempts.id],
    references: [quizResults.attemptId],
  }),
}));

// ==========================================
// Quiz Results Relations
// ==========================================
export const quizResultsRelations = relations(quizResults, ({ one }) => ({
  // Quiz
  quiz: one(quizzes, {
    fields: [quizResults.quizId],
    references: [quizzes.id],
  }),

  // User
  user: one(users, {
    fields: [quizResults.userId],
    references: [users.id],
  }),

  // Attempt
  attempt: one(quizAttempts, {
    fields: [quizResults.attemptId],
    references: [quizAttempts.id],
  }),
}));

// ==========================================
// Live Quiz Sessions Relations
// ==========================================
export const liveQuizSessionsRelations = relations(liveQuizSessions, ({ one }) => ({
  // Quiz
  quiz: one(quizzes, {
    fields: [liveQuizSessions.quizId],
    references: [quizzes.id],
  }),

  // Host
  host: one(users, {
    fields: [liveQuizSessions.hostId],
    references: [users.id],
  }),
}));

// ==========================================
// Assignments Relations
// ==========================================
export const assignmentsRelations = relations(assignments, ({ one, many }) => ({
  // Course
  course: one(courses, {
    fields: [assignments.courseId],
    references: [courses.id],
  }),

  // Creator
  creator: one(users, {
    fields: [assignments.createdBy],
    references: [users.id],
  }),

  // Submissions
  submissions: many(assignmentSubmissions),
}));

// ==========================================
// Assignment Submissions Relations
// ==========================================
export const assignmentSubmissionsRelations = relations(assignmentSubmissions, ({ one }) => ({
  // Assignment
  assignment: one(assignments, {
    fields: [assignmentSubmissions.assignmentId],
    references: [assignments.id],
  }),

  // User (submitter)
  user: one(users, {
    fields: [assignmentSubmissions.userId],
    references: [users.id],
  }),

  // Grader
  grader: one(users, {
    fields: [assignmentSubmissions.gradedBy],
    references: [users.id],
  }),
}));

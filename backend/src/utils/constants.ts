// User roles
export const USER_ROLES = {
  STUDENT: 'student',
  INSTRUCTOR: 'instructor',
  ADMIN: 'admin',
} as const;

export type UserRole = typeof USER_ROLES[keyof typeof USER_ROLES];

// Course types
export const COURSE_TYPES = {
  LIVE: 'live',
  OFFLINE: 'offline',
  YOUTUBE: 'youtube',
} as const;

export type CourseType = typeof COURSE_TYPES[keyof typeof COURSE_TYPES];

// Payment statuses
export const PAYMENT_STATUSES = {
  CREATED: 'created',
  SUCCESS: 'success',
  FAILED: 'failed',
  REFUNDED: 'refunded',
} as const;

export type PaymentStatus = typeof PAYMENT_STATUSES[keyof typeof PAYMENT_STATUSES];

// Ticket statuses
export const TICKET_STATUSES = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  CLOSED: 'closed',
} as const;

export type TicketStatus = typeof TICKET_STATUSES[keyof typeof TICKET_STATUSES];

// Batch limits
export const BATCH_LIMITS = {
  MAX_SEATS: 95,
  MIN_SEATS: 1,
} as const;

// Convenience export for max seats
export const BATCH_MAX_SEATS = BATCH_LIMITS.MAX_SEATS;

// JWT constants
export const JWT_CONSTANTS = {
  ACCESS_TOKEN_EXPIRY: '15m',
  REFRESH_TOKEN_EXPIRY: '7d',
} as const;

// Rate limiting
export const RATE_LIMITS = {
  GENERAL: 100, // requests per 15 minutes
  AUTH: 50, // auth requests per 15 minutes
  PAYMENT: 10, // payment requests per 15 minutes
} as const;

// Socket events
export const SOCKET_EVENTS = {
  // User events
  JOIN_USER: 'join_user',
  JOIN_COURSE: 'join_course',

  // Community events
  NEW_POST: 'new_post',
  NEW_COMMENT: 'new_comment',

  // Admin events
  ANNOUNCEMENT: 'announcement',
  CLASS_REMINDER: 'class_reminder',

  // Ticket events
  TICKET_UPDATE: 'ticket_update',

  // Live Quiz events (for real-time quiz functionality)
  QUIZ_JOIN: 'quiz:join',
  QUIZ_LEAVE: 'quiz:leave',
  QUIZ_START: 'quiz:start',
  QUIZ_END: 'quiz:end',
  QUIZ_QUESTION: 'quiz:question',
  QUIZ_ANSWER: 'quiz:answer',
  QUIZ_SUBMIT: 'quiz:submit',
  QUIZ_LEADERBOARD: 'quiz:leaderboard',
  QUIZ_RESULTS: 'quiz:results',
  QUIZ_TIME_UPDATE: 'quiz:time_update',
  QUIZ_PARTICIPANT_UPDATE: 'quiz:participant_update',
  QUIZ_NEXT_QUESTION: 'quiz:next_question',
  QUIZ_SESSION_END: 'quiz:session_end',

  // Assignment events
  ASSIGNMENT_SUBMITTED: 'assignment:submitted',
  ASSIGNMENT_GRADED: 'assignment:graded',
  ASSIGNMENT_REVIEW_REQUESTED: 'assignment:review_requested',
  ASSIGNMENT_REVIEW_COMPLETED: 'assignment:review_completed',
  ASSIGNMENT_DUE_REMINDER: 'assignment:due_reminder',

  // System events
  PING: 'ping',
  PONG: 'pong',
} as const;

// Error messages
export const ERROR_MESSAGES = {
  UNAUTHORIZED: 'Unauthorized access',
  FORBIDDEN: 'Access forbidden',
  NOT_FOUND: 'Resource not found',
  VALIDATION_ERROR: 'Validation failed',
  INTERNAL_ERROR: 'Internal server error',
  BATCH_FULL: 'Batch is full',
  PAYMENT_FAILED: 'Payment processing failed',
  INVALID_TOKEN: 'Invalid or expired token',
} as const;

// Success messages
export const SUCCESS_MESSAGES = {
  LOGIN_SUCCESS: 'Login successful',
  REGISTER_SUCCESS: 'Registration successful',
  COURSE_CREATED: 'Course created successfully',
  ENROLLMENT_SUCCESS: 'Enrollment successful',
  PAYMENT_SUCCESS: 'Payment processed successfully',
  QUIZ_COMPLETED: 'Quiz completed successfully',
  ASSIGNMENT_SUBMITTED: 'Assignment submitted successfully',
} as const;

// Quiz constants
export const QUIZ_CONSTANTS = {
  MAX_QUESTIONS: 100,
  MAX_TIME_LIMIT: 180, // 3 hours in minutes
  DEFAULT_TIME_PER_QUESTION: 60, // seconds
  LEADERBOARD_SIZE: 10,
  MAX_PARTICIPANTS: 1000,
  MIN_PASSING_SCORE: 40, // percentage
} as const;

// Assignment constants
export const ASSIGNMENT_CONSTANTS = {
  MAX_FILE_SIZE: 50, // MB
  MAX_FILES: 10,
  GRACE_PERIOD_DEFAULT: 7, // days
  LATE_PENALTY_DEFAULT: 10, // percentage
  MAX_TEXT_LENGTH: 50000, // characters
  MAX_CODE_LENGTH: 100000, // characters
  MAX_FEEDBACK_LENGTH: 5000, // characters
  MAX_REVIEW_REQUESTS: 3, // per submission
} as const;

// Quiz types
export const QUIZ_TYPES = {
  GLOBAL: 'global',
  COURSE: 'course',
} as const;

export type QuizType = typeof QUIZ_TYPES[keyof typeof QUIZ_TYPES];

// Quiz modes
export const QUIZ_MODES = {
  PRACTICE: 'practice',
  EXAM: 'exam',
  LIVE: 'live',
  TIMED: 'timed',
} as const;

export type QuizMode = typeof QUIZ_MODES[keyof typeof QUIZ_MODES];

// Quiz difficulties
export const QUIZ_DIFFICULTIES = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
  EXPERT: 'expert',
} as const;

export type QuizDifficulty = typeof QUIZ_DIFFICULTIES[keyof typeof QUIZ_DIFFICULTIES];

// Assignment types
export const ASSIGNMENT_TYPES = {
  TEXT: 'text',
  FILE: 'file',
  BOTH: 'both',
  LINK: 'link',
  CODE: 'code',
} as const;

export type AssignmentType = typeof ASSIGNMENT_TYPES[keyof typeof ASSIGNMENT_TYPES];

// Assignment statuses
export const ASSIGNMENT_STATUSES = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
} as const;

export type AssignmentStatus = typeof ASSIGNMENT_STATUSES[keyof typeof ASSIGNMENT_STATUSES];

// Assignment submission statuses
export const ASSIGNMENT_SUBMISSION_STATUSES = {
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  GRADED: 'graded',
  RETURNED: 'returned',
  LATE: 'late',
  RESUBMITTED: 'resubmitted',
} as const;

export type AssignmentSubmissionStatus = typeof ASSIGNMENT_SUBMISSION_STATUSES[keyof typeof ASSIGNMENT_SUBMISSION_STATUSES];

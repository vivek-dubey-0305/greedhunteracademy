import { Request, Response, NextFunction } from 'express';
import { 
  requireAdmin as requireAdminMiddleware,
  requireInstructor as requireInstructorMiddleware,
  requireAdminOrInstructor as requireAdminOrInstructorMiddleware,
} from './auth.middleware';
import { USER_ROLES } from '../utils/constants';

// Re-export middlewares for convenience
export const requireAdmin = requireAdminMiddleware;
export const requireInstructor = requireInstructorMiddleware;
export const requireAdminOrInstructor = requireAdminOrInstructorMiddleware;

// Admin-only middleware (alias for requireAdmin)
export const adminOnly = requireAdminMiddleware;

// Instructor-only middleware (alias for requireInstructor)
export const instructorOnly = requireInstructorMiddleware;

// Staff middleware (admin or instructor)
export const staffOnly = requireAdminOrInstructorMiddleware;

/**
 * Check if user is admin or the resource owner
 */
export const adminOrResourceOwner = (resourceOwnerId: string) => {
  return function(req: Request, res: Response, next: NextFunction): void {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }

    const isAdmin = req.user.role === USER_ROLES.ADMIN;
    const isOwner = req.user.userId === resourceOwnerId;

    if (!isAdmin && !isOwner) {
      res.status(403).json({ success: false, message: 'Admin or resource owner access required' });
      return;
    }

    next();
  };
};

/**
 * Check if user is staff (admin/instructor) or the resource owner
 */
export const staffOrResourceOwner = (resourceOwnerId: string) => {
  return function(req: Request, res: Response, next: NextFunction): void {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }

    const isStaff = req.user.role === USER_ROLES.ADMIN || req.user.role === USER_ROLES.INSTRUCTOR;
    const isOwner = req.user.userId === resourceOwnerId;

    if (!isStaff && !isOwner) {
      res.status(403).json({ success: false, message: 'Staff or resource owner access required' });
      return;
    }

    next();
  };
};

/**
 * Check if instructor has access to a specific course
 * Instructors can only manage courses they created
 */
export const requireCourseAccess = (courseCreatorId: string) => {
  return function(req: Request, res: Response, next: NextFunction): void {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }

    const isAdmin = req.user.role === USER_ROLES.ADMIN;
    const isCreator = req.user.userId === courseCreatorId;
    const isInstructor = req.user.role === USER_ROLES.INSTRUCTOR;

    // Admins have full access
    if (isAdmin) {
      next();
      return;
    }

    // Instructors can only access their own courses
    if (isInstructor && isCreator) {
      next();
      return;
    }

    res.status(403).json({ 
      success: false, 
      message: 'You do not have permission to access this course' 
    });
  };
};


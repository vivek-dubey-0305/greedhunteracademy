import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, extractTokenFromHeader, JWTPayload } from '../utils/jwt';
import { errorResponse } from '../utils/response';
import { USER_ROLES } from '../utils/constants';

// Extend Express Request interface
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}

// Auth middleware alias for compatibility
export const authMiddleware = authenticate;

// Authenticate user middleware
export function authenticate(req: Request, res: Response, next: NextFunction): void {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (!token) {
      errorResponse(res, 'Access token required', 401);
      return;
    }

    const decoded = verifyAccessToken(token);
    req.user = decoded;

    next();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid token';
    errorResponse(res, message, 401);
  }
}

// Require admin role middleware
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    errorResponse(res, 'Authentication required', 401);
    return;
  }

  if (req.user.role !== USER_ROLES.ADMIN) {
    errorResponse(res, 'Admin access required', 403);
    return;
  }

  next();
}

// Require instructor role middleware
export function requireInstructor(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    errorResponse(res, 'Authentication required', 401);
    return;
  }

  if (req.user.role !== USER_ROLES.INSTRUCTOR && req.user.role !== USER_ROLES.ADMIN) {
    errorResponse(res, 'Instructor access required', 403);
    return;
  }

  next();
}

// Require admin OR instructor role middleware
export function requireAdminOrInstructor(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    errorResponse(res, 'Authentication required', 401);
    return;
  }

  const allowedRoles = [USER_ROLES.ADMIN, USER_ROLES.INSTRUCTOR];
  if (!allowedRoles.includes(req.user.role as typeof USER_ROLES.ADMIN | typeof USER_ROLES.INSTRUCTOR)) {
    errorResponse(res, 'Admin or Instructor access required', 403);
    return;
  }

  next();
}

// Optional authentication (doesn't fail if no token)
export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  try {
    const token = extractTokenFromHeader(req.headers.authorization);

    if (token) {
      const decoded = verifyAccessToken(token);
      req.user = decoded;
    }

    next();
  } catch (_error) {
    // Don't fail, just continue without user
    next();
  }
}

// Check if user owns resource or is admin
export function requireOwnershipOrAdmin(resourceUserId: string) {
  return function(req: Request, res: Response, next: NextFunction): void {
    if (!req.user) {
      errorResponse(res, 'Authentication required', 401);
      return;
    }

    const isOwner = req.user.userId === resourceUserId;
    const isAdmin = req.user.role === USER_ROLES.ADMIN;

    if (!isOwner && !isAdmin) {
      errorResponse(res, 'Access denied', 403);
      return;
    }

    next();
  };
}

// Check if user owns resource OR is admin OR is instructor
export function requireOwnershipOrStaff(resourceUserId: string) {
  return function(req: Request, res: Response, next: NextFunction): void {
    if (!req.user) {
      errorResponse(res, 'Authentication required', 401);
      return;
    }

    const isOwner = req.user.userId === resourceUserId;
    const isStaff = req.user.role === USER_ROLES.ADMIN || req.user.role === USER_ROLES.INSTRUCTOR;

    if (!isOwner && !isStaff) {
      errorResponse(res, 'Access denied', 403);
      return;
    }

    next();
  };
}

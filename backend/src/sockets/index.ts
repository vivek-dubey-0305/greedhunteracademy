/**
 * Socket Handlers Index
 * Central socket event handling and broadcasting utilities
 * 
 * Security Features:
 * - JWT-based authentication middleware
 * - Room access validation
 * - Rate limiting for socket events
 */

import { Server as SocketServer, Socket } from 'socket.io';
import { verifyAccessToken } from '../utils/jwt';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[Sockets]';

// Extend Socket type to include user info
interface AuthenticatedSocket extends Socket {
  user?: {
    userId: string;
    email: string;
    role: string;
  };
  isAuthenticated?: boolean;
}

/**
 * Socket authentication middleware
 * Validates JWT token and attaches user info to socket
 */
function authMiddleware(socket: AuthenticatedSocket, next: (err?: Error) => void): void {
  const token = socket.handshake.auth.token || 
                socket.handshake.headers.authorization?.replace('Bearer ', '');

  socket.isAuthenticated = false;

  if (!token) {
    logger.debug(`${LOG_PREFIX}: Socket connected without token - anonymous mode`);
    return next();
  }

  try {
    const decoded = verifyAccessToken(token);
    socket.user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };
    socket.isAuthenticated = true;
    logger.debug(`${LOG_PREFIX}: Socket authenticated userId=${decoded.userId}`);
    next();
  } catch (error) {
    logger.warn(`${LOG_PREFIX}: Socket auth failed - invalid token`);
    // Allow connection but mark as unauthenticated
    // This allows public features while protecting private ones
    next();
  }
}

/**
 * Rate limiting for socket events
 */
const eventCounts = new Map<string, { count: number; resetAt: number }>();
const MAX_EVENTS_PER_MINUTE = 60;

function checkRateLimit(socketId: string): boolean {
  const now = Date.now();
  const record = eventCounts.get(socketId);

  if (!record || now > record.resetAt) {
    eventCounts.set(socketId, { count: 1, resetAt: now + 60000 });
    return true;
  }

  if (record.count >= MAX_EVENTS_PER_MINUTE) {
    return false;
  }

  record.count++;
  return true;
}

/**
 * Initialize socket handlers with authentication
 */
export function initializeSocketHandlers(io: SocketServer): void {
  logger.info(`${LOG_PREFIX}/initializeSocketHandlers: Setting up handlers`);

  // Apply authentication middleware
  io.use(authMiddleware as any);

  // Connection handler
  io.on('connection', (socket: AuthenticatedSocket) => {
    const user = socket.user;
    const userId = user?.userId;

    logger.info(`${LOG_PREFIX}: Socket connected id=${socket.id} userId=${userId ?? 'anonymous'} authenticated=${socket.isAuthenticated}`);

    // Auto-join user room if authenticated
    if (userId) {
      socket.join(`user:${userId}`);
      logger.debug(`${LOG_PREFIX}: User ${userId} joined personal room`);
    }

    // ==========================================
    // Room Management (with authentication checks)
    // ==========================================

    // Join course room (for enrolled students)
    socket.on('join:course', (courseId: string) => {
      if (!courseId || typeof courseId !== 'string') return;
      if (!checkRateLimit(socket.id)) {
        socket.emit('error', { message: 'Rate limit exceeded' });
        return;
      }
      
      socket.join(`course:${courseId}`);
      logger.debug(`${LOG_PREFIX}: Socket ${socket.id} joined course:${courseId}`);
    });

    // Leave course room
    socket.on('leave:course', (courseId: string) => {
      if (!courseId || typeof courseId !== 'string') return;
      socket.leave(`course:${courseId}`);
      logger.debug(`${LOG_PREFIX}: Socket ${socket.id} left course:${courseId}`);
    });

    // Join batch room (for live class participants) - requires authentication
    socket.on('join:batch', (batchId: string) => {
      if (!batchId || typeof batchId !== 'string') return;
      if (!socket.isAuthenticated) {
        socket.emit('error', { message: 'Authentication required to join batch' });
        return;
      }
      if (!checkRateLimit(socket.id)) {
        socket.emit('error', { message: 'Rate limit exceeded' });
        return;
      }
      
      socket.join(`batch:${batchId}`);
      logger.debug(`${LOG_PREFIX}: Socket ${socket.id} joined batch:${batchId}`);
    });

    // Leave batch room
    socket.on('leave:batch', (batchId: string) => {
      if (!batchId || typeof batchId !== 'string') return;
      socket.leave(`batch:${batchId}`);
      logger.debug(`${LOG_PREFIX}: Socket ${socket.id} left batch:${batchId}`);
    });

    // Join community post room (for real-time comments)
    socket.on('join:post', (postId: string) => {
      if (!postId || typeof postId !== 'string') return;
      if (!checkRateLimit(socket.id)) {
        socket.emit('error', { message: 'Rate limit exceeded' });
        return;
      }
      
      socket.join(`post:${postId}`);
      logger.debug(`${LOG_PREFIX}: Socket ${socket.id} joined post:${postId}`);
    });

    // Leave post room
    socket.on('leave:post', (postId: string) => {
      if (!postId || typeof postId !== 'string') return;
      socket.leave(`post:${postId}`);
    });

    // ==========================================
    // Typing Indicators (Community) - requires authentication
    // ==========================================

    socket.on('typing:start', (data: { postId?: string; ticketId?: string }) => {
      if (!socket.isAuthenticated || !userId) {
        socket.emit('error', { message: 'Authentication required' });
        return;
      }
      if (!checkRateLimit(socket.id)) return;

      if (data.postId && typeof data.postId === 'string') {
        socket.to(`post:${data.postId}`).emit('user:typing', {
          userId,
          postId: data.postId,
        });
      }

      if (data.ticketId && typeof data.ticketId === 'string') {
        socket.to(`ticket:${data.ticketId}`).emit('user:typing', {
          userId,
          ticketId: data.ticketId,
        });
      }
    });

    socket.on('typing:stop', (data: { postId?: string; ticketId?: string }) => {
      if (!socket.isAuthenticated || !userId) return;

      if (data.postId && typeof data.postId === 'string') {
        socket.to(`post:${data.postId}`).emit('user:stopped_typing', {
          userId,
          postId: data.postId,
        });
      }

      if (data.ticketId && typeof data.ticketId === 'string') {
        socket.to(`ticket:${data.ticketId}`).emit('user:stopped_typing', {
          userId,
          ticketId: data.ticketId,
        });
      }
    });

    // ==========================================
    // Presence
    // ==========================================

    socket.on('presence:online', () => {
      if (!socket.isAuthenticated || !userId) return;
      // Could broadcast to friends/admins
      logger.debug(`${LOG_PREFIX}: User ${userId} is online`);
    });

    // ==========================================
    // Heartbeat
    // ==========================================

    socket.on('ping', () => {
      socket.emit('pong', { timestamp: Date.now() });
    });

    // ==========================================
    // Disconnection
    // ==========================================

    socket.on('disconnect', (reason) => {
      logger.info(`${LOG_PREFIX}: Socket disconnected id=${socket.id} reason=${reason}`);
    });
  });
}

// ==========================================
// Broadcast Utilities
// ==========================================

import { io } from '../config/socket';

/**
 * Send notification to specific user
 */
export function sendToUser(userId: string, event: string, data: unknown): void {
  if (!io) {
    logger.warn(`${LOG_PREFIX}/sendToUser: Socket.IO not initialized`);
    return;
  }
  io.to(`user:${userId}`).emit(event, data);
}

/**
 * Broadcast to course room
 */
export function sendToCourse(courseId: string, event: string, data: unknown): void {
  if (!io) return;
  io.to(`course:${courseId}`).emit(event, data);
}

/**
 * Broadcast to batch room
 */
export function sendToBatch(batchId: string, event: string, data: unknown): void {
  if (!io) return;
  io.to(`batch:${batchId}`).emit(event, data);
}

/**
 * Broadcast to post room (comments)
 */
export function sendToPost(postId: string, event: string, data: unknown): void {
  if (!io) return;
  io.to(`post:${postId}`).emit(event, data);
}

/**
 * Broadcast to all connected clients
 */
export function broadcastAll(event: string, data: unknown): void {
  if (!io) return;
  io.emit(event, data);
}

/**
 * Broadcast to all admin users
 */
export function sendToAdmins(event: string, data: unknown): void {
  if (!io) return;
  io.to('admins').emit(event, data);
}

// ==========================================
// Event Types (for frontend reference)
// ==========================================
export const SOCKET_EVENTS = {
  // Notifications
  NOTIFICATION_NEW: 'notification:new',
  NOTIFICATION_COUNT: 'notification:count',

  // Announcements
  ANNOUNCEMENT_NEW: 'announcement:new',
  ANNOUNCEMENT_UPDATED: 'announcement:updated',

  // Community
  POST_NEW: 'post:new',
  POST_UPDATED: 'post:updated',
  POST_DELETED: 'post:deleted',
  COMMENT_NEW: 'comment:new',
  COMMENT_UPDATED: 'comment:updated',
  COMMENT_DELETED: 'comment:deleted',

  // Tickets
  TICKET_NEW_MESSAGE: 'ticket:new_message',
  TICKET_STATUS_UPDATED: 'ticket:status_updated',

  // Batch/Class
  BATCH_STATUS_CHANGED: 'batch:status_changed',
  CLASS_STARTING_SOON: 'class:starting_soon',

  // Enrollment
  ENROLLMENT_SUCCESS: 'enrollment:success',

  // Typing
  USER_TYPING: 'user:typing',
  USER_STOPPED_TYPING: 'user:stopped_typing',
} as const;

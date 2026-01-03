import { Server as HttpServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import { env } from './env';
import { logger } from '../utils/logger';

export let io: SocketServer | null = null;

export const initializeSocket = (server: HttpServer): SocketServer => {
  io = new SocketServer(server, {
    cors: {
      origin: env.FRONTEND_URL,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Socket connection handling
  io.on('connection', (socket) => {
    logger.info(`🔌 Socket connected: ${socket.id}`);

    // Handle user joining
    socket.on('join_user', (userId: string) => {
      socket.join(`user_${userId}`);
      logger.info(`👤 User ${userId} joined their room`);
    });

    // Handle course room joining
    socket.on('join_course', (courseId: string) => {
      socket.join(`course_${courseId}`);
      logger.info(`📚 User joined course room: ${courseId}`);
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      logger.info(`🔌 Socket disconnected: ${socket.id}`);
    });

    // Placeholder for future events
    socket.on('ping', () => {
      socket.emit('pong');
    });
  });

  logger.info('✅ Socket.IO initialized');
  return io;
};

/**
 * Get the Socket.IO instance
 * Throws an error if socket is not initialized
 */
export const getIO = (): SocketServer => {
  if (!io) {
    throw new Error('Socket.IO not initialized. Call initializeSocket first.');
  }
  return io;
};

/**
 * Check if Socket.IO is initialized
 */
export const isSocketInitialized = (): boolean => {
  return io !== null;
};

// Utility function to emit events to specific users
export const emitToUser = (userId: string, event: string, data: unknown): void => {
  if (io) {
    io.to(`user_${userId}`).emit(event, data);
  }
};

// Utility function to emit events to course rooms
export const emitToCourse = (courseId: string, event: string, data: unknown): void => {
  if (io) {
    io.to(`course_${courseId}`).emit(event, data);
  }
};

// Utility function to emit events to batch rooms
export const emitToBatch = (batchId: string, event: string, data: unknown): void => {
  if (io) {
    io.to(`batch_${batchId}`).emit(event, data);
  }
};

// Utility function to broadcast to all connected clients
export const broadcast = (event: string, data: unknown): void => {
  if (io) {
    io.emit(event, data);
  }
};

// Utility to emit to admin room
export const emitToAdmins = (event: string, data: unknown): void => {
  if (io) {
    io.to('admin:room').emit(event, data);
  }
};

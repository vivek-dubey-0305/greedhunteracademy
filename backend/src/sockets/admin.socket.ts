/**
 * Admin Socket Utilities
 * Broadcast utilities for admin-specific events
 */

import { io } from '../config/socket';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[AdminSocket]';

/**
 * Notify admins of new ticket
 */
export function notifyNewTicket(ticket: {
  id: string;
  subject: string;
  category: string;
  priority: string;
  user: { name: string | null; email: string };
}): void {
  if (!io) {
    logger.warn(`${LOG_PREFIX}/notifyNewTicket: Socket.IO not initialized`);
    return;
  }

  io.to('admins').emit('admin:ticket:new', {
    ticket,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/notifyNewTicket: Notified admins of ticket ${ticket.id}`);
}

/**
 * Notify admins of new payment
 */
export function notifyNewPayment(payment: {
  id: string;
  amount: string | number;
  status: string;
  user: { name: string | null; email: string };
  course: { title: string };
}): void {
  if (!io) return;

  io.to('admins').emit('admin:payment:new', {
    payment,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/notifyNewPayment: Notified admins of payment ${payment.id}`);
}

/**
 * Notify admins of new enrollment
 */
export function notifyNewEnrollment(enrollment: {
  id: string;
  user: { name: string | null; email: string };
  course: { title: string };
  batch?: { title: string } | null;
}): void {
  if (!io) return;

  io.to('admins').emit('admin:enrollment:new', {
    enrollment,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/notifyNewEnrollment: Notified admins of enrollment ${enrollment.id}`);
}

/**
 * Send real-time stats update to admin dashboard
 */
export function updateAdminStats(stats: {
  totalUsers?: number;
  totalRevenue?: number;
  activeEnrollments?: number;
  openTickets?: number;
}): void {
  if (!io) return;

  io.to('admins').emit('admin:stats:update', {
    stats,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Notify admins when batch is full
 */
export function notifyBatchFull(batch: {
  id: string;
  title: string;
  courseTitle: string;
  enrollmentCount: number;
  seatLimit: number;
}): void {
  if (!io) return;

  io.to('admins').emit('admin:batch:full', {
    batch,
    timestamp: new Date().toISOString(),
  });

  logger.info(`${LOG_PREFIX}/notifyBatchFull: Batch ${batch.id} is now full`);
}

/**
 * Notify admins of refund request
 */
export function notifyRefundRequest(refund: {
  paymentId: string;
  amount: string | number;
  reason?: string;
  user: { name: string | null; email: string };
}): void {
  if (!io) return;

  io.to('admins').emit('admin:refund:request', {
    refund,
    timestamp: new Date().toISOString(),
  });

  logger.debug(`${LOG_PREFIX}/notifyRefundRequest: Notified admins of refund request`);
}

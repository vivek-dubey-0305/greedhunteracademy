/**
 * Ticket Service
 * Business logic for support ticket management
 */

import { db } from '@/config/db';
import { tickets, ticketMessages, users } from '@/db/schema';
import type { Ticket, NewTicket, TicketMessage, NewTicketMessage, TicketStatus, TicketPriority, TicketCategory, SenderRole } from '@/db/schema';
import { eq, and, desc, asc, count, or, ilike } from 'drizzle-orm';
import { logger } from '@/utils/logger';
import { createAuditLog } from '@/utils/auditLog';
import * as notificationService from '@/services/notification.service';

const LOG_PREFIX = '[TicketService]';

// Types
export interface TicketFilters {
  userId?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  category?: TicketCategory;
  assignedTo?: string;
  search?: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface Actor {
  userId: string;
  email: string;
  role: string;
  ipAddress?: string;
  userAgent?: string;
}

// ==========================================
// Ticket Read Operations
// ==========================================

/**
 * Get all tickets with filters
 */
export async function getTickets(
  filters: TicketFilters = {},
  pagination: PaginationParams = {}
): Promise<{ items: any[]; total: number }> {
  const { userId, status, priority, category, assignedTo, search } = filters;
  const { page = 1, limit = 20 } = pagination;
  const offset = (page - 1) * limit;

  const conditions: ReturnType<typeof eq>[] = [];

  if (userId) conditions.push(eq(tickets.userId, userId));
  if (status) conditions.push(eq(tickets.status, status));
  if (priority) conditions.push(eq(tickets.priority, priority));
  if (category) conditions.push(eq(tickets.category, category));
  if (assignedTo) conditions.push(eq(tickets.assignedTo, assignedTo));
  if (search) conditions.push(or(ilike(tickets.subject, `%${search}%`), ilike(tickets.description, `%${search}%`)) as any);

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult] = await db
    .select({ count: count() })
    .from(tickets)
    .where(whereClause);

  const items = await db
    .select({
      id: tickets.id,
      userId: tickets.userId,
      subject: tickets.subject,
      description: tickets.description,
      category: tickets.category,
      priority: tickets.priority,
      status: tickets.status,
      assignedTo: tickets.assignedTo,
      resolvedAt: tickets.resolvedAt,
      createdAt: tickets.createdAt,
      updatedAt: tickets.updatedAt,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(tickets)
    .leftJoin(users, eq(tickets.userId, users.id))
    .where(whereClause)
    .orderBy(desc(tickets.createdAt))
    .limit(limit)
    .offset(offset);

  return { items, total: countResult?.count ?? 0 };
}

/**
 * Get user's tickets
 */
export async function getUserTickets(userId: string): Promise<Ticket[]> {
  const result = await db
    .select()
    .from(tickets)
    .where(eq(tickets.userId, userId))
    .orderBy(desc(tickets.createdAt));

  return result;
}

/**
 * Get ticket by ID
 */
export async function getTicketById(ticketId: string): Promise<Ticket | null> {
  const [ticket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId));

  return ticket ?? null;
}

/**
 * Get ticket with messages
 */
export async function getTicketWithMessages(ticketId: string): Promise<any | null> {
  const [ticket] = await db
    .select({
      id: tickets.id,
      userId: tickets.userId,
      subject: tickets.subject,
      description: tickets.description,
      category: tickets.category,
      priority: tickets.priority,
      status: tickets.status,
      assignedTo: tickets.assignedTo,
      resolvedAt: tickets.resolvedAt,
      resolutionNotes: tickets.resolutionNotes,
      createdAt: tickets.createdAt,
      updatedAt: tickets.updatedAt,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(tickets)
    .leftJoin(users, eq(tickets.userId, users.id))
    .where(eq(tickets.id, ticketId));

  if (!ticket) return null;

  // Get messages
  const messages = await db
    .select({
      id: ticketMessages.id,
      ticketId: ticketMessages.ticketId,
      userId: ticketMessages.userId,
      senderRole: ticketMessages.senderRole,
      message: ticketMessages.message,
      attachments: ticketMessages.attachments,
      createdAt: ticketMessages.createdAt,
      user: {
        id: users.id,
        name: users.name,
        avatarUrl: users.avatarUrl,
      },
    })
    .from(ticketMessages)
    .leftJoin(users, eq(ticketMessages.userId, users.id))
    .where(eq(ticketMessages.ticketId, ticketId))
    .orderBy(asc(ticketMessages.createdAt));

  return { ...ticket, messages };
}

/**
 * Get ticket stats
 */
export async function getTicketStats(): Promise<{
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  closed: number;
}> {
  const [stats] = await db
    .select({
      total: count(),
      open: count(eq(tickets.status, 'open') as any),
      inProgress: count(eq(tickets.status, 'in_progress') as any),
      resolved: count(eq(tickets.status, 'resolved') as any),
      closed: count(eq(tickets.status, 'closed') as any),
    })
    .from(tickets);

  return {
    total: stats?.total ?? 0,
    open: stats?.open ?? 0,
    inProgress: stats?.inProgress ?? 0,
    resolved: stats?.resolved ?? 0,
    closed: stats?.closed ?? 0,
  };
}

// ==========================================
// Ticket Write Operations
// ==========================================

/**
 * Create a ticket
 */
export async function createTicket(
  data: {
    userId: string;
    subject: string;
    description: string;
    category?: TicketCategory;
    priority?: TicketPriority;
  }
): Promise<Ticket> {
  const [ticket] = await db
    .insert(tickets)
    .values({
      userId: data.userId,
      subject: data.subject,
      description: data.description,
      category: data.category ?? 'other',
      priority: data.priority ?? 'medium',
      status: 'open',
    })
    .returning();

  if (!ticket) throw new Error('Failed to create ticket');

  logger.info(`${LOG_PREFIX} Ticket created`, { ticketId: ticket.id, userId: data.userId });

  return ticket;
}

/**
 * Update ticket
 */
export async function updateTicket(
  ticketId: string,
  data: Partial<NewTicket>,
  actor: Actor
): Promise<Ticket | null> {
  const [existing] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId));

  if (!existing) return null;

  const [ticket] = await db
    .update(tickets)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(tickets.id, ticketId))
    .returning();

  if (!ticket) return null;

  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'ticket',
    resourceId: ticket.id,
    description: `Updated ticket "${ticket.subject}"`,
    previousData: existing,
    newData: ticket,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  return ticket;
}

/**
 * Update ticket status
 */
export async function updateTicketStatus(
  ticketId: string,
  status: TicketStatus,
  actor: Actor,
  resolutionNotes?: string
): Promise<Ticket | null> {
  const updateData: Partial<Ticket> = {
    status,
    updatedAt: new Date(),
  };

  if (status === 'resolved') {
    updateData.resolvedAt = new Date();
    updateData.resolutionNotes = resolutionNotes;
  } else if (status === 'closed') {
    updateData.closedAt = new Date();
  }

  const [ticket] = await db
    .update(tickets)
    .set(updateData)
    .where(eq(tickets.id, ticketId))
    .returning();

  if (!ticket) return null;

  // Notify user
  await notificationService.createNotification({
    userId: ticket.userId,
    type: 'inapp',
    category: 'ticket',
    title: `Ticket ${status === 'resolved' ? 'Resolved' : 'Updated'}`,
    message: `Your ticket "${ticket.subject}" has been ${status === 'resolved' ? 'resolved' : 'updated to ' + status}.`,
    actionUrl: `/support/tickets/${ticketId}`,
    isSent: true,
    sentAt: new Date(),
  });

  logger.info(`${LOG_PREFIX} Ticket status updated`, { ticketId, status });

  return ticket;
}

/**
 * Assign ticket
 */
export async function assignTicket(
  ticketId: string,
  assignedTo: string,
  actor: Actor
): Promise<Ticket | null> {
  const [ticket] = await db
    .update(tickets)
    .set({
      assignedTo,
      status: 'in_progress',
      updatedAt: new Date(),
    })
    .where(eq(tickets.id, ticketId))
    .returning();

  if (!ticket) return null;

  await createAuditLog({
    userId: actor.userId,
    action: 'update',
    resource: 'ticket',
    resourceId: ticketId,
    description: `Assigned ticket to ${assignedTo}`,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  return ticket;
}

/**
 * Add message to ticket
 */
export async function addMessage(
  data: {
    ticketId: string;
    userId: string;
    senderRole: SenderRole;
    message: string;
    attachments?: string;
  }
): Promise<TicketMessage> {
  const [ticketMessage] = await db
    .insert(ticketMessages)
    .values(data)
    .returning();

  if (!ticketMessage) throw new Error('Failed to add message');

  // Update ticket timestamp
  await db
    .update(tickets)
    .set({
      updatedAt: new Date(),
      status: data.senderRole === 'admin' ? 'awaiting_user' : 'open',
    })
    .where(eq(tickets.id, data.ticketId));

  // Notify the other party
  const [ticket] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, data.ticketId));

  if (ticket) {
    const notifyUserId = data.senderRole === 'admin' ? ticket.userId : ticket.assignedTo;
    if (notifyUserId) {
      await notificationService.createNotification({
        userId: notifyUserId,
        type: 'inapp',
        category: 'ticket',
        title: 'New Reply on Ticket',
        message: `There's a new reply on ticket "${ticket.subject}"`,
        actionUrl: `/support/tickets/${data.ticketId}`,
        isSent: true,
        sentAt: new Date(),
      });
    }
  }

  logger.info(`${LOG_PREFIX} Message added to ticket`, { ticketId: data.ticketId });

  return ticketMessage;
}

/**
 * Delete ticket
 */
export async function deleteTicket(ticketId: string, actor: Actor): Promise<boolean> {
  const [existing] = await db
    .select()
    .from(tickets)
    .where(eq(tickets.id, ticketId));

  if (!existing) return false;

  await db.delete(tickets).where(eq(tickets.id, ticketId));

  await createAuditLog({
    userId: actor.userId,
    action: 'delete',
    resource: 'ticket',
    resourceId: ticketId,
    description: `Deleted ticket "${existing.subject}"`,
    previousData: existing,
    ipAddress: actor.ipAddress,
    userAgent: actor.userAgent,
  });

  logger.info(`${LOG_PREFIX} Ticket deleted`, { ticketId });

  return true;
}

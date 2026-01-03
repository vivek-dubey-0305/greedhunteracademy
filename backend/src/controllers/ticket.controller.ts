/**
 * Ticket Controller
 * HTTP handlers for support ticket endpoints
 */

import type { Request, Response } from 'express';
import * as ticketService from '@/services/ticket.service';
import { successResponse, errorResponse } from '@/utils/response';
import { logger } from '@/utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[TicketController]';

// ==========================================
// User Endpoints
// ==========================================

/**
 * Get current user's tickets
 */
export async function getMyTickets(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const tickets = await ticketService.getUserTickets(userId);

    successResponse(res, 'Tickets retrieved', { tickets });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get my tickets error`, { error });
    errorResponse(res, 'Failed to get tickets', 500);
  }
}

/**
 * Get ticket by ID (user)
 */
export async function getMyTicketById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const userId = req.user!.userId;

    const ticket = await ticketService.getTicketWithMessages(id);

    if (!ticket || ticket.userId !== userId) {
      errorResponse(res, 'Ticket not found', 404);
      return;
    }

    successResponse(res, 'Ticket retrieved', { ticket });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get my ticket by ID error`, { error });
    errorResponse(res, 'Failed to get ticket', 500);
  }
}

/**
 * Create a ticket
 */
export async function createTicket(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const { subject, description, category, priority } = req.body;

    const ticket = await ticketService.createTicket({
      userId,
      subject,
      description,
      category,
      priority,
    });

    successResponse(res, 'Ticket created successfully', { ticket }, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Create ticket error`, { error });
    errorResponse(res, 'Failed to create ticket', 500);
  }
}

/**
 * Add message to ticket (user)
 */
export async function addMessage(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const userId = req.user!.userId;
    const { message, attachments } = req.body;

    // Verify ownership
    const ticket = await ticketService.getTicketById(id);
    if (!ticket) {
      errorResponse(res, 'Ticket not found', 404);
      return;
    }

    // Allow user or admin
    const isOwner = ticket.userId === userId;
    const isAdmin = req.user!.role === 'admin';

    if (!isOwner && !isAdmin) {
      errorResponse(res, 'Not authorized', 403);
      return;
    }

    const ticketMessage = await ticketService.addMessage({
      ticketId: id,
      userId,
      senderRole: isAdmin ? 'admin' : 'user',
      message,
      attachments,
    });

    successResponse(res, 'Message added', { message: ticketMessage }, 201);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Add message error`, { error });
    errorResponse(res, 'Failed to add message', 500);
  }
}

// ==========================================
// Admin Endpoints
// ==========================================

/**
 * Get all tickets (admin)
 */
export async function getTickets(req: Request, res: Response): Promise<void> {
  try {
    const filters: ticketService.TicketFilters = {
      userId: req.query.userId as string,
      status: req.query.status as any,
      priority: req.query.priority as any,
      category: req.query.category as any,
      assignedTo: req.query.assignedTo as string,
      search: req.query.search as string,
    };

    const pagination: ticketService.PaginationParams = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
    };

    const result = await ticketService.getTickets(filters, pagination);

    successResponse(res, 'Tickets retrieved', {
      tickets: result.items,
      total: result.total,
      page: pagination.page,
      limit: pagination.limit,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get tickets error`, { error });
    errorResponse(res, 'Failed to get tickets', 500);
  }
}

/**
 * Get ticket by ID (admin)
 */
export async function getTicketById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const ticket = await ticketService.getTicketWithMessages(id);

    if (!ticket) {
      errorResponse(res, 'Ticket not found', 404);
      return;
    }

    successResponse(res, 'Ticket retrieved', { ticket });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get ticket by ID error`, { error });
    errorResponse(res, 'Failed to get ticket', 500);
  }
}

/**
 * Get ticket stats (admin)
 */
export async function getTicketStats(req: Request, res: Response): Promise<void> {
  try {
    const stats = await ticketService.getTicketStats();

    successResponse(res, 'Ticket stats retrieved', stats);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get ticket stats error`, { error });
    errorResponse(res, 'Failed to get ticket stats', 500);
  }
}

/**
 * Update ticket (admin)
 */
export async function updateTicket(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const ticket = await ticketService.updateTicket(id, req.body, actor);

    if (!ticket) {
      errorResponse(res, 'Ticket not found', 404);
      return;
    }

    successResponse(res, 'Ticket updated', { ticket });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update ticket error`, { error });
    errorResponse(res, 'Failed to update ticket', 500);
  }
}

/**
 * Update ticket status (admin)
 */
export async function updateTicketStatus(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const { status, resolutionNotes } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const ticket = await ticketService.updateTicketStatus(id, status, actor, resolutionNotes);

    if (!ticket) {
      errorResponse(res, 'Ticket not found', 404);
      return;
    }

    successResponse(res, 'Ticket status updated', { ticket });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update ticket status error`, { error });
    errorResponse(res, 'Failed to update ticket status', 500);
  }
}

/**
 * Assign ticket (admin)
 */
export async function assignTicket(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const { assignedTo } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const ticket = await ticketService.assignTicket(id, assignedTo, actor);

    if (!ticket) {
      errorResponse(res, 'Ticket not found', 404);
      return;
    }

    successResponse(res, 'Ticket assigned', { ticket });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Assign ticket error`, { error });
    errorResponse(res, 'Failed to assign ticket', 500);
  }
}

/**
 * Delete ticket (admin)
 */
export async function deleteTicket(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;

    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const deleted = await ticketService.deleteTicket(id, actor);

    if (!deleted) {
      errorResponse(res, 'Ticket not found', 404);
      return;
    }

    successResponse(res, 'Ticket deleted');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete ticket error`, { error });
    errorResponse(res, 'Failed to delete ticket', 500);
  }
}

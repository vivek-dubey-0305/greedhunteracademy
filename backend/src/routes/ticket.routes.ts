/**
 * Ticket Routes
 * Support ticket management endpoints
 */

import { Router } from 'express';
import * as ticketController from '../controllers/ticket.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { idParamSchema, paginationSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Ticket filters schema
const ticketFiltersSchema = paginationSchema.extend({
  userId: z.string().uuid().optional(),
  status: z.enum(['open', 'in_progress', 'awaiting_user', 'resolved', 'closed']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  category: z.enum(['payment', 'access', 'technical', 'class', 'refund', 'other']).optional(),
  assignedTo: z.string().uuid().optional(),
  search: z.string().optional(),
});

// Create ticket schema
const createTicketSchema = z.object({
  subject: z.string().min(5, 'Subject must be at least 5 characters').max(255),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  category: z.enum(['payment', 'access', 'technical', 'class', 'refund', 'other']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
});

// Update ticket schema
const updateTicketSchema = z.object({
  subject: z.string().min(5).max(255).optional(),
  description: z.string().min(10).optional(),
  category: z.enum(['payment', 'access', 'technical', 'class', 'refund', 'other']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
});

// Update status schema
const updateStatusSchema = z.object({
  status: z.enum(['open', 'in_progress', 'awaiting_user', 'resolved', 'closed']),
  resolutionNotes: z.string().optional(),
});

// Assign ticket schema
const assignTicketSchema = z.object({
  assignedTo: z.string().uuid(),
});

// Add message schema
const addMessageSchema = z.object({
  message: z.string().min(1, 'Message is required'),
  attachments: z.string().optional(),
});

// User routes
router.get('/my', authenticate, ticketController.getMyTickets);
router.get('/my/:id', authenticate, validateParams(idParamSchema), ticketController.getMyTicketById);
router.post('/', authenticate, validateBody(createTicketSchema), ticketController.createTicket);
router.post('/:id/messages', authenticate, validateParams(idParamSchema), validateBody(addMessageSchema), ticketController.addMessage);

// Admin routes
router.get('/', authenticate, requireAdmin, validateQuery(ticketFiltersSchema), ticketController.getTickets);
router.get('/stats', authenticate, requireAdmin, ticketController.getTicketStats);
router.get('/:id', authenticate, requireAdmin, validateParams(idParamSchema), ticketController.getTicketById);
router.put('/:id', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(updateTicketSchema), ticketController.updateTicket);
router.patch('/:id/status', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(updateStatusSchema), ticketController.updateTicketStatus);
router.patch('/:id/assign', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(assignTicketSchema), ticketController.assignTicket);
router.delete('/:id', authenticate, requireAdmin, validateParams(idParamSchema), ticketController.deleteTicket);

export default router;

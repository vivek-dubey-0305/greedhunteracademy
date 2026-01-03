/**
 * Ticket Validators
 * Zod schemas for support ticket validation
 */

import { z } from 'zod';

// NOTE: Use centralized validateBody from validate.middleware.ts instead

// ==========================================
// Ticket Schemas
// ==========================================

/**
 * Create ticket schema
 */
export const createTicketSchema = z.object({
  subject: z
    .string()
    .min(5, 'Subject must be at least 5 characters')
    .max(255, 'Subject must be less than 255 characters'),
  description: z
    .string()
    .min(10, 'Description must be at least 10 characters')
    .max(5000, 'Description must be less than 5000 characters'),
  category: z
    .enum(['payment', 'access', 'technical', 'class', 'refund', 'other'])
    .optional(),
  priority: z
    .enum(['low', 'medium', 'high', 'urgent'])
    .optional(),
});

/**
 * Add message schema
 */
export const addMessageSchema = z.object({
  message: z
    .string()
    .min(1, 'Message is required')
    .max(5000, 'Message must be less than 5000 characters'),
  attachments: z
    .array(z.string().url('Invalid attachment URL'))
    .max(5, 'Maximum 5 attachments allowed')
    .optional(),
});

/**
 * Update ticket status schema
 */
export const updateTicketStatusSchema = z.object({
  status: z.enum(['open', 'in_progress', 'awaiting_user', 'resolved', 'closed'], {
    message: 'Invalid status',
  }),
  resolutionNotes: z
    .string()
    .max(2000, 'Resolution notes must be less than 2000 characters')
    .optional(),
});

/**
 * Update ticket priority schema
 */
export const updateTicketPrioritySchema = z.object({
  priority: z.enum(['low', 'medium', 'high', 'urgent'], {
    message: 'Invalid priority',
  }),
});

// Types
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type AddMessageInput = z.infer<typeof addMessageSchema>;
export type UpdateTicketStatusInput = z.infer<typeof updateTicketStatusSchema>;
export type UpdateTicketPriorityInput = z.infer<typeof updateTicketPrioritySchema>;

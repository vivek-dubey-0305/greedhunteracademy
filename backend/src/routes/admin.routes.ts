/**
 * Admin Routes
 * Admin-specific endpoints for audit logs, system stats, etc.
 */

import { Router } from 'express';
import * as adminController from '../controllers/admin.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateQuery, validateParams } from '../middlewares/validate.middleware';
import { paginationSchema, idParamSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Audit log filters schema
const auditLogFiltersSchema = paginationSchema.extend({
  userId: z.string().uuid().optional(),
  action: z.string().optional(),
  entityType: z.string().optional(),
  entityId: z.string().uuid().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

// All routes require admin authentication
router.use(authenticate, requireAdmin);

// Audit log routes
router.get('/audit-logs', validateQuery(auditLogFiltersSchema), adminController.getAuditLogs);
router.get('/audit-logs/:id', validateParams(idParamSchema), adminController.getAuditLogById);

// System stats
router.get('/stats', adminController.getSystemStats);

export default router;

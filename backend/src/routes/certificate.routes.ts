/**
 * Certificate Routes
 * Certificate management endpoints
 */

import { Router } from 'express';
import * as certificateController from '../controllers/certificate.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import { idParamSchema, paginationSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Certificate ID param schema
const certificateIdParamSchema = z.object({
  certificateId: z.string(),
});

// Certificate filters schema
const certificateFiltersSchema = paginationSchema.extend({
  userId: z.string().uuid().optional(),
  courseId: z.string().uuid().optional(),
});

// Issue certificate schema
const issueCertificateSchema = z.object({
  userId: z.string().uuid(),
  courseId: z.string().uuid(),
  certificateUrl: z.string().url().optional(),
});

// Update certificate URL schema
const updateCertificateUrlSchema = z.object({
  certificateUrl: z.string().url(),
});

// Public routes
router.get('/verify/:certificateId', validateParams(certificateIdParamSchema), certificateController.verifyCertificate);

// User routes
router.get('/my', authenticate, certificateController.getMyCertificates);
router.get('/:id', authenticate, validateParams(idParamSchema), certificateController.getCertificateById);

// Admin routes
router.get('/', authenticate, requireAdmin, validateQuery(certificateFiltersSchema), certificateController.getCertificates);
router.get('/admin/stats', authenticate, requireAdmin, certificateController.getCertificateStats);
router.post('/', authenticate, requireAdmin, validateBody(issueCertificateSchema), certificateController.issueCertificate);
router.patch('/:id/url', authenticate, requireAdmin, validateParams(idParamSchema), validateBody(updateCertificateUrlSchema), certificateController.updateCertificateUrl);
router.delete('/:id', authenticate, requireAdmin, validateParams(idParamSchema), certificateController.revokeCertificate);

export default router;

/**
 * Certificate Controller
 * Handles certificate management endpoints
 */

import { Request, Response } from 'express';
import * as certificateService from '../services/certificate.service';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[CertificateController]';

// ============ PUBLIC ROUTES ============

/**
 * Verify a certificate (public)
 */
export async function verifyCertificate(req: Request, res: Response): Promise<void> {
  try {
    const certificateId = getRequiredParam(req, res, 'certificateId');
    if (!certificateId) return;

    const certificate = await certificateService.getCertificateByCertificateId(certificateId);

    if (!certificate) {
      errorResponse(res, 'Certificate not found', 404);
      return;
    }

    successResponse(res, 'Certificate verified successfully', certificate);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error verifying certificate`, { error });
    errorResponse(res, 'Failed to verify certificate', 500);
  }
}

// ============ USER ROUTES ============

/**
 * Get user's certificates
 */
export async function getMyCertificates(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const { page, limit } = req.query;

    const result = await certificateService.getUserCertificates(userId, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Certificates retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting user certificates`, { error });
    errorResponse(res, 'Failed to get certificates', 500);
  }
}

/**
 * Get certificate by ID
 */
export async function getCertificateById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const userId = req.user!.userId;
    const role = req.user!.role;

    const certificate = await certificateService.getCertificateById(id);

    if (!certificate) {
      errorResponse(res, 'Certificate not found', 404);
      return;
    }

    // Users can only view their own certificates unless admin
    if (certificate.userId !== userId && role !== 'admin') {
      errorResponse(res, 'Certificate not found', 404);
      return;
    }

    successResponse(res, 'Certificate retrieved successfully', certificate);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting certificate`, { error });
    errorResponse(res, 'Failed to get certificate', 500);
  }
}

// ============ ADMIN ROUTES ============

/**
 * Get all certificates (admin)
 */
export async function getCertificates(req: Request, res: Response): Promise<void> {
  try {
    const { userId, courseId, page, limit } = req.query;

    const filters: any = {};
    if (userId) filters.userId = userId as string;
    if (courseId) filters.courseId = courseId as string;

    const result = await certificateService.getCertificates(filters, {
      page: page ? parseInt(page as string, 10) : 1,
      limit: limit ? parseInt(limit as string, 10) : 20,
    });

    successResponse(res, 'Certificates retrieved successfully', result);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting certificates (admin)`, { error });
    errorResponse(res, 'Failed to get certificates', 500);
  }
}

/**
 * Issue a certificate (admin)
 */
export async function issueCertificate(req: Request, res: Response): Promise<void> {
  try {
    const { userId, courseId, certificateUrl } = req.body;

    const certificate = await certificateService.issueCertificate(userId, courseId, certificateUrl);

    successResponse(res, 'Certificate issued successfully', certificate, 201);
  } catch (error: any) {
    if (error.message === 'User is not enrolled in this course') {
      errorResponse(res, error.message, 400);
      return;
    }
    if (error.message === 'Certificate already issued for this course') {
      errorResponse(res, error.message, 400);
      return;
    }
    logger.error(`${LOG_PREFIX} Error issuing certificate`, { error });
    errorResponse(res, 'Failed to issue certificate', 500);
  }
}

/**
 * Update certificate URL (admin)
 */
export async function updateCertificateUrl(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { certificateUrl } = req.body;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const certificate = await certificateService.updateCertificateUrl(id, certificateUrl, actor);

    if (!certificate) {
      errorResponse(res, 'Certificate not found', 404);
      return;
    }

    successResponse(res, 'Certificate URL updated successfully', certificate);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error updating certificate`, { error });
    errorResponse(res, 'Failed to update certificate', 500);
  }
}

/**
 * Revoke a certificate (admin)
 */
export async function revokeCertificate(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const actor = { userId: req.user!.userId, email: req.user!.email, role: req.user!.role };

    const deleted = await certificateService.revokeCertificate(id, actor);

    if (!deleted) {
      errorResponse(res, 'Certificate not found', 404);
      return;
    }

    successResponse(res, 'Certificate revoked successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error revoking certificate`, { error });
    errorResponse(res, 'Failed to revoke certificate', 500);
  }
}

/**
 * Get certificate statistics (admin)
 */
export async function getCertificateStats(req: Request, res: Response): Promise<void> {
  try {
    const stats = await certificateService.getCertificateStats();
    successResponse(res, 'Certificate stats retrieved successfully', stats);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting certificate stats`, { error });
    errorResponse(res, 'Failed to get certificate stats', 500);
  }
}

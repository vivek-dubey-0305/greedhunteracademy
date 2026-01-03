/**
 * Payment Controller
 * HTTP handlers for payment endpoints
 */

import type { Request, Response } from 'express';
import * as paymentService from '@/services/payment.service';
import { processRefundTransaction } from '@/transactions/refund.tx';
import { successResponse, errorResponse } from '@/utils/response';
import { logger } from '@/utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[PaymentController]';

// ==========================================
// User Endpoints
// ==========================================

/**
 * Create a payment order
 */
export async function createOrder(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const { courseId, batchId, couponCode } = req.body;

    const { payment, razorpayOrder } = await paymentService.createOrder(
      userId,
      courseId,
      batchId,
      couponCode
    );

    successResponse(res, 'Order created', {
      paymentId: payment.id,
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      key: process.env.RAZORPAY_KEY_ID,
    }, 201);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to create order';
    logger.error(`${LOG_PREFIX} Create order error`, { error });
    errorResponse(res, errorMessage, 400);
  }
}

/**
 * Verify payment
 */
export async function verifyPayment(req: Request, res: Response): Promise<void> {
  try {
    const { paymentId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

    const payment = await paymentService.verifyPayment(
      paymentId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature
    );

    if (!payment) {
      errorResponse(res, 'Payment verification failed', 400);
      return;
    }

    successResponse(res, 'Payment verified successfully', {
      paymentId: payment.id,
      status: payment.status,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Payment verification failed';
    logger.error(`${LOG_PREFIX} Verify payment error`, { error });
    errorResponse(res, errorMessage, 400);
  }
}

/**
 * Check coupon validity
 */
export async function checkCoupon(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const { code, courseId, amount } = req.body;

    const validation = await paymentService.validateCoupon(code, courseId, amount, userId);

    if (!validation.valid) {
      errorResponse(res, validation.error ?? 'Invalid coupon', 400);
      return;
    }

    successResponse(res, 'Coupon is valid', {
      discountAmount: validation.discountAmount,
      couponType: validation.coupon?.type,
      couponValue: validation.coupon?.value,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Check coupon error`, { error });
    errorResponse(res, 'Failed to validate coupon', 500);
  }
}

/**
 * Get user's payments
 */
export async function getMyPayments(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user!.userId;
    const payments = await paymentService.getUserPayments(userId);

    successResponse(res, 'Payments retrieved', { payments });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get my payments error`, { error });
    errorResponse(res, 'Failed to get payments', 500);
  }
}

// ==========================================
// Admin Endpoints
// ==========================================

/**
 * Get all payments (admin)
 */
export async function getPayments(req: Request, res: Response): Promise<void> {
  try {
    const filters: paymentService.PaymentFilters = {
      userId: req.query.userId as string,
      courseId: req.query.courseId as string,
      status: req.query.status as any,
      method: req.query.method as string,
      dateFrom: req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined,
      dateTo: req.query.dateTo ? new Date(req.query.dateTo as string) : undefined,
    };

    const pagination: paymentService.PaginationParams = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
      sortBy: req.query.sortBy as string,
      sortOrder: req.query.sortOrder as 'asc' | 'desc',
    };

    const result = await paymentService.getPayments(filters, pagination);

    successResponse(res, 'Payments retrieved', {
      payments: result.items,
      total: result.total,
      page: pagination.page,
      limit: pagination.limit,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get payments error`, { error });
    errorResponse(res, 'Failed to get payments', 500);
  }
}

/**
 * Get payment by ID (admin)
 */
export async function getPaymentById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const payment = await paymentService.getPaymentWithDetails(id);

    if (!payment) {
      errorResponse(res, 'Payment not found', 404);
      return;
    }

    successResponse(res, 'Payment retrieved', { payment });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get payment by ID error`, { error, id: req.params.id });
    errorResponse(res, 'Failed to get payment', 500);
  }
}

/**
 * Get payment stats (admin)
 */
export async function getPaymentStats(req: Request, res: Response): Promise<void> {
  try {
    const dateFrom = req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined;
    const dateTo = req.query.dateTo ? new Date(req.query.dateTo as string) : undefined;

    const stats = await paymentService.getPaymentStats(dateFrom, dateTo);

    successResponse(res, 'Payment stats retrieved', stats);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get payment stats error`, { error });
    errorResponse(res, 'Failed to get payment stats', 500);
  }
}

/**
 * Process refund (admin)
 */
export async function processRefund(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const { amount, reason } = req.body;
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    // Get payment details
    const payment = await paymentService.getPaymentById(id);

    if (!payment) {
      errorResponse(res, 'Payment not found', 404);
      return;
    }

    if (!payment.razorpayPaymentId) {
      errorResponse(res, 'Payment has no Razorpay payment ID', 400);
      return;
    }

    const result = await processRefundTransaction({
      paymentId: id,
      razorpayPaymentId: payment.razorpayPaymentId,
      amount: amount ? parseFloat(amount) : undefined,
      reason: reason ?? 'Admin initiated refund',
      initiatedBy: actor.userId,
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent,
    });

    if (!result.success) {
      errorResponse(res, result.error ?? 'Refund failed', 400);
      return;
    }

    successResponse(res, 'Refund processed successfully', {
      refundId: result.refundId,
      razorpayRefundId: result.razorpayRefundId,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Process refund error`, { error, id: req.params.id });
    errorResponse(res, 'Failed to process refund', 500);
  }
}

// ==========================================
// Coupon Admin Endpoints
// ==========================================

/**
 * Get all coupons (admin)
 */
export async function getCoupons(req: Request, res: Response): Promise<void> {
  try {
    const filters = {
      isActive: req.query.isActive === 'true' ? true : req.query.isActive === 'false' ? false : undefined,
      search: req.query.search as string,
    };

    const pagination: paymentService.PaginationParams = {
      page: parseInt(req.query.page as string) || 1,
      limit: parseInt(req.query.limit as string) || 20,
    };

    const result = await paymentService.getCoupons(filters, pagination);

    successResponse(res, 'Coupons retrieved', {
      coupons: result.items,
      total: result.total,
      page: pagination.page,
      limit: pagination.limit,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get coupons error`, { error });
    errorResponse(res, 'Failed to get coupons', 500);
  }
}

/**
 * Get coupon by ID (admin)
 */
export async function getCouponById(req: Request, res: Response): Promise<void> {
  try {
    const id = getRequiredParam(req, res, 'id');
    if (!id) return;
    const coupon = await paymentService.getCouponById(id);

    if (!coupon) {
      errorResponse(res, 'Coupon not found', 404);
      return;
    }

    successResponse(res, 'Coupon retrieved', { coupon });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Get coupon by ID error`, { error, id: req.params.id });
    errorResponse(res, 'Failed to get coupon', 500);
  }
}

/**
 * Create a coupon (admin)
 */
export async function createCoupon(req: Request, res: Response): Promise<void> {
  try {
    const actor = {
      userId: req.user!.userId,
      email: req.user!.email,
      role: req.user!.role,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
    };

    const coupon = await paymentService.createCoupon(req.body, actor);

    successResponse(res, 'Coupon created successfully', { coupon }, 201);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to create coupon';
    logger.error(`${LOG_PREFIX} Create coupon error`, { error });
    errorResponse(res, errorMessage, 400);
  }
}

/**
 * Update a coupon (admin)
 */
export async function updateCoupon(req: Request, res: Response): Promise<void> {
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

    const coupon = await paymentService.updateCoupon(id, req.body, actor);

    if (!coupon) {
      errorResponse(res, 'Coupon not found', 404);
      return;
    }

    successResponse(res, 'Coupon updated successfully', { coupon });
  } catch (error) {
    logger.error(`${LOG_PREFIX} Update coupon error`, { error, id: req.params.id });
    errorResponse(res, 'Failed to update coupon', 500);
  }
}

/**
 * Delete a coupon (admin)
 */
export async function deleteCoupon(req: Request, res: Response): Promise<void> {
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

    const deleted = await paymentService.deleteCoupon(id, actor);

    if (!deleted) {
      errorResponse(res, 'Coupon not found', 404);
      return;
    }

    successResponse(res, 'Coupon deleted successfully');
  } catch (error) {
    logger.error(`${LOG_PREFIX} Delete coupon error`, { error, id: req.params.id });
    errorResponse(res, 'Failed to delete coupon', 500);
  }
}

/**
 * Refund Transaction
 *
 * Handles complete refund flow including:
 * 1. Updating payment status
 * 2. Cancelling enrollment
 * 3. Sending notifications
 * 4. Creating audit trail
 */

import { db } from '@/config/db';
import { payments, enrollments, notifications, auditLogs } from '@/db/schema';
import type { PaymentStatus, NotificationCategory, AuditAction, AuditResource } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { logger } from '@/utils/logger';
import { razorpay } from '@/config/razorpay';

export interface RefundInput {
  paymentId: string;
  razorpayPaymentId: string;
  amount?: number; // Optional for partial refund, defaults to full refund
  reason: string;
  initiatedBy: string; // Admin user ID
  ipAddress?: string;
  userAgent?: string;
}

export interface RefundResult {
  success: boolean;
  refundId?: string;
  razorpayRefundId?: string;
  error?: string;
  errorCode?: 'PAYMENT_NOT_FOUND' | 'ALREADY_REFUNDED' | 'RAZORPAY_ERROR' | 'TRANSACTION_FAILED' | 'INVALID_AMOUNT';
}

// Type constants
const REFUNDED_STATUS: PaymentStatus = 'refunded';
const CAPTURED_STATUS: PaymentStatus = 'captured';
const PAYMENT_CATEGORY: NotificationCategory = 'payment';
const REFUND_ACTION: AuditAction = 'refund';
const PAYMENT_RESOURCE: AuditResource = 'payment';

/**
 * Process a refund for a captured payment
 *
 * This transaction:
 * 1. Validates the payment exists and is eligible for refund
 * 2. Initiates refund with Razorpay
 * 3. Updates payment status to 'refunded'
 * 4. Cancels the associated enrollment
 * 5. Creates notifications
 * 6. Logs the action for audit
 */
export async function processRefundTransaction(input: RefundInput): Promise<RefundResult> {
  const { paymentId, razorpayPaymentId, amount, reason, initiatedBy, ipAddress, userAgent } = input;

  try {
    // 1. Fetch and validate payment
    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId));

    if (!payment) {
      return {
        success: false,
        error: 'Payment not found',
        errorCode: 'PAYMENT_NOT_FOUND',
      };
    }

    // Check if already refunded
    if (payment.status === REFUNDED_STATUS) {
      return {
        success: false,
        error: 'Payment has already been refunded',
        errorCode: 'ALREADY_REFUNDED',
      };
    }

    // Parse amount as number (decimal comes as string from DB)
    const paymentAmount = typeof payment.amount === 'string' ? parseFloat(payment.amount) : Number(payment.amount);
    const refundAmount = amount ?? paymentAmount;
    
    // Validate refund amount
    if (refundAmount <= 0 || refundAmount > paymentAmount) {
      return {
        success: false,
        error: `Invalid refund amount. Must be between 1 and ${paymentAmount}`,
        errorCode: 'INVALID_AMOUNT',
      };
    }

    // 2. Initiate refund with Razorpay
    let razorpayRefund: { id: string };
    try {
      razorpayRefund = await razorpay.payments.refund(razorpayPaymentId, {
        amount: Math.round(refundAmount * 100), // Razorpay expects amount in paise
        notes: {
          reason,
          initiated_by: initiatedBy,
          payment_id: paymentId,
        },
      });
    } catch (razorpayError) {
      logger.error('Razorpay refund failed', {
        error: razorpayError instanceof Error ? razorpayError.message : 'Unknown error',
        paymentId,
        razorpayPaymentId,
      });

      return {
        success: false,
        error: `Razorpay refund failed: ${razorpayError instanceof Error ? razorpayError.message : 'Unknown error'}`,
        errorCode: 'RAZORPAY_ERROR',
      };
    }

    // 3. Execute database transaction
    return await db.transaction(async (tx) => {
      const isFullRefund = refundAmount === paymentAmount;

      // Update payment status
      await tx
        .update(payments)
        .set({
          status: isFullRefund ? REFUNDED_STATUS : CAPTURED_STATUS, // Stay captured if partial
          refundId: razorpayRefund.id,
          refundAmount: String(refundAmount),
          refundReason: reason,
          refundedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(payments.id, paymentId));

      // Find and cancel associated enrollments
      const [enrollment] = await tx
        .select()
        .from(enrollments)
        .where(eq(enrollments.paymentId, paymentId));

      if (enrollment && isFullRefund) {
        await tx
          .update(enrollments)
          .set({
            status: 'refunded',
            updatedAt: new Date(),
          })
          .where(eq(enrollments.id, enrollment.id));
      }

      // Create notification for user
      await tx.insert(notifications).values({
        userId: payment.userId,
        type: 'inapp',
        category: PAYMENT_CATEGORY,
        title: isFullRefund ? 'Refund Processed' : 'Partial Refund Processed',
        message: isFullRefund
          ? `Your refund of ₹${refundAmount} has been initiated. It will be credited to your original payment method within 5-7 business days.`
          : `A partial refund of ₹${refundAmount} has been initiated. It will be credited to your original payment method within 5-7 business days.`,
        data: JSON.stringify({
          paymentId,
          refundId: razorpayRefund.id,
          amount: refundAmount,
          reason,
        }),
        isSent: true,
        sentAt: new Date(),
      });

      // Create audit log
      await tx.insert(auditLogs).values({
        userId: initiatedBy,
        action: REFUND_ACTION,
        resource: PAYMENT_RESOURCE,
        resourceId: paymentId,
        description: `Refund of ₹${refundAmount} initiated. Reason: ${reason}`,
        previousData: JSON.stringify({
          status: payment.status,
          amount: payment.amount,
        }),
        newData: JSON.stringify({
          status: isFullRefund ? 'refunded' : 'captured',
          refundId: razorpayRefund.id,
          refundAmount,
        }),
        ipAddress: ipAddress ?? null,
        userAgent: userAgent ?? null,
      });

      logger.info('Refund processed successfully', {
        paymentId,
        razorpayRefundId: razorpayRefund.id,
        amount: refundAmount,
        isFullRefund,
        initiatedBy,
      });

      return {
        success: true,
        refundId: paymentId, // Our internal ID
        razorpayRefundId: razorpayRefund.id,
      };
    });
  } catch (error) {
    logger.error('Refund transaction failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      paymentId,
    });

    return {
      success: false,
      error: error instanceof Error ? error.message : 'Transaction failed',
      errorCode: 'TRANSACTION_FAILED',
    };
  }
}

/**
 * Handle refund webhook from Razorpay
 *
 * Called when Razorpay sends refund status updates.
 */
export async function handleRefundWebhook(data: {
  refundId: string;
  paymentId: string;
  status: 'processed' | 'failed';
  amount: number;
}): Promise<{ success: boolean }> {
  const { refundId, paymentId, status, amount } = data;

  try {
    const [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.razorpayPaymentId, paymentId));

    if (!payment) {
      logger.warn('Refund webhook received for unknown payment', { paymentId, refundId });
      return { success: false };
    }

    await db
      .update(payments)
      .set({
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));

    if (status === 'processed') {
      // Create success notification
      await db.insert(notifications).values({
        userId: payment.userId,
        type: 'inapp',
        category: PAYMENT_CATEGORY,
        title: 'Refund Completed ✓',
        message: `Your refund of ₹${amount / 100} has been credited to your account.`,
        isSent: true,
        sentAt: new Date(),
      });
    } else if (status === 'failed') {
      // Create failure notification
      await db.insert(notifications).values({
        userId: payment.userId,
        type: 'inapp',
        category: PAYMENT_CATEGORY,
        title: 'Refund Issue',
        message: 'There was an issue processing your refund. Our team will contact you shortly.',
        isSent: true,
        sentAt: new Date(),
      });
    }

    logger.info('Refund webhook processed', { refundId, paymentId, status });
    return { success: true };
  } catch (error) {
    logger.error('Refund webhook processing failed', { error, refundId, paymentId });
    return { success: false };
  }
}

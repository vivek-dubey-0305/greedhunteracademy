/**
 * Razorpay Webhook Handler
 *
 * Handles all Razorpay webhook events for:
 * - Payment captured (triggers enrollment)
 * - Payment failed
 * - Refund processed
 * - Order paid
 *
 * CRITICAL: All enrollment happens HERE, not in the frontend callback.
 * This ensures idempotency and prevents double-enrollment.
 */

import type { Request, Response } from 'express';
import crypto from 'crypto';
import { db } from '@/config/db';
import { payments, webhookProcessing } from '@/db/schema';
import type { PaymentStatus, PaymentMethod } from '@/db/schema';
import { eq, and } from 'drizzle-orm';
import { logger } from '@/utils/logger';
import { env } from '@/config/env';
import { enrollCourseTransaction } from '@/transactions/enrollCourse.tx';
import { handleRefundWebhook } from '@/transactions/refund.tx';
import {
  sendPaymentReceipt,
  sendNotification,
} from '@/services/notification.service';

// Type constants for payment status
const CAPTURED_STATUS: PaymentStatus = 'captured';
const FAILED_STATUS: PaymentStatus = 'failed';

// Webhook processing status
const PROCESSING_STATUS = 'processing';
const COMPLETED_STATUS = 'completed';
const FAILED_STATUS_WEBHOOK = 'failed';

/**
 * Check if webhook event has already been processed
 */
async function isEventAlreadyProcessed(eventId: string): Promise<boolean> {
  const [existing] = await db
    .select()
    .from(webhookProcessing)
    .where(and(
      eq(webhookProcessing.webhookId, eventId),
      eq(webhookProcessing.status, COMPLETED_STATUS)
    ));

  return !!existing;
}

/**
 * Mark webhook event as processing
 */
async function markEventAsProcessing(eventId: string, eventType: string, payload: any): Promise<void> {
  const payloadHash = crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');

  await db.insert(webhookProcessing).values({
    webhookId: eventId,
    eventType,
    source: 'razorpay',
    payloadHash,
    status: PROCESSING_STATUS,
  }).onConflictDoNothing();
}

/**
 * Mark webhook event as completed
 */
async function markEventAsCompleted(eventId: string, resultId?: string, resultType?: string): Promise<void> {
  await db
    .update(webhookProcessing)
    .set({
      status: COMPLETED_STATUS,
      processedAt: new Date(),
      resultId,
      resultType,
    })
    .where(eq(webhookProcessing.webhookId, eventId));
}

/**
 * Mark webhook event as failed
 */
async function markEventAsFailed(eventId: string, errorMessage: string, errorCode?: string): Promise<void> {
  await db
    .update(webhookProcessing)
    .set({
      status: FAILED_STATUS_WEBHOOK,
      processedAt: new Date(),
      errorMessage,
      errorCode,
    })
    .where(eq(webhookProcessing.webhookId, eventId));
}

// Razorpay webhook event types
type WebhookEvent =
  | 'payment.captured'
  | 'payment.failed'
  | 'payment.authorized'
  | 'refund.created'
  | 'refund.processed'
  | 'refund.failed'
  | 'order.paid';

interface RazorpayWebhookPayload {
  entity: 'event';
  account_id: string;
  event: WebhookEvent;
  contains: string[];
  payload: {
    payment?: {
      entity: {
        id: string;
        amount: number;
        currency: string;
        status: string;
        order_id: string;
        method: string;
        email: string;
        contact: string;
        notes: Record<string, string>;
        error_code?: string;
        error_description?: string;
        error_reason?: string;
      };
    };
    refund?: {
      entity: {
        id: string;
        payment_id: string;
        amount: number;
        status: string;
      };
    };
    order?: {
      entity: {
        id: string;
        amount: number;
        status: string;
        notes: Record<string, string>;
      };
    };
  };
  created_at: number;
}

/**
 * Verify Razorpay webhook signature
 */
function verifyWebhookSignature(body: string, signature: string): boolean {
  const expectedSignature = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(body)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

/**
 * Map Razorpay method to our PaymentMethod type
 */
function mapPaymentMethod(method: string): PaymentMethod | null {
  const methodMap: Record<string, PaymentMethod> = {
    upi: 'upi',
    card: 'card',
    netbanking: 'netbanking',
    wallet: 'wallet',
    emi: 'emi',
  };
  return methodMap[method] ?? null;
}

/**
 * Main webhook handler
 */
export async function handleRazorpayWebhook(req: Request, res: Response): Promise<void> {
  const signature = req.headers['x-razorpay-signature'] as string;

  if (!signature) {
    logger.warn('Webhook received without signature');
    res.status(400).json({ error: 'Missing signature' });
    return;
  }

  // Get raw body for signature verification
  // rawBody is set by express.json verify option in app.ts
  const rawBody = req.rawBody?.toString('utf8') ?? JSON.stringify(req.body);

  // Verify signature
  if (!verifyWebhookSignature(rawBody, signature)) {
    logger.warn('Invalid webhook signature', {
      receivedSignature: signature.substring(0, 20) + '...',
    });
    res.status(401).json({ error: 'Invalid signature' });
    return;
  }

  const payload = req.body as RazorpayWebhookPayload;
  const eventType = payload.event;
  const eventId = payload.account_id;

  logger.info(`Razorpay webhook received: ${eventType}`, {
    eventId,
    createdAt: payload.created_at,
  });

  // Check idempotency - has this event already been processed?
  if (await isEventAlreadyProcessed(eventId)) {
    logger.info('Webhook event already processed (idempotent)', { eventId });
    res.status(200).json({ status: 'already_processed' });
    return;
  }

  // Mark event as processing
  await markEventAsProcessing(eventId, eventType, payload);

  try {
    let resultId: string | undefined;
    let resultType: string | undefined;

    switch (eventType) {
      case 'payment.captured':
        const captureResult = await handlePaymentCaptured(payload);
        if (captureResult?.enrollmentId) {
          resultId = captureResult.enrollmentId;
          resultType = 'enrollment';
        }
        break;

      case 'payment.failed':
        await handlePaymentFailed(payload);
        break;

      case 'payment.authorized':
        // Payment authorized but not captured - usually auto-captured
        logger.info('Payment authorized', {
          paymentId: payload.payload.payment?.entity.id,
        });
        break;

      case 'refund.processed':
        await handleRefundProcessed(payload);
        break;

      case 'refund.failed':
        await handleRefundFailed(payload);
        break;

      case 'order.paid':
        // Order is fully paid - could trigger enrollment here too
        logger.info('Order paid', {
          orderId: payload.payload.order?.entity.id,
        });
        break;

      default:
        logger.info(`Unhandled webhook event: ${eventType}`);
    }

    // Mark event as completed
    await markEventAsCompleted(eventId, resultId, resultType);

    // Always return 200 to acknowledge receipt
    // Razorpay will retry if we return non-2xx
    res.status(200).json({ received: true });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Webhook processing error', {
      error: errorMessage,
      event: eventType,
      eventId,
    });

    // Mark event as failed
    await markEventAsFailed(eventId, errorMessage);

    // Still return 200 to prevent retry loop for business logic errors
    // Only return 500 for infrastructure failures
    res.status(200).json({ received: true, error: 'Processing error logged' });
  }
}

/**
 * Handle successful payment capture
 *
 * This is where enrollment actually happens!
 * The webhook is the source of truth for payment status.
 */
async function handlePaymentCaptured(payload: RazorpayWebhookPayload): Promise<{ enrollmentId?: string } | undefined> {
  const paymentEntity = payload.payload.payment?.entity;

  if (!paymentEntity) {
    logger.error('Payment captured webhook missing payment entity');
    return;
  }

  const {
    id: razorpayPaymentId,
    order_id: razorpayOrderId,
    amount,
    method,
    email,
    contact,
    notes,
  } = paymentEntity;

  logger.info('Processing payment.captured', {
    razorpayPaymentId,
    razorpayOrderId,
    amount: amount / 100,
  });

  // Find payment by order_id
  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.razorpayOrderId, razorpayOrderId));

  if (!payment) {
    logger.error('Payment record not found for webhook', {
      razorpayOrderId,
      razorpayPaymentId,
    });
    return undefined;
  }

  // Idempotency check - already processed?
  if (payment.status === CAPTURED_STATUS && payment.razorpayPaymentId) {
    logger.info('Payment already processed (idempotent)', {
      paymentId: payment.id,
      razorpayPaymentId,
    });
    return { enrollmentId: undefined }; // Already processed
  }

  // Update payment status
  const mappedMethod = mapPaymentMethod(method);
  await db
    .update(payments)
    .set({
      status: CAPTURED_STATUS,
      razorpayPaymentId,
      method: mappedMethod,
      userEmail: email,
      userPhone: contact,
      webhookReceivedAt: new Date(),
      webhookAttempts: (payment.webhookAttempts ?? 0) + 1,
      completedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(payments.id, payment.id));

  // Extract enrollment info from notes
  const userId = notes?.user_id ?? payment.userId;
  const courseId = notes?.course_id ?? payment.courseId;
  const batchId = notes?.batch_id ?? payment.batchId;

  if (!userId || !courseId) {
    logger.error('Missing enrollment info in payment', {
      paymentId: payment.id,
      notes,
    });
    return undefined;
  }

  // Execute enrollment transaction
  const enrollmentResult = await enrollCourseTransaction({
    userId,
    courseId,
    batchId,
    paymentId: payment.id,
  });

  if (enrollmentResult.success) {
    logger.info('Enrollment successful via webhook', {
      enrollmentId: enrollmentResult.enrollmentId,
      paymentId: payment.id,
    });

    // Send payment receipt
    await sendPaymentReceipt(
      userId,
      amount / 100, // Convert paise to rupees
      notes?.course_title ?? 'Course',
      payment.receiptNumber ?? payment.id.substring(0, 8).toUpperCase()
    );

    return { enrollmentId: enrollmentResult.enrollmentId };
  } else {
    logger.error('Enrollment failed after successful payment', {
      paymentId: payment.id,
      error: enrollmentResult.error,
      errorCode: enrollmentResult.errorCode,
    });

    // Notify admin of failed enrollment
    // This needs manual intervention
    await sendNotification({
      userId: env.ADMIN_USER_ID || userId, // Fallback to user if no admin
      title: 'Enrollment Failed - Manual Review Required',
      message: `Payment ${payment.id} succeeded but enrollment failed: ${enrollmentResult.error}`,
      channels: ['inapp'],
      data: {
        paymentId: payment.id,
        userId,
        courseId,
        batchId,
        error: enrollmentResult.error,
      },
    });

    return { enrollmentId: undefined };
  }
}

/**
 * Handle failed payment
 */
async function handlePaymentFailed(payload: RazorpayWebhookPayload): Promise<void> {
  const paymentEntity = payload.payload.payment?.entity;

  if (!paymentEntity) {
    logger.error('Payment failed webhook missing payment entity');
    return;
  }

  const {
    id: razorpayPaymentId,
    order_id: razorpayOrderId,
    error_code,
    error_description,
    error_reason,
  } = paymentEntity;

  logger.info('Processing payment.failed', {
    razorpayPaymentId,
    razorpayOrderId,
    errorCode: error_code,
  });

  // Find payment by order_id
  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.razorpayOrderId, razorpayOrderId));

  if (!payment) {
    logger.warn('Payment record not found for failed webhook', {
      razorpayOrderId,
    });
    return;
  }

  // Update payment status
  await db
    .update(payments)
    .set({
      status: FAILED_STATUS,
      razorpayPaymentId,
      failureCode: error_code ?? null,
      failureReason: error_description ?? error_reason ?? 'Payment failed',
      webhookReceivedAt: new Date(),
      webhookAttempts: (payment.webhookAttempts ?? 0) + 1,
      updatedAt: new Date(),
    })
    .where(eq(payments.id, payment.id));

  // Notify user of failed payment
  await sendNotification({
    userId: payment.userId,
    title: 'Payment Failed',
    message: `Your payment could not be processed. ${error_description ?? 'Please try again or contact support.'}`,
    channels: ['inapp'],
    actionUrl: `/payment/retry/${payment.id}`,
    data: {
      paymentId: payment.id,
      errorCode: error_code,
    },
  });
}

/**
 * Handle successful refund
 */
async function handleRefundProcessed(payload: RazorpayWebhookPayload): Promise<void> {
  const refundEntity = payload.payload.refund?.entity;

  if (!refundEntity) {
    logger.error('Refund processed webhook missing refund entity');
    return;
  }

  const { id: refundId, payment_id: razorpayPaymentId, amount, status } = refundEntity;

  logger.info('Processing refund.processed', {
    refundId,
    razorpayPaymentId,
    amount: amount / 100,
  });

  await handleRefundWebhook({
    refundId,
    paymentId: razorpayPaymentId,
    status: 'processed',
    amount,
  });
}

/**
 * Handle failed refund
 */
async function handleRefundFailed(payload: RazorpayWebhookPayload): Promise<void> {
  const refundEntity = payload.payload.refund?.entity;

  if (!refundEntity) {
    logger.error('Refund failed webhook missing refund entity');
    return;
  }

  const { id: refundId, payment_id: razorpayPaymentId, amount } = refundEntity;

  logger.info('Processing refund.failed', {
    refundId,
    razorpayPaymentId,
  });

  await handleRefundWebhook({
    refundId,
    paymentId: razorpayPaymentId,
    status: 'failed',
    amount,
  });
}

/**
 * Verify payment signature (for frontend callback verification)
 *
 * This is used when the frontend receives the payment callback.
 * It verifies the payment was genuinely from Razorpay.
 * However, enrollment should ONLY happen via webhook.
 */
export function verifyPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const body = orderId + '|' + paymentId;
  const expectedSignature = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(body)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

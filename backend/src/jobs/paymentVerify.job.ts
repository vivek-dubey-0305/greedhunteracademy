/**
 * Payment Verification Job
 * 
 * Handles edge cases where webhook might have failed:
 * 1. Verify pending/authorized payments with Razorpay
 * 2. Expire stale orders
 * 3. Reconcile payment statuses
 */

import { db } from '../config/db';
import { payments } from '../db/schema';
import type { PaymentStatus } from '../db/schema/payments';
import { eq, and, lt, or } from 'drizzle-orm';
import * as razorpayService from '../services/razorpay.service'
import { enrollCourseTransaction } from '../transactions/enrollCourse.tx';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[PaymentVerifyJob]';

/**
 * Check pending payments with Razorpay API
 * If payment is captured but we didn't process it, trigger enrollment
 */
export async function verifyPendingPayments(): Promise<{
  verified: number;
  failed: number;
  enrolled: number;
}> {
  logger.info(`${LOG_PREFIX}/verifyPendingPayments: Starting verification`);

  try {
    let verified = 0;
    let failed = 0;
    let enrolled = 0;

    // Get payments in pending/authorized status that have razorpay IDs
    const pendingPayments = await db
      .select()
      .from(payments)
      .where(
        and(
          or(
            eq(payments.status, 'pending'),
            eq(payments.status, 'authorized')
          ),
          // Must have razorpay payment ID to verify
          // Use raw SQL for IS NOT NULL check
        )
      )
      .limit(100); // Process in batches

    for (const payment of pendingPayments) {
      if (!payment.razorpayPaymentId) {
        continue;
      }

      try {
        // Fetch payment from Razorpay
        const result = await razorpayService.fetchPayment(payment.razorpayPaymentId);

        if (!result.success || !result.payment) {
          logger.warn(`${LOG_PREFIX}/verifyPendingPayments: Could not fetch payment ${payment.razorpayPaymentId}`);
          continue;
        }

        const rzpPayment = result.payment;

        if (rzpPayment.status === 'captured') {
          // Payment was captured but we didn't process enrollment
          logger.info(`${LOG_PREFIX}/verifyPendingPayments: Found captured payment ${payment.id}, triggering enrollment`);

          // Update payment status first
          await db
            .update(payments)
            .set({
              status: 'captured' as PaymentStatus,
              method: rzpPayment.method,
              webhookReceivedAt: new Date(),
              completedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(eq(payments.id, payment.id));

          // Trigger enrollment
          const enrollResult = await enrollCourseTransaction({
            userId: payment.userId,
            courseId: payment.courseId,
            batchId: payment.batchId ?? undefined,
            paymentId: payment.id,
          });

          if (enrollResult.success) {
            enrolled++;
            logger.info(`${LOG_PREFIX}/verifyPendingPayments: Enrolled user ${payment.userId}`);
          }

          verified++;
        } else if (rzpPayment.status === 'failed') {
          // Update as failed
          await db
            .update(payments)
            .set({
              status: 'failed' as PaymentStatus,
              failureReason: rzpPayment.error_description || 'Payment failed',
              failureCode: rzpPayment.error_code,
              updatedAt: new Date(),
            })
            .where(eq(payments.id, payment.id));

          failed++;
        }
      } catch (error) {
        logger.error(`${LOG_PREFIX}/verifyPendingPayments: Error verifying ${payment.id}`, { error });
      }
    }

    logger.info(`${LOG_PREFIX}/verifyPendingPayments: Completed`, { verified, failed, enrolled });

    return { verified, failed, enrolled };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/verifyPendingPayments: Error`, { error });
    throw error;
  }
}

/**
 * Expire stale payment orders
 * Orders older than expiry time should be marked as expired
 */
export async function expireStaleOrders(): Promise<{ expired: number }> {
  logger.info(`${LOG_PREFIX}/expireStaleOrders: Starting expiry check`);

  try {
    const now = new Date();

    // Get created orders that have passed their expiry time
    const staleOrders = await db
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.status, 'created'),
          lt(payments.expiresAt, now)
        )
      )
      .limit(500);

    let expired = 0;

    for (const order of staleOrders) {
      await db
        .update(payments)
        .set({
          status: 'expired' as PaymentStatus,
          failureReason: 'Order expired - not completed within time limit',
          updatedAt: new Date(),
        })
        .where(eq(payments.id, order.id));

      expired++;
    }

    logger.info(`${LOG_PREFIX}/expireStaleOrders: Expired ${expired} orders`);

    return { expired };
  } catch (error) {
    logger.error(`${LOG_PREFIX}/expireStaleOrders: Error`, { error });
    throw error;
  }
}

/**
 * Main job runner
 */
export async function runPaymentVerifyJob(): Promise<void> {
  logger.info(`${LOG_PREFIX}/runPaymentVerifyJob: Starting payment verification job`);

  try {
    const verifyResult = await verifyPendingPayments();
    const expireResult = await expireStaleOrders();

    logger.info(`${LOG_PREFIX}/runPaymentVerifyJob: Completed`, {
      verified: verifyResult.verified,
      failed: verifyResult.failed,
      enrolled: verifyResult.enrolled,
      expired: expireResult.expired,
    });
  } catch (error) {
    logger.error(`${LOG_PREFIX}/runPaymentVerifyJob: Job failed`, { error });
  }
}

/**
 * Schedule interval (recommended: every 10 minutes)
 */
export const PAYMENT_VERIFY_JOB_INTERVAL = 10 * 60 * 1000; // 10 minutes

/**
 * Razorpay Service
 * Handles Razorpay API interactions
 */

import { razorpay, createOrderOptions } from '../config/razorpay';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[RazorpayService]';

/**
 * Create a Razorpay order
 */
export async function createOrder(amount: number, currency: string = 'INR', receipt?: string): Promise<{ success: boolean; order?: any }> {
  try {
    const orderOptions = createOrderOptions(amount, currency, receipt);
    const order = await razorpay.orders.create(orderOptions);
    return { success: true, order };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Failed to create order`, { error, amount, currency, receipt });
    return { success: false };
  }
}

/**
 * Fetch payment details from Razorpay
 */
export async function fetchPayment(paymentId: string): Promise<{ success: boolean; payment?: any }> {
  try {
    const payment = await razorpay.payments.fetch(paymentId);
    return { success: true, payment };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Failed to fetch payment ${paymentId}`, { error });
    return { success: false };
  }
}
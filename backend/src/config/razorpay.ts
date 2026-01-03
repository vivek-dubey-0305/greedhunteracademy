import Razorpay from 'razorpay';
import crypto from 'crypto';
import { env } from './env';

// Initialize Razorpay instance
export const razorpay = new Razorpay({
  key_id: env.RAZORPAY_KEY_ID,
  key_secret: env.RAZORPAY_KEY_SECRET,
});

// Verify webhook signature
export const verifyWebhookSignature = (
  body: string,
  signature: string,
  secret: string = env.RAZORPAY_WEBHOOK_SECRET
): boolean => {
  try {
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  } catch (error) {
    console.error('Webhook signature verification failed:', error);
    return false;
  }
};

// Generate order options
export const createOrderOptions = (
  amount: number,
  currency: string = 'INR',
  receipt?: string
) => {
  return {
    amount: Math.round(amount * 100), // Convert to paisa
    currency,
    receipt: receipt || `rcpt_${Date.now()}`,
  };
};

// Validate payment amount
export const validatePaymentAmount = (
  orderAmount: number,
  paymentAmount: number
): boolean => {
  return Math.abs(orderAmount - paymentAmount) < 0.01; // Allow small floating point differences
};

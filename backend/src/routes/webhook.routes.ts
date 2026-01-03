/**
 * Webhook Routes
 * External webhook endpoints (Razorpay, etc.)
 */

import { Router, raw } from 'express';
import { handleRazorpayWebhook } from '../webhooks/razorpay.webhook';

const router = Router();

// Razorpay webhook - use raw body parser for signature verification
router.post('/razorpay', raw({ type: 'application/json' }), handleRazorpayWebhook);

export default router;

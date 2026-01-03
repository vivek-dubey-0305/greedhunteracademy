/**
 * Webhook Retry Service
 * Handles failed webhook processing with exponential backoff
 * 
 * Features:
 * - Exponential backoff retry strategy
 * - Dead letter queue for failed webhooks
 * - Persistent storage in Redis
 * - Manual retry capability
 */

import { getRedisClient } from '../config/redis';
import config from '../config/config';
import { logger } from '../utils/logger';

const LOG_PREFIX = '[WebhookRetry]';

// Redis keys
const RETRY_QUEUE_KEY = 'gh:webhook:retry:queue';
const FAILED_QUEUE_KEY = 'gh:webhook:failed:queue';
const PROCESSING_KEY = 'gh:webhook:processing';

export interface WebhookPayload {
  id: string;
  type: string;
  source: 'razorpay' | 'other';
  payload: unknown;
  signature?: string;
  receivedAt: string;
  attempts: number;
  lastAttempt?: string;
  nextRetryAt?: string;
  error?: string;
}

/**
 * Add webhook to retry queue
 */
export async function queueWebhookForRetry(
  webhook: Omit<WebhookPayload, 'attempts' | 'id'> & { id?: string }
): Promise<string> {
  const redis = getRedisClient();
  
  const id = webhook.id || `wh_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  
  const payload: WebhookPayload = {
    ...webhook,
    id,
    attempts: 0,
    receivedAt: webhook.receivedAt || new Date().toISOString(),
  };

  try {
    await redis.hSet(RETRY_QUEUE_KEY, id, JSON.stringify(payload));
    logger.info(`${LOG_PREFIX} Queued webhook for retry`, { id, type: webhook.type });
    return id;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Failed to queue webhook`, { error, id });
    throw error;
  }
}

/**
 * Get webhook from retry queue
 */
export async function getQueuedWebhook(id: string): Promise<WebhookPayload | null> {
  const redis = getRedisClient();
  
  try {
    const data = await redis.hGet(RETRY_QUEUE_KEY, id);
    if (!data) return null;
    return JSON.parse(data);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Failed to get queued webhook`, { error, id });
    return null;
  }
}

/**
 * Get all webhooks pending retry
 */
export async function getPendingWebhooks(): Promise<WebhookPayload[]> {
  const redis = getRedisClient();
  
  try {
    const data = await redis.hGetAll(RETRY_QUEUE_KEY);
    return Object.values(data).map(item => JSON.parse(item));
  } catch (error) {
    logger.error(`${LOG_PREFIX} Failed to get pending webhooks`, { error });
    return [];
  }
}

/**
 * Calculate next retry time with exponential backoff
 */
function calculateNextRetryTime(attempts: number): Date {
  const baseDelay = config.webhook.razorpay.retryDelay;
  const delay = baseDelay * Math.pow(2, attempts);
  const maxDelay = 60 * 60 * 1000; // 1 hour max
  
  return new Date(Date.now() + Math.min(delay, maxDelay));
}

/**
 * Record retry attempt
 */
export async function recordRetryAttempt(
  id: string,
  success: boolean,
  error?: string
): Promise<void> {
  const redis = getRedisClient();
  
  try {
    const webhook = await getQueuedWebhook(id);
    if (!webhook) {
      logger.warn(`${LOG_PREFIX} Webhook not found for retry recording`, { id });
      return;
    }

    webhook.attempts++;
    webhook.lastAttempt = new Date().toISOString();

    if (success) {
      // Remove from retry queue on success
      await redis.hDel(RETRY_QUEUE_KEY, id);
      logger.info(`${LOG_PREFIX} Webhook processed successfully`, { id, attempts: webhook.attempts });
      return;
    }

    // Check if max retries exceeded
    if (webhook.attempts >= config.webhook.razorpay.maxRetries) {
      // Move to failed queue (dead letter queue)
      webhook.error = error || 'Max retries exceeded';
      await redis.hDel(RETRY_QUEUE_KEY, id);
      await redis.hSet(FAILED_QUEUE_KEY, id, JSON.stringify(webhook));
      
      logger.error(`${LOG_PREFIX} Webhook moved to failed queue`, {
        id,
        attempts: webhook.attempts,
        error: webhook.error,
      });
      return;
    }

    // Update for next retry
    webhook.error = error;
    webhook.nextRetryAt = calculateNextRetryTime(webhook.attempts).toISOString();
    
    await redis.hSet(RETRY_QUEUE_KEY, id, JSON.stringify(webhook));
    
    logger.info(`${LOG_PREFIX} Scheduled webhook retry`, {
      id,
      attempts: webhook.attempts,
      nextRetryAt: webhook.nextRetryAt,
    });
  } catch (err) {
    logger.error(`${LOG_PREFIX} Failed to record retry attempt`, { error: err, id });
  }
}

/**
 * Get webhooks ready for retry
 */
export async function getWebhooksReadyForRetry(): Promise<WebhookPayload[]> {
  const pending = await getPendingWebhooks();
  const now = new Date();
  
  return pending.filter(webhook => {
    if (!webhook.nextRetryAt) return true; // First attempt
    return new Date(webhook.nextRetryAt) <= now;
  });
}

/**
 * Get failed webhooks (dead letter queue)
 */
export async function getFailedWebhooks(): Promise<WebhookPayload[]> {
  const redis = getRedisClient();
  
  try {
    const data = await redis.hGetAll(FAILED_QUEUE_KEY);
    return Object.values(data).map(item => JSON.parse(item));
  } catch (error) {
    logger.error(`${LOG_PREFIX} Failed to get failed webhooks`, { error });
    return [];
  }
}

/**
 * Retry a failed webhook manually
 */
export async function retryFailedWebhook(id: string): Promise<boolean> {
  const redis = getRedisClient();
  
  try {
    const data = await redis.hGet(FAILED_QUEUE_KEY, id);
    if (!data) {
      logger.warn(`${LOG_PREFIX} Failed webhook not found`, { id });
      return false;
    }

    const webhook = JSON.parse(data) as WebhookPayload;
    
    // Reset attempts and move back to retry queue
    webhook.attempts = 0;
    webhook.error = undefined;
    webhook.nextRetryAt = undefined;
    
    await redis.hDel(FAILED_QUEUE_KEY, id);
    await redis.hSet(RETRY_QUEUE_KEY, id, JSON.stringify(webhook));
    
    logger.info(`${LOG_PREFIX} Failed webhook queued for manual retry`, { id });
    return true;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Failed to retry webhook`, { error, id });
    return false;
  }
}

/**
 * Clear failed webhook from dead letter queue
 */
export async function clearFailedWebhook(id: string): Promise<boolean> {
  const redis = getRedisClient();
  
  try {
    const result = await redis.hDel(FAILED_QUEUE_KEY, id);
    logger.info(`${LOG_PREFIX} Cleared failed webhook`, { id, success: result > 0 });
    return result > 0;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Failed to clear webhook`, { error, id });
    return false;
  }
}

/**
 * Get retry queue stats
 */
export async function getRetryStats(): Promise<{
  pending: number;
  failed: number;
  processing: number;
}> {
  const redis = getRedisClient();
  
  try {
    const [pending, failed, processing] = await Promise.all([
      redis.hLen(RETRY_QUEUE_KEY),
      redis.hLen(FAILED_QUEUE_KEY),
      redis.sCard(PROCESSING_KEY),
    ]);

    return { pending, failed, processing };
  } catch (error) {
    logger.error(`${LOG_PREFIX} Failed to get stats`, { error });
    return { pending: 0, failed: 0, processing: 0 };
  }
}

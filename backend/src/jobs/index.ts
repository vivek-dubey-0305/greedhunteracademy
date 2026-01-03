/**
 * Jobs Index
 * Central export and initialization for all background jobs
 */

import { scheduler } from './scheduler';
import { runBatchLockJob, BATCH_LOCK_JOB_INTERVAL } from './batchLock.job';
import { runPaymentVerifyJob, PAYMENT_VERIFY_JOB_INTERVAL } from './paymentVerify.job';
import { runCleanupJob, CLEANUP_JOB_INTERVAL } from './cleanup.job';
import { runNotificationJob, NOTIFICATION_JOB_INTERVAL } from './notification.job';
import { logger } from '../utils/logger';
import { env } from '../config/env';

/**
 * Initialize and start all background jobs
 * Only runs in production by default
 * @param forceStart - Start jobs even in development
 */
export function initializeJobs(forceStart = false): void {
  const shouldStart = env.NODE_ENV === 'production' || forceStart;

  if (!shouldStart) {
    logger.info('[Jobs] Skipping job initialization in development mode');
    return;
  }

  logger.info('[Jobs] Initializing background jobs...');

  // Register all jobs
  scheduler.register('batch-lock', BATCH_LOCK_JOB_INTERVAL, runBatchLockJob);
  scheduler.register('payment-verify', PAYMENT_VERIFY_JOB_INTERVAL, runPaymentVerifyJob);
  scheduler.register('cleanup', CLEANUP_JOB_INTERVAL, runCleanupJob);
  scheduler.register('notification', NOTIFICATION_JOB_INTERVAL, runNotificationJob);

  // Start the scheduler
  scheduler.start(true); // Run immediately on start

  logger.info('[Jobs] All background jobs initialized and started');
}

/**
 * Stop all background jobs
 */
export function stopJobs(): void {
  logger.info('[Jobs] Stopping all background jobs...');
  scheduler.stop();
  logger.info('[Jobs] All jobs stopped');
}

/**
 * Get job status for monitoring
 */
export function getJobStatus() {
  return scheduler.getStatus();
}

/**
 * Manually trigger a specific job
 * @param jobName - Name of the job to run
 */
export async function triggerJob(jobName: string): Promise<void> {
  await scheduler.runJob(jobName);
}

// Re-export individual jobs for direct access
export {
  runBatchLockJob,
  BATCH_LOCK_JOB_INTERVAL,
  runPaymentVerifyJob,
  PAYMENT_VERIFY_JOB_INTERVAL,
  runCleanupJob,
  CLEANUP_JOB_INTERVAL,
  runNotificationJob,
  NOTIFICATION_JOB_INTERVAL,
  scheduler,
};

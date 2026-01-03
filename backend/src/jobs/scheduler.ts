/**
 * Job Scheduler
 * Centralized job scheduling and management
 */

import { logger } from '../utils/logger';

interface ScheduledJob {
  name: string;
  intervalMs: number;
  task: () => Promise<void>;
  interval?: ReturnType<typeof setInterval>;
  lastRun?: Date;
  lastDuration?: number;
  runCount: number;
  errorCount: number;
  isRunning: boolean;
}

/**
 * Job Scheduler class
 * Manages scheduled background jobs with monitoring
 */
export class JobScheduler {
  private jobs: Map<string, ScheduledJob> = new Map();
  private isStarted: boolean = false;

  /**
   * Register a job
   * @param name - Unique job name
   * @param intervalMs - Interval in milliseconds
   * @param task - Async function to execute
   */
  register(name: string, intervalMs: number, task: () => Promise<void>): void {
    if (this.jobs.has(name)) {
      logger.warn(`[JobScheduler] Job ${name} already registered, skipping`);
      return;
    }

    this.jobs.set(name, {
      name,
      intervalMs,
      task,
      runCount: 0,
      errorCount: 0,
      isRunning: false,
    });

    logger.info(`[JobScheduler] Registered job: ${name} (interval: ${intervalMs / 1000}s)`);
  }

  /**
   * Start all registered jobs
   * @param runImmediately - Whether to run jobs immediately on start
   */
  start(runImmediately = true): void {
    if (this.isStarted) {
      logger.warn('[JobScheduler] Scheduler already started');
      return;
    }

    logger.info('[JobScheduler] Starting scheduler...');

    for (const [name, job] of this.jobs) {
      // Run immediately if requested
      if (runImmediately) {
        this.runJob(name).catch(() => {});
      }

      // Schedule recurring runs
      job.interval = setInterval(() => {
        this.runJob(name).catch(() => {});
      }, job.intervalMs);

      logger.info(`[JobScheduler] Started job: ${name}`);
    }

    this.isStarted = true;
    logger.info(`[JobScheduler] Scheduler started with ${this.jobs.size} jobs`);
  }

  /**
   * Stop all jobs
   */
  stop(): void {
    if (!this.isStarted) {
      return;
    }

    logger.info('[JobScheduler] Stopping scheduler...');

    for (const [name, job] of this.jobs) {
      if (job.interval) {
        clearInterval(job.interval);
        job.interval = undefined;
      }
      logger.info(`[JobScheduler] Stopped job: ${name}`);
    }

    this.isStarted = false;
    logger.info('[JobScheduler] Scheduler stopped');
  }

  /**
   * Stop a specific job
   * @param name - Job name to stop
   */
  stopJob(name: string): void {
    const job = this.jobs.get(name);
    if (!job) {
      logger.warn(`[JobScheduler] Job ${name} not found`);
      return;
    }

    if (job.interval) {
      clearInterval(job.interval);
      job.interval = undefined;
      logger.info(`[JobScheduler] Stopped job: ${name}`);
    }
  }

  /**
   * Run a specific job immediately
   * @param name - Job name to run
   */
  async runJob(name: string): Promise<void> {
    const job = this.jobs.get(name);
    if (!job) {
      logger.warn(`[JobScheduler] Job ${name} not found`);
      return;
    }

    // Skip if already running (prevent overlap)
    if (job.isRunning) {
      logger.debug(`[JobScheduler] Job ${name} is already running, skipping`);
      return;
    }

    job.isRunning = true;
    const startTime = Date.now();

    try {
      logger.debug(`[JobScheduler] Running job: ${name}`);
      await job.task();
      
      job.runCount++;
      job.lastRun = new Date();
      job.lastDuration = Date.now() - startTime;
      
      logger.debug(`[JobScheduler] Job ${name} completed in ${job.lastDuration}ms`);
    } catch (error) {
      job.errorCount++;
      logger.error(`[JobScheduler] Job ${name} failed:`, error);
    } finally {
      job.isRunning = false;
    }
  }

  /**
   * Get status of all jobs
   */
  getStatus(): Array<{
    name: string;
    intervalMs: number;
    isRunning: boolean;
    lastRun?: Date;
    lastDuration?: number;
    runCount: number;
    errorCount: number;
  }> {
    return Array.from(this.jobs.values()).map(job => ({
      name: job.name,
      intervalMs: job.intervalMs,
      isRunning: job.isRunning,
      lastRun: job.lastRun,
      lastDuration: job.lastDuration,
      runCount: job.runCount,
      errorCount: job.errorCount,
    }));
  }

  /**
   * Get job names
   */
  getJobNames(): string[] {
    return Array.from(this.jobs.keys());
  }

  /**
   * Check if scheduler is running
   */
  isRunning(): boolean {
    return this.isStarted;
  }
}

// Singleton instance
export const scheduler = new JobScheduler();

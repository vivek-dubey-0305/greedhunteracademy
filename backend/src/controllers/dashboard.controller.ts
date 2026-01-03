/**
 * Dashboard Controller
 * Admin dashboard endpoints for aggregated statistics
 */

import { Request, Response } from 'express';
import * as dashboardService from '../services/dashboard.service';
import { successResponse, errorResponse } from '../utils/response';
import { logger } from '../utils/logger';
import { getRequiredParam } from '@/utils/requestHelpers';

const LOG_PREFIX = '[DashboardController]';

/**
 * Get overview statistics
 */
export async function getOverviewStats(req: Request, res: Response): Promise<void> {
  try {
    const stats = await dashboardService.getOverviewStats();
    successResponse(res, 'Overview stats retrieved successfully', stats);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting overview stats`, { error });
    errorResponse(res, 'Failed to get overview stats', 500);
  }
}

/**
 * Get revenue analytics
 */
export async function getRevenueAnalytics(req: Request, res: Response): Promise<void> {
  try {
    const { startDate, endDate, groupBy } = req.query;

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const analytics = await dashboardService.getRevenueAnalytics(
      start,
      end,
      (groupBy as 'day' | 'week' | 'month') || 'day'
    );

    successResponse(res, 'Revenue analytics retrieved successfully', analytics);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting revenue analytics`, { error });
    errorResponse(res, 'Failed to get revenue analytics', 500);
  }
}

/**
 * Get enrollment analytics
 */
export async function getEnrollmentAnalytics(req: Request, res: Response): Promise<void> {
  try {
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const analytics = await dashboardService.getEnrollmentAnalytics(start, end);

    successResponse(res, 'Enrollment analytics retrieved successfully', analytics);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting enrollment analytics`, { error });
    errorResponse(res, 'Failed to get enrollment analytics', 500);
  }
}

/**
 * Get top performing courses
 */
export async function getTopCourses(req: Request, res: Response): Promise<void> {
  try {
    const { limit } = req.query;

    const topCourses = await dashboardService.getTopCourses(
      limit ? parseInt(limit as string, 10) : 10
    );

    successResponse(res, 'Top courses retrieved successfully', topCourses);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting top courses`, { error });
    errorResponse(res, 'Failed to get top courses', 500);
  }
}

/**
 * Get recent activity
 */
export async function getRecentActivity(req: Request, res: Response): Promise<void> {
  try {
    const { limit } = req.query;

    const activity = await dashboardService.getRecentActivity(
      limit ? parseInt(limit as string, 10) : 20
    );

    successResponse(res, 'Recent activity retrieved successfully', activity);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting recent activity`, { error });
    errorResponse(res, 'Failed to get recent activity', 500);
  }
}

/**
 * Get user growth analytics
 */
export async function getUserGrowthAnalytics(req: Request, res: Response): Promise<void> {
  try {
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const analytics = await dashboardService.getUserGrowthAnalytics(start, end);

    successResponse(res, 'User growth analytics retrieved successfully', analytics);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting user growth analytics`, { error });
    errorResponse(res, 'Failed to get user growth analytics', 500);
  }
}

/**
 * Get support statistics
 */
export async function getSupportStats(req: Request, res: Response): Promise<void> {
  try {
    const stats = await dashboardService.getSupportStats();
    successResponse(res, 'Support stats retrieved successfully', stats);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting support stats`, { error });
    errorResponse(res, 'Failed to get support stats', 500);
  }
}

/**
 * Get engagement metrics
 */
export async function getEngagementMetrics(req: Request, res: Response): Promise<void> {
  try {
    const metrics = await dashboardService.getEngagementMetrics();
    successResponse(res, 'Engagement metrics retrieved successfully', metrics);
  } catch (error) {
    logger.error(`${LOG_PREFIX} Error getting engagement metrics`, { error });
    errorResponse(res, 'Failed to get engagement metrics', 500);
  }
}

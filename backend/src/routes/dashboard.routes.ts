/**
 * Dashboard Routes
 * Admin dashboard analytics endpoints
 */

import { Router } from 'express';
import * as dashboardController from '../controllers/dashboard.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateQuery } from '../middlewares/validate.middleware';
import { z } from 'zod';

const router = Router();

// Date range query schema
const dateRangeSchema = z.object({
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  groupBy: z.enum(['day', 'week', 'month']).optional(),
});

// Limit query schema
const limitQuerySchema = z.object({
  limit: z.string().regex(/^\d+$/).optional(),
});

// All dashboard routes are admin only
router.use(authenticate, requireAdmin);

// Overview
router.get('/overview', dashboardController.getOverviewStats);

// Analytics
router.get('/analytics/revenue', validateQuery(dateRangeSchema), dashboardController.getRevenueAnalytics);
router.get('/analytics/enrollments', validateQuery(dateRangeSchema), dashboardController.getEnrollmentAnalytics);
router.get('/analytics/users', validateQuery(dateRangeSchema), dashboardController.getUserGrowthAnalytics);

// Top performers
router.get('/top-courses', validateQuery(limitQuerySchema), dashboardController.getTopCourses);

// Activity
router.get('/activity', validateQuery(limitQuerySchema), dashboardController.getRecentActivity);

// Support & Engagement
router.get('/support', dashboardController.getSupportStats);
router.get('/engagement', dashboardController.getEngagementMetrics);

export default router;

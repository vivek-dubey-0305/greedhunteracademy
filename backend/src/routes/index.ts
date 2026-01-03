/**
 * Routes Index
 * Central router that mounts all route modules
 */

import { Router } from 'express';

// Route imports
import authRoutes from './auth.routes';
import adminRoutes from './admin.routes';
import userRoutes from './user.routes';
import courseRoutes from './course.routes';
import enrollmentRoutes from './enrollment.routes';
import paymentRoutes from './payment.routes';
import batchRoutes from './batch.routes';
import quizRoutes from './quiz.routes';
import assignmentRoutes from './assignment.routes';
import communityRoutes from './community.routes';
import announcementRoutes from './announcement.routes';
import notificationRoutes from './notification.routes';
import ticketRoutes from './ticket.routes';
import reviewRoutes from './review.routes';
import certificateRoutes from './certificate.routes';
import couponRoutes from './coupon.routes';
import progressRoutes from './progress.routes';
import dashboardRoutes from './dashboard.routes';
import webhookRoutes from './webhook.routes';

const router = Router();

// Mount routes
router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/users', userRoutes);
router.use('/courses', courseRoutes);
router.use('/enrollments', enrollmentRoutes);
router.use('/payments', paymentRoutes);
router.use('/batches', batchRoutes);
router.use('/quizzes', quizRoutes);
router.use('/assignments', assignmentRoutes);
router.use('/community', communityRoutes);
router.use('/announcements', announcementRoutes);
router.use('/notifications', notificationRoutes);
router.use('/tickets', ticketRoutes);
router.use('/reviews', reviewRoutes);
router.use('/certificates', certificateRoutes);
router.use('/coupons', couponRoutes);
router.use('/progress', progressRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/webhooks', webhookRoutes);

export default router;

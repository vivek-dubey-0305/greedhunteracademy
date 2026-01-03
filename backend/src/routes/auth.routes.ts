/**
 * Auth Routes
 * Authentication endpoints
 */

import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validateBody } from '../middlewares/validate.middleware';
import {
  signupSchema,
  loginSchema,
  refreshTokenSchema,
  sendOtpSchema,
  verifyOtpSchema,
  resetPasswordSchema,
  changePasswordSchema,
  forgotPasswordSchema,
} from '../validators/auth.schema';
import { strictAuthLimiter, passwordResetLimiter } from '../middlewares/rateLimit.middleware';

const router = Router();

// Public routes
router.post('/signup', strictAuthLimiter, validateBody(signupSchema), authController.signup);
router.post('/login', strictAuthLimiter, validateBody(loginSchema), authController.login);
router.post('/refresh', validateBody(refreshTokenSchema), authController.refresh);
router.post('/send-otp', passwordResetLimiter, validateBody(sendOtpSchema), authController.sendOtp);
router.post('/forgot-password', passwordResetLimiter, validateBody(forgotPasswordSchema), authController.forgotPassword);
router.post('/verify-otp', validateBody(verifyOtpSchema), authController.verifyOtp);
router.post('/reset-password', passwordResetLimiter, validateBody(resetPasswordSchema), authController.resetPassword);

// Protected routes
router.post('/logout', authenticate, authController.logout);
router.post('/change-password', authenticate, validateBody(changePasswordSchema), authController.changePassword);
router.get('/me', authenticate, authController.me);

export default router;

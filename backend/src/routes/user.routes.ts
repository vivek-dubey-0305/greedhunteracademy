/**
 * User Routes
 * User management endpoints
 */

import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateQuery, validateParams } from '../middlewares/validate.middleware';
import { avatarUploader } from '../middlewares/fileUpload.middleware';
import { paginationSchema, idParamSchema } from '../validators/common.schema';
import { z } from 'zod';

const router = Router();

// Profile update schema
const updateProfileSchema = z.object({
  name: z.string().min(2).max(255).optional(),
  phone: z.string().regex(/^[6-9]\d{9}$/).optional(),
});

// Create user schema (admin)
const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2).max(255).optional(),
  phone: z.string().regex(/^[6-9]\d{9}$/).optional(),
  role: z.enum(['student', 'instructor', 'admin']).optional(),
});

// Update user schema (admin)
const updateUserSchema = z.object({
  name: z.string().min(2).max(255).optional(),
  phone: z.string().regex(/^[6-9]\d{9}$/).optional(),
  role: z.enum(['student', 'instructor', 'admin']).optional(),
  isEmailVerified: z.boolean().optional(),
  isPhoneVerified: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

// Block user schema
const blockUserSchema = z.object({
  isBlocked: z.boolean(),
});

// User filters schema
const userFiltersSchema = paginationSchema.extend({
  search: z.string().optional(),
  role: z.enum(['student', 'instructor', 'admin']).optional(),
  isBlocked: z.string().optional(),
  isActive: z.string().optional(),
  isEmailVerified: z.string().optional(),
});

// All routes require authentication
router.use(authenticate);

// User profile routes (for authenticated users)
router.get('/profile', userController.getProfile);
router.put('/profile', validateBody(updateProfileSchema), userController.updateProfile);
router.post('/avatar', avatarUploader, userController.uploadAvatar);

// Admin routes
router.get('/', requireAdmin, validateQuery(userFiltersSchema), userController.getUsers);
router.post('/', requireAdmin, validateBody(createUserSchema), userController.createUser);
router.get('/:id', requireAdmin, validateParams(idParamSchema), userController.getUserById);
router.put('/:id', requireAdmin, validateParams(idParamSchema), validateBody(updateUserSchema), userController.updateUser);
router.patch('/:id/block', requireAdmin, validateParams(idParamSchema), validateBody(blockUserSchema), userController.blockUser);
router.delete('/:id', requireAdmin, validateParams(idParamSchema), userController.deleteUser);

export default router;

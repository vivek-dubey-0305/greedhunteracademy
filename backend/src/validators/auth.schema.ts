/**
 * Auth Validators
 * Zod schemas for authentication endpoints
 */

import { z } from 'zod';
import { emailSchema, passwordSchema, phoneSchema } from './common.schema';

// OTP schema
const otpSchema = z
  .string()
  .length(6, 'OTP must be 6 digits')
  .regex(/^\d+$/, 'OTP must contain only numbers');

// ==========================================
// Signup Schema
// ==========================================
export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(255, 'Name must be less than 255 characters')
    .optional(),
  phone: phoneSchema,
});

export type SignupInput = z.infer<typeof signupSchema>;

// ==========================================
// Login Schema
// ==========================================
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;

// ==========================================
// Refresh Token Schema
// ==========================================
export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

// ==========================================
// Send OTP Schema
// ==========================================
export const sendOtpSchema = z.object({
  email: emailSchema,
  type: z.enum(['verify_email', 'reset_password']),
});

export type SendOtpInput = z.infer<typeof sendOtpSchema>;

// ==========================================
// Verify OTP Schema
// ==========================================
export const verifyOtpSchema = z.object({
  email: emailSchema,
  otp: otpSchema,
  type: z.enum(['verify_email', 'reset_password']),
});

export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

// ==========================================
// Reset Password Schema
// ==========================================
export const resetPasswordSchema = z.object({
  email: emailSchema,
  otp: otpSchema,
  newPassword: passwordSchema,
});

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

// ==========================================
// Change Password Schema
// ==========================================
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
});

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

// ==========================================
// Forgot Password Schema
// ==========================================
export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

// ==========================================
// Validation Middleware Helper
// ==========================================
// NOTE: Use centralized validateBody from validate.middleware.ts instead

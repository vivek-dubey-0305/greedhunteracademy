/**
 * Email Service
 * Handles all email sending operations using templates
 */

import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import {
  emailVerificationOtp,
  welcomeEmail,
  passwordResetOtp,
  passwordChangedConfirmation,
  enrollmentConfirmation,
  paymentReceipt,
} from '../utils/emailTemplates';

const LOG_PREFIX = '[EmailService]';

// Create transporter
const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_PORT === 465,
  auth: {
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
  },
});

// Verify transporter on startup
transporter.verify((error) => {
  if (error) {
    logger.warn(`${LOG_PREFIX} Email transporter not configured`, { error: error.message });
  } else {
    logger.info(`${LOG_PREFIX} Email transporter ready`);
  }
});

interface SendEmailParams {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Send email
 */
export async function sendEmail(params: SendEmailParams): Promise<boolean> {
  try {
    await transporter.sendMail({
      from: `"${env.APP_NAME}" <${env.SMTP_FROM || env.SMTP_USER}>`,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    logger.info(`${LOG_PREFIX} Email sent successfully`, { to: params.to, subject: params.subject });
    return true;
  } catch (error) {
    logger.error(`${LOG_PREFIX} Failed to send email`, { error, to: params.to });
    return false;
  }
}

/**
 * Send OTP email
 */
export async function sendOtpEmail(email: string, otp: string, purpose: 'verification' | 'reset'): Promise<boolean> {
  const frontendUrl = env.FRONTEND_URL || 'https://greedhunteracademy.com';
  const name = email.split('@')[0] || 'User';
  
  const template = purpose === 'reset' 
    ? passwordResetOtp({ name, otp, expiresInMinutes: 5, frontendUrl })
    : emailVerificationOtp({ name, otp, expiresInMinutes: 5, frontendUrl });
  
  return sendEmail({
    to: email,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });
}

/**
 * Send welcome email
 */
export async function sendWelcomeEmail(email: string, name: string): Promise<boolean> {
  const frontendUrl = env.FRONTEND_URL || 'https://greedhunteracademy.com';
  const template = welcomeEmail({ name, email, frontendUrl });
  return sendEmail({
    to: email,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });
}

/**
 * Send password reset email
 */
export async function sendPasswordResetEmail(email: string, otp: string, name: string): Promise<boolean> {
  const frontendUrl = env.FRONTEND_URL || 'https://greedhunteracademy.com';
  const template = passwordResetOtp({ name, otp, expiresInMinutes: 5, frontendUrl });
  return sendEmail({
    to: email,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });
}

/**
 * Send password changed confirmation email
 */
export async function sendPasswordChangedEmail(email: string, name: string): Promise<boolean> {
  const frontendUrl = env.FRONTEND_URL || 'https://greedhunteracademy.com';
  const template = passwordChangedConfirmation({ name, changedAt: new Date(), frontendUrl });
  return sendEmail({
    to: email,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });
}

/**
 * Send enrollment confirmation email
 */
export async function sendEnrollmentEmail(
  email: string,
  name: string,
  courseName: string,
  courseId: string,
  amount?: number,
  transactionId?: string
): Promise<boolean> {
  const frontendUrl = env.FRONTEND_URL || 'https://greedhunteracademy.com';
  const template = enrollmentConfirmation({
    name,
    courseName,
    courseId,
    amount,
    transactionId,
    frontendUrl,
  });
  return sendEmail({
    to: email,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });
}

/**
 * Send payment receipt email
 */
export async function sendPaymentReceiptEmail(
  email: string,
  name: string,
  receiptData: {
    courseName: string;
    amount: number;
    transactionId: string;
    paymentMethod: string;
    paymentDate: Date;
  }
): Promise<boolean> {
  const frontendUrl = env.FRONTEND_URL || 'https://greedhunteracademy.com';
  const template = paymentReceipt({
    name,
    courseName: receiptData.courseName,
    amount: receiptData.amount,
    transactionId: receiptData.transactionId,
    paymentMethod: receiptData.paymentMethod,
    paymentDate: receiptData.paymentDate,
    frontendUrl,
  });
  return sendEmail({
    to: email,
    subject: template.subject,
    text: template.text,
    html: template.html,
  });
}

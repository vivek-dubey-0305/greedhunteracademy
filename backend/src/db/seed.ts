/**
 * Database Seed Script
 * Populates initial data for development and production
 */

import { db } from '../config/db';
import { notificationTemplates, users } from './schema';
import { hashPassword } from '../utils/password';
import { logger } from '../utils/logger';

async function seedNotificationTemplates() {
  logger.info('Seeding notification templates...');

  const templates = [
    {
      key: 'email_verification',
      name: 'Email Verification OTP',
      description: 'OTP sent for email verification during signup',
      channel: 'email' as const,
      subject: 'Verify Your Email - {{appName}}',
      body: `Hello {{userName}},

Your verification code is: {{otp}}

This code will expire in 10 minutes.

If you didn't request this verification, please ignore this email.

Best regards,
{{appName}} Team`,
      htmlBody: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h2>Verify Your Email</h2>
  <p>Hello {{userName}},</p>
  <p>Your verification code is:</p>
  <div style="background: #f4f4f4; padding: 20px; text-align: center; font-size: 24px; font-weight: bold; margin: 20px 0;">
    {{otp}}
  </div>
  <p>This code will expire in 10 minutes.</p>
  <p>If you didn't request this verification, please ignore this email.</p>
  <br>
  <p>Best regards,<br>{{appName}} Team</p>
</div>`,
      variables: ['userName', 'otp', 'appName'],
    },
    {
      key: 'password_reset',
      name: 'Password Reset OTP',
      description: 'OTP sent for password reset',
      channel: 'email' as const,
      subject: 'Reset Your Password - {{appName}}',
      body: `Hello {{userName}},

Your password reset code is: {{otp}}

This code will expire in 10 minutes.

If you didn't request this password reset, please ignore this email.

Best regards,
{{appName}} Team`,
      htmlBody: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h2>Reset Your Password</h2>
  <p>Hello {{userName}},</p>
  <p>Your password reset code is:</p>
  <div style="background: #f4f4f4; padding: 20px; text-align: center; font-size: 24px; font-weight: bold; margin: 20px 0;">
    {{otp}}
  </div>
  <p>This code will expire in 10 minutes.</p>
  <p>If you didn't request this password reset, please ignore this email.</p>
  <br>
  <p>Best regards,<br>{{appName}} Team</p>
</div>`,
      variables: ['userName', 'otp', 'appName'],
    },
    {
      key: 'welcome',
      name: 'Welcome Email',
      description: 'Welcome message for new users',
      channel: 'email' as const,
      subject: 'Welcome to {{appName}}!',
      body: `Welcome to {{appName}}, {{userName}}!

Thank you for joining our learning platform. We're excited to have you on board!

You can now:
- Browse and enroll in courses
- Access course materials
- Participate in community discussions
- Track your learning progress

Get started by exploring our course catalog.

Best regards,
{{appName}} Team`,
      htmlBody: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h1>Welcome to {{appName}}!</h1>
  <p>Hi {{userName}},</p>
  <p>Thank you for joining our learning platform. We're excited to have you on board!</p>
  <p>You can now:</p>
  <ul>
    <li>Browse and enroll in courses</li>
    <li>Access course materials</li>
    <li>Participate in community discussions</li>
    <li>Track your learning progress</li>
  </ul>
  <p>Get started by exploring our course catalog.</p>
  <br>
  <p>Best regards,<br>{{appName}} Team</p>
</div>`,
      variables: ['userName', 'appName'],
    },
    {
      key: 'enrollment_success',
      name: 'Enrollment Success',
      description: 'Confirmation when user successfully enrolls in a course',
      channel: 'email' as const,
      subject: 'Welcome to {{courseName}}!',
      body: `Congratulations {{userName}}!

You have successfully enrolled in {{courseName}}.

Course Details:
- Course: {{courseName}}
- Batch: {{batchName}}
- Start Date: {{startDate}}

You can now access your course materials and join live sessions.

Best regards,
{{appName}} Team`,
      htmlBody: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
  <h2>Enrollment Successful!</h2>
  <p>Congratulations {{userName}}!</p>
  <p>You have successfully enrolled in <strong>{{courseName}}</strong>.</p>
  <div style="background: #f4f4f4; padding: 15px; margin: 20px 0;">
    <strong>Course Details:</strong><br>
    Course: {{courseName}}<br>
    Batch: {{batchName}}<br>
    Start Date: {{startDate}}
  </div>
  <p>You can now access your course materials and join live sessions.</p>
  <br>
  <p>Best regards,<br>{{appName}} Team</p>
</div>`,
      variables: ['userName', 'courseName', 'batchName', 'startDate', 'appName'],
    },
  ];

  for (const template of templates) {
    try {
      await db.insert(notificationTemplates).values(template).onConflictDoNothing();
      logger.info(`Seeded template: ${template.key}`);
    } catch (error) {
      logger.error(`Failed to seed template ${template.key}:`, error);
    }
  }
}

async function seedAdminUser() {
  logger.info('Seeding admin user...');

  const adminEmail = process.env.ADMIN_EMAIL || 'admin@greedhunter.com';
  const adminPassword = process.env.ADMIN_PASSWORD || 'secure-admin-password';

  try {
    const hashedPassword = await hashPassword(adminPassword);

    await db.insert(users).values({
      email: adminEmail,
      passwordHash: hashedPassword,
      name: 'System Administrator',
      role: 'admin',
      isEmailVerified: true,
      isActive: true,
    }).onConflictDoNothing();

    logger.info(`Admin user seeded: ${adminEmail}`);
  } catch (error) {
    logger.error('Failed to seed admin user:', error);
  }
}

async function main() {
  logger.info('Starting database seeding...');

  try {
    await seedNotificationTemplates();
    await seedAdminUser();

    logger.info('Database seeding completed successfully!');
  } catch (error) {
    logger.error('Database seeding failed:', error);
    process.exit(1);
  }
}

// Run seeding if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    logger.error('Seeding script failed:', error);
    process.exit(1);
  });
}

export { main as seedDatabase };
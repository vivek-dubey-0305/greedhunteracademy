/**
 * Email Template System
 * Centralized email templates for all notification types
 * 
 * Features:
 * - HTML and plain text templates
 * - Variable interpolation
 * - Consistent branding
 * - Easy customization
 */

export interface EmailTemplate {
  subject: string;
  text: string;
  html: string;
}

// Base HTML template wrapper
const baseHtmlWrapper = (content: string, title: string): string => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      margin: 0;
      padding: 0;
      background-color: #f4f4f4;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
    }
    .email-wrapper {
      background: #ffffff;
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      padding: 30px 20px;
      text-align: center;
    }
    .header h1 {
      color: #ffffff;
      margin: 0;
      font-size: 28px;
      font-weight: 700;
    }
    .content {
      padding: 30px;
    }
    .button {
      display: inline-block;
      padding: 14px 28px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: #ffffff !important;
      text-decoration: none;
      border-radius: 6px;
      font-weight: 600;
      margin: 20px 0;
    }
    .button:hover {
      opacity: 0.9;
    }
    .otp-code {
      font-size: 32px;
      font-weight: 700;
      letter-spacing: 8px;
      color: #667eea;
      background: #f8f9fa;
      padding: 15px 25px;
      border-radius: 8px;
      display: inline-block;
      margin: 20px 0;
    }
    .footer {
      background: #f8f9fa;
      padding: 20px;
      text-align: center;
      font-size: 12px;
      color: #666;
    }
    .footer a {
      color: #667eea;
      text-decoration: none;
    }
    .info-box {
      background: #e8f4fd;
      border-left: 4px solid #667eea;
      padding: 15px;
      margin: 20px 0;
      border-radius: 0 4px 4px 0;
    }
    .warning-box {
      background: #fff3cd;
      border-left: 4px solid #ffc107;
      padding: 15px;
      margin: 20px 0;
      border-radius: 0 4px 4px 0;
    }
    .success-box {
      background: #d4edda;
      border-left: 4px solid #28a745;
      padding: 15px;
      margin: 20px 0;
      border-radius: 0 4px 4px 0;
    }
    hr {
      border: none;
      border-top: 1px solid #eee;
      margin: 20px 0;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="email-wrapper">
      <div class="header">
        <h1>GreedhunterAcademy</h1>
      </div>
      <div class="content">
        ${content}
      </div>
      <div class="footer">
        <p>&copy; ${new Date().getFullYear()} GreedhunterAcademy. All rights reserved.</p>
        <p>
          <a href="{{frontendUrl}}">Visit Website</a> | 
          <a href="{{frontendUrl}}/privacy">Privacy Policy</a> | 
          <a href="{{frontendUrl}}/terms">Terms of Service</a>
        </p>
        <p style="color: #999; margin-top: 15px;">
          You received this email because you have an account with GreedhunterAcademy.
          If you didn't request this, please ignore this email.
        </p>
      </div>
    </div>
  </div>
</body>
</html>
`;

/**
 * Template: Welcome Email (after signup)
 */
export function welcomeEmail(variables: {
  name: string;
  email: string;
  frontendUrl: string;
}): EmailTemplate {
  const { name, email, frontendUrl } = variables;
  const displayName = name || email.split('@')[0];

  return {
    subject: 'Welcome to GreedhunterAcademy! 🎉',
    text: `
Welcome to GreedhunterAcademy, ${displayName}!

Thank you for joining our learning community. We're excited to have you on board!

Get started by exploring our courses: ${frontendUrl}/courses

If you have any questions, feel free to reach out to our support team.

Happy Learning!
The GreedhunterAcademy Team
    `.trim(),
    html: baseHtmlWrapper(`
      <h2>Welcome, ${displayName}! 👋</h2>
      <p>Thank you for joining <strong>GreedhunterAcademy</strong>. We're thrilled to have you as part of our learning community!</p>
      
      <div class="success-box">
        <strong>Your account is ready!</strong><br>
        You can now explore our courses and start your learning journey.
      </div>
      
      <p style="text-align: center;">
        <a href="${frontendUrl}/courses" class="button">Explore Courses</a>
      </p>
      
      <hr>
      
      <h3>What's Next?</h3>
      <ul>
        <li>Browse our course catalog</li>
        <li>Complete your profile</li>
        <li>Join our community discussions</li>
        <li>Start learning at your own pace</li>
      </ul>
      
      <p>If you have any questions, our support team is always here to help!</p>
      
      <p>Happy Learning! 🚀<br><strong>The GreedhunterAcademy Team</strong></p>
    `, 'Welcome to GreedhunterAcademy'),
  };
}

/**
 * Template: Email Verification OTP
 */
export function emailVerificationOtp(variables: {
  name: string;
  otp: string;
  expiresInMinutes: number;
  frontendUrl: string;
}): EmailTemplate {
  const { name, otp, expiresInMinutes, frontendUrl } = variables;

  return {
    subject: 'Verify Your Email - GreedhunterAcademy',
    text: `
Hi ${name || 'there'},

Your email verification code is: ${otp}

This code will expire in ${expiresInMinutes} minutes.

If you didn't request this verification, please ignore this email.

Thanks,
GreedhunterAcademy Team
    `.trim(),
    html: baseHtmlWrapper(`
      <h2>Verify Your Email Address</h2>
      <p>Hi ${name || 'there'},</p>
      <p>Please use the following verification code to verify your email address:</p>
      
      <p style="text-align: center;">
        <span class="otp-code">${otp}</span>
      </p>
      
      <div class="warning-box">
        <strong>⏰ This code expires in ${expiresInMinutes} minutes.</strong>
      </div>
      
      <p>If you didn't request this verification, you can safely ignore this email.</p>
      
      <p>Thanks,<br><strong>GreedhunterAcademy Team</strong></p>
    `, 'Verify Your Email'),
  };
}

/**
 * Template: Password Reset OTP
 */
export function passwordResetOtp(variables: {
  name: string;
  otp: string;
  expiresInMinutes: number;
  ipAddress?: string;
  frontendUrl: string;
}): EmailTemplate {
  const { name, otp, expiresInMinutes, ipAddress, frontendUrl } = variables;

  return {
    subject: 'Password Reset Code - GreedhunterAcademy',
    text: `
Hi ${name || 'there'},

You requested to reset your password. Your verification code is: ${otp}

This code will expire in ${expiresInMinutes} minutes.

${ipAddress ? `This request was made from IP: ${ipAddress}` : ''}

If you didn't request this password reset, please secure your account immediately.

Thanks,
GreedhunterAcademy Team
    `.trim(),
    html: baseHtmlWrapper(`
      <h2>Password Reset Request</h2>
      <p>Hi ${name || 'there'},</p>
      <p>We received a request to reset your password. Use the code below to proceed:</p>
      
      <p style="text-align: center;">
        <span class="otp-code">${otp}</span>
      </p>
      
      <div class="warning-box">
        <strong>⏰ This code expires in ${expiresInMinutes} minutes.</strong><br>
        For security reasons, never share this code with anyone.
      </div>
      
      ${ipAddress ? `<p style="font-size: 12px; color: #666;">Request made from IP: ${ipAddress}</p>` : ''}
      
      <p>If you didn't request this password reset, please:</p>
      <ul>
        <li>Change your password immediately</li>
        <li>Check your account for unauthorized activity</li>
        <li>Contact our support team</li>
      </ul>
      
      <p>Thanks,<br><strong>GreedhunterAcademy Team</strong></p>
    `, 'Password Reset'),
  };
}

/**
 * Template: Password Changed Confirmation
 */
export function passwordChangedConfirmation(variables: {
  name: string;
  changedAt: Date;
  ipAddress?: string;
  frontendUrl: string;
}): EmailTemplate {
  const { name, changedAt, ipAddress, frontendUrl } = variables;
  const formattedDate = changedAt.toLocaleString('en-US', {
    dateStyle: 'full',
    timeStyle: 'short',
  });

  return {
    subject: '⚠️ Password Changed - GreedhunterAcademy',
    text: `
Hi ${name || 'there'},

Your password was successfully changed on ${formattedDate}.

${ipAddress ? `This change was made from IP: ${ipAddress}` : ''}

If you didn't make this change, please reset your password immediately and contact our support team.

Thanks,
GreedhunterAcademy Team
    `.trim(),
    html: baseHtmlWrapper(`
      <h2>Password Successfully Changed</h2>
      <p>Hi ${name || 'there'},</p>
      
      <div class="success-box">
        <strong>✅ Your password has been changed.</strong><br>
        Changed on: ${formattedDate}
      </div>
      
      ${ipAddress ? `<p style="font-size: 12px; color: #666;">Change made from IP: ${ipAddress}</p>` : ''}
      
      <div class="warning-box">
        <strong>Didn't make this change?</strong><br>
        If you didn't change your password, please take immediate action:
        <ol>
          <li><a href="${frontendUrl}/forgot-password">Reset your password</a></li>
          <li>Review your account activity</li>
          <li>Contact our support team</li>
        </ol>
      </div>
      
      <p>Thanks,<br><strong>GreedhunterAcademy Team</strong></p>
    `, 'Password Changed'),
  };
}

/**
 * Template: Enrollment Confirmation
 */
export function enrollmentConfirmation(variables: {
  name: string;
  courseName: string;
  courseId: string;
  amount?: number;
  transactionId?: string;
  frontendUrl: string;
}): EmailTemplate {
  const { name, courseName, courseId, amount, transactionId, frontendUrl } = variables;

  return {
    subject: `🎓 Enrolled: ${courseName} - GreedhunterAcademy`,
    text: `
Hi ${name || 'there'},

Congratulations! You have been successfully enrolled in "${courseName}".

${amount ? `Amount Paid: ₹${amount.toFixed(2)}` : ''}
${transactionId ? `Transaction ID: ${transactionId}` : ''}

Start learning now: ${frontendUrl}/courses/${courseId}

Happy Learning!
GreedhunterAcademy Team
    `.trim(),
    html: baseHtmlWrapper(`
      <h2>🎉 Enrollment Confirmed!</h2>
      <p>Hi ${name || 'there'},</p>
      <p>Congratulations! You have been successfully enrolled in:</p>
      
      <div class="info-box">
        <strong style="font-size: 18px;">${courseName}</strong>
        ${amount ? `<br><br>Amount Paid: <strong>₹${amount.toFixed(2)}</strong>` : ''}
        ${transactionId ? `<br>Transaction ID: <code>${transactionId}</code>` : ''}
      </div>
      
      <p style="text-align: center;">
        <a href="${frontendUrl}/courses/${courseId}" class="button">Start Learning</a>
      </p>
      
      <hr>
      
      <h3>Tips for Success:</h3>
      <ul>
        <li>Set a regular study schedule</li>
        <li>Take notes as you learn</li>
        <li>Complete all assignments and quizzes</li>
        <li>Engage with the community</li>
      </ul>
      
      <p>Happy Learning! 🚀<br><strong>GreedhunterAcademy Team</strong></p>
    `, 'Enrollment Confirmed'),
  };
}

/**
 * Template: Payment Receipt
 */
export function paymentReceipt(variables: {
  name: string;
  courseName: string;
  amount: number;
  transactionId: string;
  paymentMethod: string;
  paymentDate: Date;
  frontendUrl: string;
}): EmailTemplate {
  const { name, courseName, amount, transactionId, paymentMethod, paymentDate, frontendUrl } = variables;
  const formattedDate = paymentDate.toLocaleString('en-US', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  return {
    subject: `Payment Receipt - ₹${amount.toFixed(2)} - GreedhunterAcademy`,
    text: `
PAYMENT RECEIPT
===============

Hi ${name || 'there'},

Thank you for your purchase!

Course: ${courseName}
Amount: ₹${amount.toFixed(2)}
Payment Method: ${paymentMethod}
Transaction ID: ${transactionId}
Date: ${formattedDate}

This email serves as your payment receipt. Please keep it for your records.

Thanks,
GreedhunterAcademy Team
    `.trim(),
    html: baseHtmlWrapper(`
      <h2>Payment Receipt</h2>
      <p>Hi ${name || 'there'},</p>
      <p>Thank you for your purchase! Here's your payment receipt:</p>
      
      <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
        <tr style="background: #f8f9fa;">
          <td style="padding: 12px; border: 1px solid #ddd;"><strong>Course</strong></td>
          <td style="padding: 12px; border: 1px solid #ddd;">${courseName}</td>
        </tr>
        <tr>
          <td style="padding: 12px; border: 1px solid #ddd;"><strong>Amount</strong></td>
          <td style="padding: 12px; border: 1px solid #ddd;"><strong style="color: #28a745;">₹${amount.toFixed(2)}</strong></td>
        </tr>
        <tr style="background: #f8f9fa;">
          <td style="padding: 12px; border: 1px solid #ddd;"><strong>Payment Method</strong></td>
          <td style="padding: 12px; border: 1px solid #ddd;">${paymentMethod}</td>
        </tr>
        <tr>
          <td style="padding: 12px; border: 1px solid #ddd;"><strong>Transaction ID</strong></td>
          <td style="padding: 12px; border: 1px solid #ddd;"><code>${transactionId}</code></td>
        </tr>
        <tr style="background: #f8f9fa;">
          <td style="padding: 12px; border: 1px solid #ddd;"><strong>Date</strong></td>
          <td style="padding: 12px; border: 1px solid #ddd;">${formattedDate}</td>
        </tr>
      </table>
      
      <div class="info-box">
        This email serves as your official payment receipt. Please keep it for your records.
      </div>
      
      <p style="text-align: center;">
        <a href="${frontendUrl}/dashboard/purchases" class="button">View Purchases</a>
      </p>
      
      <p>Thanks,<br><strong>GreedhunterAcademy Team</strong></p>
    `, 'Payment Receipt'),
  };
}

/**
 * Template: Refund Confirmation
 */
export function refundConfirmation(variables: {
  name: string;
  courseName: string;
  amount: number;
  refundId: string;
  reason?: string;
  frontendUrl: string;
}): EmailTemplate {
  const { name, courseName, amount, refundId, reason, frontendUrl } = variables;

  return {
    subject: `Refund Processed - ₹${amount.toFixed(2)} - GreedhunterAcademy`,
    text: `
Hi ${name || 'there'},

Your refund has been processed successfully.

Course: ${courseName}
Refund Amount: ₹${amount.toFixed(2)}
Refund ID: ${refundId}
${reason ? `Reason: ${reason}` : ''}

The amount will be credited to your original payment method within 5-7 business days.

Thanks,
GreedhunterAcademy Team
    `.trim(),
    html: baseHtmlWrapper(`
      <h2>Refund Processed</h2>
      <p>Hi ${name || 'there'},</p>
      <p>Your refund has been processed successfully.</p>
      
      <div class="info-box">
        <strong>Course:</strong> ${courseName}<br>
        <strong>Refund Amount:</strong> ₹${amount.toFixed(2)}<br>
        <strong>Refund ID:</strong> <code>${refundId}</code>
        ${reason ? `<br><strong>Reason:</strong> ${reason}` : ''}
      </div>
      
      <p>The amount will be credited to your original payment method within <strong>5-7 business days</strong>.</p>
      
      <p>We're sorry to see you go. If there's anything we can do to improve, please let us know.</p>
      
      <p>Thanks,<br><strong>GreedhunterAcademy Team</strong></p>
    `, 'Refund Processed'),
  };
}

/**
 * Template: New Announcement
 */
export function newAnnouncement(variables: {
  name: string;
  title: string;
  content: string;
  courseName?: string;
  frontendUrl: string;
}): EmailTemplate {
  const { name, title, content, courseName, frontendUrl } = variables;

  return {
    subject: `📢 ${title} - GreedhunterAcademy`,
    text: `
Hi ${name || 'there'},

${courseName ? `New announcement for ${courseName}:` : 'New announcement:'}

${title}
---------------
${content}

View more at: ${frontendUrl}/announcements

Thanks,
GreedhunterAcademy Team
    `.trim(),
    html: baseHtmlWrapper(`
      <h2>📢 New Announcement</h2>
      <p>Hi ${name || 'there'},</p>
      ${courseName ? `<p>New announcement for <strong>${courseName}</strong>:</p>` : ''}
      
      <div class="info-box">
        <h3 style="margin-top: 0;">${title}</h3>
        <p>${content.replace(/\n/g, '<br>')}</p>
      </div>
      
      <p style="text-align: center;">
        <a href="${frontendUrl}/announcements" class="button">View All Announcements</a>
      </p>
      
      <p>Thanks,<br><strong>GreedhunterAcademy Team</strong></p>
    `, 'New Announcement'),
  };
}

/**
 * Template: Account Blocked
 */
export function accountBlocked(variables: {
  name: string;
  reason?: string;
  frontendUrl: string;
}): EmailTemplate {
  const { name, reason, frontendUrl } = variables;

  return {
    subject: '⚠️ Account Suspended - GreedhunterAcademy',
    text: `
Hi ${name || 'there'},

Your GreedhunterAcademy account has been suspended.

${reason ? `Reason: ${reason}` : ''}

If you believe this is a mistake, please contact our support team immediately.

Support: support@greedhunter.com

Thanks,
GreedhunterAcademy Team
    `.trim(),
    html: baseHtmlWrapper(`
      <h2>⚠️ Account Suspended</h2>
      <p>Hi ${name || 'there'},</p>
      
      <div class="warning-box">
        <strong>Your account has been suspended.</strong>
        ${reason ? `<br><br>Reason: ${reason}` : ''}
      </div>
      
      <p>If you believe this is a mistake, please contact our support team immediately:</p>
      <p><a href="mailto:support@greedhunter.com">support@greedhunter.com</a></p>
      
      <p>Thanks,<br><strong>GreedhunterAcademy Team</strong></p>
    `, 'Account Suspended'),
  };
}

/**
 * Interpolate variables in template strings
 */
export function interpolateVariables(
  template: string,
  variables: Record<string, string | number | undefined>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const value = variables[key];
    return value !== undefined ? String(value) : `{{${key}}}`;
  });
}

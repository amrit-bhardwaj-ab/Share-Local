/**
 * utils/mailer.js
 *
 * Transactional email helper using Nodemailer (Brevo / standard SMTP).
 * Falls back to console logging in development if SMTP is not configured.
 */

import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export function isSmtpConfigured() {
  return Boolean(
    env.SMTP_HOST &&
      env.SMTP_USER &&
      env.SMTP_PASS &&
      !env.SMTP_USER.includes('your_') &&
      !env.SMTP_PASS.includes('your_')
  );
}

export function createTransporter() {
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465, // true for 465, false for 587 (STARTTLS)
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
}

export async function verifySmtpConnection() {
  if (!isSmtpConfigured()) {
    return { ok: false, reason: 'SMTP environment variables are not configured' };
  }
  const transporter = createTransporter();
  await transporter.verify();
  return { ok: true, host: env.SMTP_HOST, port: env.SMTP_PORT, from: env.EMAIL_FROM };
}

async function sendTransactionalEmail({ to, subject, html, consoleLabel, otp }) {
  if (isSmtpConfigured()) {
    try {
      const transporter = createTransporter();
      const info = await transporter.sendMail({
        from: `"${env.EMAIL_FROM_NAME}" <${env.EMAIL_FROM}>`,
        to,
        subject,
        html,
      });
      return { deliveredVia: 'smtp', messageId: info.messageId };
    } catch (err) {
      console.error(`❌ Failed to send email via SMTP (${env.SMTP_HOST}):`, err.message);
      if (!env.isDevelopment) {
        throw err;
      }
    }
  }

  console.log('\n============================================================');
  console.log(`📧 ${consoleLabel} (SMTP fallback)`);
  console.log(`To      : ${to}`);
  if (otp) console.log(`OTP Code: ${otp} (Expires in 15 minutes)`);
  console.log('============================================================\n');

  return { deliveredVia: 'console' };
}

function buildOtpHtml({ title, intro, otp }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 16px;">
      <h2 style="color: #16a34a; margin-top: 0;">${title}</h2>
      <p style="color: #374151; font-size: 14px; line-height: 1.6;">${intro}</p>
      <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 16px; text-align: center; margin: 20px 0;">
        <span style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #15803d;">${otp}</span>
      </div>
      <p style="color: #6b7280; font-size: 12px;">
        This code expires in 15 minutes. If you didn't request this, you can safely ignore this email.
      </p>
    </div>
  `;
}

/**
 * Sends a 6-digit email verification OTP to a newly registered user.
 */
export async function sendVerificationOtpEmail({ to, name, otp }) {
  return sendTransactionalEmail({
    to,
    subject: `${otp} is your ShareLocal verification code`,
    html: buildOtpHtml({
      title: `Welcome to ShareLocal, ${name}!`,
      intro:
        'Use the 6-digit verification code below to verify your email address and start sharing or requesting items in your community:',
      otp,
    }),
    consoleLabel: 'EMAIL VERIFICATION OTP',
    otp,
  });
}

/**
 * Sends a 6-digit password reset OTP email.
 */
export async function sendPasswordResetOtpEmail({ to, name, otp }) {
  return sendTransactionalEmail({
    to,
    subject: `${otp} is your ShareLocal password reset code`,
    html: buildOtpHtml({
      title: 'Password Reset Request',
      intro: `Hi ${name}, enter this 6-digit code to reset your ShareLocal password:`,
      otp,
    }),
    consoleLabel: 'PASSWORD RESET OTP',
    otp,
  });
}

/**
 * Sends a non-blocking marketplace activity email (new request, accepted offer, return initiated).
 */
export async function sendActivityNotificationEmail({
  to,
  recipientName,
  subject,
  heading,
  bodyText,
  actionPath = '/requests',
  actionLabel = 'View in ShareLocal',
}) {
  if (!to || !isSmtpConfigured()) return { deliveredVia: 'skipped' };

  const actionUrl = `${env.CLIENT_URL.replace(/\/$/, '')}${actionPath}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 16px;">
      <h2 style="color: #16a34a; margin-top: 0;">${heading}</h2>
      <p style="color: #374151; font-size: 14px; line-height: 1.6;">Hi ${recipientName || 'there'},</p>
      <p style="color: #374151; font-size: 14px; line-height: 1.6;">${bodyText}</p>
      <div style="margin: 24px 0;">
        <a href="${actionUrl}" style="display: inline-block; background: #16a34a; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 20px; border-radius: 12px;">
          ${actionLabel}
        </a>
      </div>
      <p style="color: #6b7280; font-size: 12px;">
        You can manage email alerts anytime in your ShareLocal Profile settings.
      </p>
    </div>
  `;

  try {
    return await sendTransactionalEmail({
      to,
      subject,
      html,
      consoleLabel: 'ACTIVITY NOTIFICATION',
    });
  } catch (err) {
    console.warn('Non-blocking activity email error:', err.message);
    return { deliveredVia: 'failed' };
  }
}

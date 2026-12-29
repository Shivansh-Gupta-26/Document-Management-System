const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;

const isSmtpConfigured = () => Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);

const getTransporter = () => {
  if (!transporter && isSmtpConfigured()) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }
  return transporter;
};

const sendPasswordResetEmail = async ({ to, name, resetUrl }) => {
  if (isSmtpConfigured()) {
    const mail = getTransporter();
    await mail.sendMail({
      from: env.smtp.from,
      to,
      subject: 'Reset your DocuVault password',
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
          <h2 style="color: #111827; margin-bottom: 12px;">Password Reset Request</h2>
          <p style="color: #4B5563;">Hi ${name || 'there'},</p>
          <p style="color: #4B5563;">We received a request to reset your DocuVault password. Click the button below to choose a new password. This link expires in 1 hour.</p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}" style="background: #4F46E5; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">Reset Password</a>
          </p>
          <p style="color: #6B7280; font-size: 13px;">If you did not request this, you can safely ignore this email.</p>
        </div>
      `,
    });
    return { delivered: true, mode: 'smtp' };
  }

  if (!env.isTest) {
    console.log(`[DEV EMAIL] Password reset link for ${to}: ${resetUrl}`);
  }
  return { delivered: false, mode: 'dev-log' };
};

module.exports = { sendPasswordResetEmail, isSmtpConfigured };

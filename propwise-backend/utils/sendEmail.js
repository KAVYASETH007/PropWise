import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

export const sendAlertEmail = async ({ to, subject, html }) => {
  const emailUser = process.env.EMAIL_USER || process.env.SMTP_USER;
  const emailPass = (process.env.EMAIL_PASS || process.env.SMTP_PASS || '').replace(/\s+/g, '');

  if (!emailUser || !emailPass) {
    console.warn('⚠️ SMTP Skipped: EMAIL_USER or EMAIL_PASS is missing in .env');
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: emailUser,
        pass: emailPass
      }
    });

    const info = await transporter.sendMail({
      from: `"PropWise Real Estate Alerts" <${emailUser}>`,
      to,
      subject,
      html
    });

    console.log(`✅ [SMTP Email Sent] To: ${to} | MessageID: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error(`❌ [SMTP Email Error] Failed to send to ${to}:`, error.message);
    return false;
  }
};
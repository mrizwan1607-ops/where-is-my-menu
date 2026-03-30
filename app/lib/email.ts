/**
 * Email Service Interface
 * 
 * Pluggable email provider system. Currently uses console.log for testing,
 * but can be swapped for real providers (SendGrid, AWS SES, etc.) without
 * changing calling code.
 */

export interface EmailProvider {
  sendEmail(params: SendEmailParams): Promise<void>;
}

export interface SendEmailParams {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Console Email Provider (for testing)
 * Logs emails to console instead of sending them
 */
class ConsoleEmailProvider implements EmailProvider {
  async sendEmail(params: SendEmailParams): Promise<void> {
    console.log("=== EMAIL (Console Provider) ===");
    console.log(`To: ${params.to}`);
    console.log(`Subject: ${params.subject}`);
    console.log("---");
    console.log(params.text);
    if (params.html) {
      console.log("---");
      console.log("HTML:");
      console.log(params.html);
    }
    console.log("================================");
  }
}

/**
 * Get the configured email provider
 * Currently returns ConsoleEmailProvider for testing
 */
export function getEmailProvider(): EmailProvider {
  // In the future, switch based on environment variable:
  // const provider = env.EMAIL_PROVIDER;
  // if (provider === 'sendgrid') return new SendGridProvider(env.SENDGRID_API_KEY);
  // if (provider === 'ses') return new SESProvider(env.AWS_ACCESS_KEY, env.AWS_SECRET);
  
  return new ConsoleEmailProvider();
}

/**
 * Send verification email with token link
 */
export async function sendVerificationEmail(
  to: string,
  name: string,
  verificationUrl: string,
): Promise<void> {
  const provider = getEmailProvider();
  
  const text = `Hi ${name},

Welcome to Fresh Wall Digital Signage!

Please verify your email address by clicking the link below:

${verificationUrl}

This link will expire in 24 hours.

If you didn't create an account, you can safely ignore this email.

---
Fresh Wall Digital Signage`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h1 style="color: #0f172a; font-size: 24px; margin-bottom: 20px;">Welcome to Fresh Wall!</h1>
  
  <p style="margin-bottom: 16px;">Hi ${name},</p>
  
  <p style="margin-bottom: 16px;">Welcome to Fresh Wall Digital Signage!</p>
  
  <p style="margin-bottom: 24px;">Please verify your email address by clicking the button below:</p>
  
  <div style="text-align: center; margin: 32px 0;">
    <a href="${verificationUrl}" 
       style="display: inline-block; background-color: #0f172a; color: white; padding: 12px 32px; text-decoration: none; border-radius: 6px; font-weight: 500;">
      Verify Email Address
    </a>
  </div>
  
  <p style="color: #64748b; font-size: 14px; margin-bottom: 16px;">
    Or copy and paste this link into your browser:<br>
    <a href="${verificationUrl}" style="color: #0ea5e9; word-break: break-all;">${verificationUrl}</a>
  </p>
  
  <p style="color: #64748b; font-size: 14px; margin-bottom: 16px;">
    This link will expire in 24 hours.
  </p>
  
  <p style="color: #94a3b8; font-size: 13px; margin-top: 32px; padding-top: 16px; border-top: 1px solid #e2e8f0;">
    If you didn't create an account, you can safely ignore this email.
  </p>
  
  <p style="color: #94a3b8; font-size: 13px; margin-top: 8px;">
    ---<br>
    Fresh Wall Digital Signage
  </p>
</body>
</html>`;

  await provider.sendEmail({
    to,
    subject: "Verify your Fresh Wall account",
    text,
    html,
  });
}

/**
 * Send verification reminder email
 */
export async function sendVerificationReminder(
  to: string,
  name: string,
  verificationUrl: string,
): Promise<void> {
  const provider = getEmailProvider();
  
  const text = `Hi ${name},

You haven't verified your email address yet.

Please verify your email by clicking the link below:

${verificationUrl}

This link will expire in 24 hours.

After 7 days, unverified accounts will lose access to the CMS.

---
Fresh Wall Digital Signage`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h1 style="color: #0f172a; font-size: 24px; margin-bottom: 20px;">Verify Your Email</h1>
  
  <p style="margin-bottom: 16px;">Hi ${name},</p>
  
  <p style="margin-bottom: 16px;">You haven't verified your email address yet.</p>
  
  <p style="margin-bottom: 24px;">Please verify your email by clicking the button below:</p>
  
  <div style="text-align: center; margin: 32px 0;">
    <a href="${verificationUrl}" 
       style="display: inline-block; background-color: #0f172a; color: white; padding: 12px 32px; text-decoration: none; border-radius: 6px; font-weight: 500;">
      Verify Email Address
    </a>
  </div>
  
  <p style="color: #64748b; font-size: 14px; margin-bottom: 16px;">
    Or copy and paste this link into your browser:<br>
    <a href="${verificationUrl}" style="color: #0ea5e9; word-break: break-all;">${verificationUrl}</a>
  </p>
  
  <p style="color: #64748b; font-size: 14px; margin-bottom: 16px;">
    This link will expire in 24 hours.
  </p>
  
  <div style="background-color: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px 16px; margin: 24px 0; border-radius: 4px;">
    <p style="color: #92400e; font-size: 14px; margin: 0;">
      <strong>Important:</strong> After 7 days, unverified accounts will lose access to the CMS.
    </p>
  </div>
  
  <p style="color: #94a3b8; font-size: 13px; margin-top: 32px; padding-top: 16px; border-top: 1px solid #e2e8f0;">
    ---<br>
    Fresh Wall Digital Signage
  </p>
</body>
</html>`;

  await provider.sendEmail({
    to,
    subject: "Please verify your Fresh Wall account",
    text,
    html,
  });
}

/**
 * Send password reset email with reset link
 */
export async function sendPasswordResetEmail(
  to: string,
  name: string,
  resetUrl: string,
): Promise<void> {
  const provider = getEmailProvider();
  
  const text = `Hi ${name},

We received a request to reset your password for your Fresh Wall account.

Click the link below to reset your password:

${resetUrl}

This link will expire in 1 hour.

If you didn't request a password reset, you can safely ignore this email.

---
Fresh Wall Digital Signage`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h1 style="color: #0f172a; font-size: 24px; margin-bottom: 20px;">Reset Your Password</h1>
  
  <p style="margin-bottom: 16px;">Hi ${name},</p>
  
  <p style="margin-bottom: 16px;">We received a request to reset your password for your Fresh Wall account.</p>
  
  <p style="margin-bottom: 24px;">Click the button below to reset your password:</p>
  
  <div style="text-align: center; margin: 32px 0;">
    <a href="${resetUrl}" 
       style="display: inline-block; background-color: #0f172a; color: white; padding: 12px 32px; text-decoration: none; border-radius: 6px; font-weight: 500;">
      Reset Password
    </a>
  </div>
  
  <p style="color: #64748b; font-size: 14px; margin-bottom: 16px;">
    Or copy and paste this link into your browser:<br>
    <a href="${resetUrl}" style="color: #0ea5e9; word-break: break-all;">${resetUrl}</a>
  </p>
  
  <p style="color: #64748b; font-size: 14px; margin-bottom: 16px;">
    This link will expire in 1 hour.
  </p>
  
  <p style="color: #94a3b8; font-size: 13px; margin-top: 32px; padding-top: 16px; border-top: 1px solid #e2e8f0;">
    If you didn't request a password reset, you can safely ignore this email.
  </p>
  
  <p style="color: #94a3b8; font-size: 13px; margin-top: 8px;">
    ---<br>
    Fresh Wall Digital Signage
  </p>
</body>
</html>`;

  await provider.sendEmail({
    to,
    subject: "Reset your Fresh Wall password",
    text,
    html,
  });
}

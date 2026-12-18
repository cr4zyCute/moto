import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';

function readDotEnvFile(): Record<string, string> {
  const result: Record<string, string> = {};
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) return result;
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      result[key] = val;
    }
  } catch {
    // Ignore .env read errors
  }
  return result;
}

function getEnv(key: string): string {
  const fromProc = (process.env[key] || '').trim();
  if (fromProc) return fromProc;
  return (readDotEnvFile()[key] || '').trim();
}

export type OtpEmailPurpose = 'register' | 'reset_password' | 'admin_reset_password';

export function getAdminOwnerEmail(): string {
  return getEnv('ADMIN_OWNER_EMAIL') || getEnv('SMTP_USER');
}

export function maskEmailAddress(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 1) return trimmed ? '***' : '';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  const visibleStart = local.slice(0, Math.min(2, local.length));
  const visibleEnd = local.length > 4 ? local.slice(-1) : '';
  return `${visibleStart}***${visibleEnd}@${domain}`;
}

export interface SendOtpEmailParams {
  to: string;
  code: string;
  purpose: OtpEmailPurpose;
  recipientName?: string;
  expiresInMinutes?: number;
}

export interface SendOtpEmailResult {
  delivered: boolean;
  provider: 'resend' | 'brevo' | 'smtp' | 'dev_console' | 'none';
  error?: string;
}

export function getEmailProviderStatus(): {
  configured: boolean;
  provider: 'resend' | 'brevo' | 'smtp' | 'none';
} {
  if (getEnv('RESEND_API_KEY')) {
    return { configured: true, provider: 'resend' };
  }
  if (getEnv('BREVO_API_KEY')) {
    return { configured: true, provider: 'brevo' };
  }
  if (getEnv('SMTP_USER') && getEnv('SMTP_PASS')) {
    return { configured: true, provider: 'smtp' };
  }
  return { configured: false, provider: 'none' };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildOtpEmailContent(params: SendOtpEmailParams): {
  subject: string;
  html: string;
  text: string;
} {
  const expiresInMinutes = params.expiresInMinutes ?? 10;
  const isRegister = params.purpose === 'register';
  const isAdminReset = params.purpose === 'admin_reset_password';
  const safeName = params.recipientName ? escapeHtml(params.recipientName.trim()) : '';
  const greeting = safeName ? `Hi ${safeName},` : isAdminReset ? 'Hi Owner,' : 'Hi Rider,';
  const safeCode = escapeHtml(params.code);

  const badgeText = isAdminReset
    ? 'ADMIN CONSOLE RECOVERY'
    : isRegister
      ? 'NEW ACCOUNT VERIFICATION'
      : 'PASSWORD RESET REQUEST';
  const headline = isAdminReset
    ? 'ADMIN PASSWORD RESET'
    : isRegister
      ? 'VERIFY YOUR EMAIL'
      : 'RESET YOUR PASSWORD';
  const subtitle = isAdminReset
    ? 'OWNER-VERIFIED ONE-TIME PASSCODE FOR MANAGEMENT PORTAL'
    : isRegister
      ? 'CONFIRM YOUR REAL EMAIL TO ACTIVATE YOUR JMC CARMOTO ACCOUNT'
      : 'USE THIS ONE-TIME CODE TO SET A NEW ACCOUNT PASSWORD';

  const introParagraph = isAdminReset
    ? 'Someone requested a password reset on the <strong>JMC CarMoto Admin Console</strong>. Because admin recovery is locked exclusively to the owner email, enter the 6-digit verification code below to set a new admin password.'
    : isRegister
      ? 'Welcome to <strong>JMC CarMoto</strong>! To protect our marketplace from fake and spam accounts, please enter the 6-digit verification code below to complete your registration and sync your saved vehicles.'
      : 'We received a request to reset the password for your <strong>JMC CarMoto</strong> rider account. Enter the 6-digit verification code below to choose a new password.';

  const securityParagraph = isAdminReset
    ? 'If you did not request an Admin Console password reset, ignore this email immediately. Your current admin password remains unchanged and no one can reset it without this code.'
    : isRegister
      ? 'If you did not try to create a JMC CarMoto account, you can safely ignore this email—no account will be created without this code.'
      : 'If you did not request a password reset, you can safely ignore this email. Your current password remains unchanged.';

  const subject = isAdminReset
    ? `[JMC CarMoto Admin] ${params.code} is your admin reset code`
    : isRegister
      ? `[JMC CarMoto] ${params.code} is your verification code`
      : `[JMC CarMoto] ${params.code} is your password reset code`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F4F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#111111;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F4F4F5;padding:32px 16px;">
    <tr>
      <td align="center">
        <!-- Main Motorsport Card -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background-color:#FFFFFF;border:2px solid #111111;">
          <!-- Top Crimson Accent Strip -->
          <tr>
            <td style="background-color:#DC2626;height:4px;font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Dark Motorsport Header -->
          <tr>
            <td style="background-color:#111111;padding:24px 28px;border-bottom:3px solid #DC2626;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td>
                    <div style="display:inline-block;background-color:#DC2626;color:#FFFFFF;font-size:10px;font-weight:800;letter-spacing:1.8px;text-transform:uppercase;padding:4px 9px;margin-bottom:10px;">
                      ${badgeText}
                    </div>
                    <div style="color:#FFFFFF;font-size:26px;font-weight:900;letter-spacing:1px;text-transform:uppercase;line-height:1.1;font-family:Impact,'Arial Narrow','Segoe UI',sans-serif;">
                      ${headline}
                    </div>
                    <div style="color:#A1A1AA;font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;margin-top:6px;">
                      ${subtitle}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding:28px 28px 24px 28px;">
              <p style="margin:0 0 12px 0;font-size:15px;font-weight:700;color:#111111;">
                ${greeting}
              </p>
              <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#3F3F46;">
                ${introParagraph}
              </p>

              <!-- High-Contrast OTP Code Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#111111;border-left:5px solid #DC2626;margin:0 0 22px 0;">
                <tr>
                  <td align="center" style="padding:22px 16px;">
                    <div style="color:#A1A1AA;font-size:10px;font-weight:800;letter-spacing:2px;text-transform:uppercase;margin-bottom:10px;">
                      YOUR 6-DIGIT ONE-TIME PASSCODE
                    </div>
                    <div style="color:#FFFFFF;font-size:36px;font-weight:900;letter-spacing:10px;padding-left:10px;font-family:'Courier New',Courier,monospace;line-height:1.1;">
                      ${safeCode}
                    </div>
                    <div style="color:#FCA5A5;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;margin-top:12px;">
                      EXPIRES IN ${expiresInMinutes} MINUTES &bull; SINGLE USE ONLY
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Security Notice Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAFAFA;border:1px solid #E4E4E7;">
                <tr>
                  <td style="padding:14px 16px;">
                    <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#111111;margin-bottom:4px;">
                      SECURITY NOTICE
                    </div>
                    <p style="margin:0;font-size:12.5px;line-height:1.55;color:#52525B;">
                      ${securityParagraph} Never share this code with anyone &mdash; JMC CarMoto staff will never ask for your OTP.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#F7F7F8;border-top:1px solid #E5E7EB;padding:16px 28px;text-align:center;">
              <div style="font-size:12px;font-weight:900;letter-spacing:1.4px;text-transform:uppercase;color:#111111;">
                JMC <span style="color:#DC2626;">CARMOTO</span>
              </div>
              <div style="font-size:11px;color:#71717A;margin-top:4px;">
                Protected with HttpOnly encrypted sessions and Turso Cloud sync.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `JMC CARMOTO — ${badgeText}`,
    '',
    params.recipientName ? `Hi ${params.recipientName.trim()},` : isAdminReset ? 'Hi Owner,' : 'Hi Rider,',
    '',
    isAdminReset
      ? 'Someone requested a password reset on the JMC CarMoto Admin Console. Enter the 6-digit owner verification code below to set a new admin password:'
      : isRegister
        ? 'Welcome to JMC CarMoto! Enter the 6-digit verification code below to verify your email and activate your account:'
        : 'We received a request to reset your JMC CarMoto password. Enter the 6-digit code below to set a new password:',
    '',
    `OTP CODE: ${params.code}`,
    `Expires in ${expiresInMinutes} minutes (single use only).`,
    '',
    securityParagraph,
    'Never share this code with anyone — JMC CarMoto staff will never ask for your OTP.',
    '',
    '— JMC CarMoto',
  ].join('\n');

  return { subject, html, text };
}

function parseFromAddress(rawFrom: string): { name: string; email: string } {
  const trimmed = rawFrom.trim();
  const match = trimmed.match(/^(?:"?([^"<]+)"?\s*)?<([^>]+)>$/);
  if (match) {
    return {
      name: (match[1] || 'JMC CarMoto').trim(),
      email: match[2].trim(),
    };
  }
  return {
    name: 'JMC CarMoto',
    email: trimmed,
  };
}

async function dispatchEmail(params: {
  to: string;
  recipientName?: string;
  subject: string;
  html: string;
  text: string;
  devLogLabel: string;
  devLogHighlight?: string;
}): Promise<SendOtpEmailResult> {
  const { subject, html, text } = params;
  const status = getEmailProviderStatus();

  // 1. Resend API
  if (status.provider === 'resend') {
    const apiKey = getEnv('RESEND_API_KEY');
    const from = getEnv('EMAIL_FROM') || 'JMC CarMoto <onboarding@resend.dev>';
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject,
          html,
          text,
        }),
      });
      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        return {
          delivered: false,
          provider: 'resend',
          error: `Resend API error (${response.status}): ${errBody.slice(0, 200)}`,
        };
      }
      return { delivered: true, provider: 'resend' };
    } catch (err) {
      return {
        delivered: false,
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Failed to send email via Resend.',
      };
    }
  }

  // 2. Brevo API
  if (status.provider === 'brevo') {
    const apiKey = getEnv('BREVO_API_KEY');
    const rawFrom = getEnv('EMAIL_FROM') || getEnv('SMTP_USER');
    const sender = parseFromAddress(rawFrom);
    if (!sender.email) {
      return {
        delivered: false,
        provider: 'brevo',
        error: 'EMAIL_FROM must be set when using BREVO_API_KEY.',
      };
    }
    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: sender.name, email: sender.email },
          to: [{ email: params.to, name: params.recipientName || undefined }],
          subject,
          htmlContent: html,
          textContent: text,
        }),
      });
      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        return {
          delivered: false,
          provider: 'brevo',
          error: `Brevo API error (${response.status}): ${errBody.slice(0, 200)}`,
        };
      }
      return { delivered: true, provider: 'brevo' };
    } catch (err) {
      return {
        delivered: false,
        provider: 'brevo',
        error: err instanceof Error ? err.message : 'Failed to send email via Brevo.',
      };
    }
  }

  // 3. SMTP (Gmail App Password by default, or custom SMTP_HOST/SMTP_PORT)
  if (status.provider === 'smtp') {
    const user = getEnv('SMTP_USER');
    const pass = getEnv('SMTP_PASS').replace(/\s+/g, '');
    const host = getEnv('SMTP_HOST') || 'smtp.gmail.com';
    const port = Number(getEnv('SMTP_PORT') || 465);
    const smtpSecureRaw = getEnv('SMTP_SECURE');
    const secure = smtpSecureRaw ? smtpSecureRaw === 'true' : port === 465;
    const from = getEnv('EMAIL_FROM') || `JMC CarMoto <${user}>`;

    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
      });
      await transporter.sendMail({
        from,
        to: params.to,
        subject,
        html,
        text,
      });
      return { delivered: true, provider: 'smtp' };
    } catch (err) {
      return {
        delivered: false,
        provider: 'smtp',
        error: err instanceof Error ? err.message : 'Failed to send email via SMTP.',
      };
    }
  }

  // 4. Local development fallback when no email provider is configured yet
  if (process.env.NODE_ENV !== 'production') {
    console.log('\n======================================================');
    console.log(`[JMC CarMoto DEV EMAIL — ${params.devLogLabel}]`);
    console.log(`To:      ${params.to}`);
    console.log(`Subject: ${subject}`);
    if (params.devLogHighlight) {
      console.log(`Details: ${params.devLogHighlight}`);
    }
    console.log('======================================================\n');
    return { delivered: true, provider: 'dev_console' };
  }

  return {
    delivered: false,
    provider: 'none',
    error: 'Email delivery is not configured on the server.',
  };
}

export async function sendOtpEmail(params: SendOtpEmailParams): Promise<SendOtpEmailResult> {
  const { subject, html, text } = buildOtpEmailContent(params);
  return dispatchEmail({
    to: params.to,
    recipientName: params.recipientName,
    subject,
    html,
    text,
    devLogLabel: params.purpose.toUpperCase(),
    devLogHighlight: `OTP Code: ${params.code}`,
  });
}

export async function sendPasswordChangedEmail(params: {
  to: string;
  recipientName?: string;
}): Promise<SendOtpEmailResult> {
  const safeName = params.recipientName ? escapeHtml(params.recipientName.trim()) : '';
  const greeting = safeName ? `Hi ${safeName},` : 'Hi Rider,';
  const changedAt = new Date().toLocaleString('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const subject = '[JMC CarMoto] Your account password was changed';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F4F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#111111;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F4F4F5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background-color:#FFFFFF;border:2px solid #111111;">
          <tr>
            <td style="background-color:#DC2626;height:4px;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="background-color:#111111;padding:24px 28px;border-bottom:3px solid #DC2626;">
              <div style="display:inline-block;background-color:#16A34A;color:#FFFFFF;font-size:10px;font-weight:800;letter-spacing:1.8px;text-transform:uppercase;padding:4px 9px;margin-bottom:10px;">
                SECURITY CONFIRMATION
              </div>
              <div style="color:#FFFFFF;font-size:26px;font-weight:900;letter-spacing:1px;text-transform:uppercase;line-height:1.1;font-family:Impact,'Arial Narrow','Segoe UI',sans-serif;">
                PASSWORD UPDATED
              </div>
              <div style="color:#A1A1AA;font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;margin-top:6px;">
                YOUR JMC CARMOTO ACCOUNT CREDENTIALS WERE CHANGED
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 24px 28px;">
              <p style="margin:0 0 12px 0;font-size:15px;font-weight:700;color:#111111;">
                ${greeting}
              </p>
              <p style="margin:0 0 20px 0;font-size:14px;line-height:1.6;color:#3F3F46;">
                This is a confirmation that the password for your <strong>JMC CarMoto</strong> account was successfully changed on <strong>${escapeHtml(changedAt)}</strong>. All older sessions have been signed out for your protection.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FAFAFA;border:1px solid #E4E4E7;border-left:4px solid #DC2626;">
                <tr>
                  <td style="padding:14px 16px;">
                    <div style="font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#111111;margin-bottom:4px;">
                      DIDN&apos;T MAKE THIS CHANGE?
                    </div>
                    <p style="margin:0;font-size:12.5px;line-height:1.55;color:#52525B;">
                      If you did not reset your password, immediately use <strong>Forgot Password</strong> on JMC CarMoto to regain access and secure your email account.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background-color:#F7F7F8;border-top:1px solid #E5E7EB;padding:16px 28px;text-align:center;">
              <div style="font-size:12px;font-weight:900;letter-spacing:1.4px;text-transform:uppercase;color:#111111;">
                JMC <span style="color:#DC2626;">CARMOTO</span>
              </div>
              <div style="font-size:11px;color:#71717A;margin-top:4px;">
                Protected with HttpOnly encrypted sessions and Turso Cloud sync.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    'JMC CARMOTO — PASSWORD UPDATED',
    '',
    params.recipientName ? `Hi ${params.recipientName.trim()},` : 'Hi Rider,',
    '',
    `Your JMC CarMoto account password was successfully changed on ${changedAt}. All older sessions have been signed out for your protection.`,
    '',
    'If you did not make this change, immediately reset your password on JMC CarMoto and secure your email account.',
    '',
    '— JMC CarMoto',
  ].join('\n');

  return dispatchEmail({
    to: params.to,
    recipientName: params.recipientName,
    subject,
    html,
    text,
    devLogLabel: 'PASSWORD_CHANGED',
    devLogHighlight: `Changed at ${changedAt}`,
  });
}

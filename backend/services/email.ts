import { Resend } from 'resend';
import { escapeHtml } from './security.ts';
import type { EmailPreviewRecord } from '../../shared/types.ts';

export type EmailTemplateKey =
  | 'welcome'
  | 'email_verify'
  | 'otp'
  | 'login_confirmation'
  | 'deposit_notification'
  | 'withdrawal_notification'
  | 'loan_notification'
  | 'affiliate_notification'
  | 'bonus_notification'
  | 'password_changed'
  | 'admin_notification';

const emailLog: EmailPreviewRecord[] = [];

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  return new Resend(apiKey);
}

function renderBrandLayout(title: string, intro: string, contentHtml: string): string {
  const safeTitle = escapeHtml(title);
  const safeIntro = escapeHtml(intro);
  return `<!doctype html>
<html lang="fr">
  <body style="margin:0;padding:0;background:#F3F5F8;font-family:'Plus Jakarta Sans',Arial,sans-serif;color:#202B3C;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
            <tr>
              <td style="background:#071A33;padding:28px 32px;">
                <span style="font-size:20px;font-weight:700;letter-spacing:0.06em;color:#FFFFFF;">NEXUS <span style="color:#FF6B00;">BANK</span></span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 12px;font-size:22px;color:#071A33;">${safeTitle}</h1>
                <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#475569;">${safeIntro}</p>
                ${contentHtml}
                <p style="margin:28px 0 0;font-size:13px;color:#64748B;line-height:1.5;">
                  L’équipe NEXUS BANK<br/>
                  <span style="font-size:12px;">Environnement de démonstration — Aucune opération financière réelle n’est exécutée.</span>
                </p>
              </td>
            </tr>
            <tr>
              <td style="background:#F3F5F8;padding:18px 32px;font-size:12px;color:#64748B;">
                © ${new Date().getFullYear()} NEXUS BANK · Support : ${escapeHtml(process.env.SUPPORT_EMAIL || 'support@nexusbank-demo.local')}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendNexusEmail(params: {
  to: string;
  subject: string;
  template: EmailTemplateKey;
  title: string;
  intro: string;
  detailRows?: { label: string; value: string }[];
  otpCode?: string;
}): Promise<{ delivered: boolean; mode: 'resend' | 'preview' }> {
  const detailsHtml = params.detailRows?.length
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F3F5F8;border-radius:10px;padding:16px;margin-top:16px;">
        ${params.detailRows
          .map(
            (row) => `<tr>
              <td style="padding:6px 8px;font-size:13px;color:#64748B;">${escapeHtml(row.label)}</td>
              <td style="padding:6px 8px;font-size:13px;font-weight:600;color:#071A33;text-align:right;">${escapeHtml(row.value)}</td>
            </tr>`
          )
          .join('')}
      </table>`
    : '';

  const otpHtml = params.otpCode
    ? `<div style="margin:20px 0;padding:18px;background:#071A33;color:#FFFFFF;border-radius:12px;text-align:center;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.25em;">
        ${escapeHtml(params.otpCode)}
      </div>`
    : '';

  const html = renderBrandLayout(params.title, params.intro, `${otpHtml}${detailsHtml}`);
  const from = process.env.EMAIL_FROM || 'NEXUS BANK <no-reply@nexusbank-demo.local>';
  const resend = getResendClient();

  let delivered = false;
  if (resend) {
    try {
      await resend.emails.send({
        from,
        to: params.to,
        subject: params.subject,
        html,
      });
      delivered = true;
    } catch (err) {
      console.error('[RESEND] E-mail send failed:', err instanceof Error ? err.message : 'unknown');
    }
  }

  emailLog.unshift({
    id: `mail_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    to: params.to,
    subject: params.subject,
    template: params.template,
    deliveredViaResend: delivered,
    createdAt: new Date().toISOString(),
  });
  if (emailLog.length > 80) emailLog.length = 80;

  return {
    delivered,
    mode: delivered ? 'resend' : 'preview',
  };
}

export function getRecentEmailLogs(): EmailPreviewRecord[] {
  return emailLog.slice(0, 30);
}

'use strict';
const prisma = require('../prisma');
const { cacheGet, cacheSet, cacheDel, cacheDelPrefix } = require('./redis');

const DEFAULT_TEMPLATES = {
  welcome: {
    key: 'welcome',
    name: 'Welcome & 7-Day Free Trial',
    category: 'Account',
    variables: ['name', 'hubUrl', 'supportEmail', 'supportPhone'],
    subject: 'Welcome to Paniquill — your 7-day calm space is ready',
    preheader: 'Your private Journal Hub trial is now active. Take it at your own pace.',
    heading: 'Welcome to Paniquill, {{name}}.',
    body: `We are genuinely glad you are here. Starting a calmer routine does not have to be overwhelming — even two quiet minutes a day can gently shift how you feel.

Your complimentary 7-day Journal Hub trial is now active with full access to every tool:
- Anxiety Meter: a quick, private GAD-7 check-in to understand how you are feeling today
- Mood Mirror: track daily emotions and see your gentle monthly rhythm
- Reflection Prompts: guided writing prompts tailored to your mood, with voice-to-text
- AI Companion & Breathe: a calm, non-judgmental space to untangle racing thoughts anytime

Everything you write in Paniquill is encrypted before it is saved — strictly private to you, never read by our team, and always yours to export or delete.

With warmth and care,
The Paniquill Team`,
    ctaLabel: 'Open my Journal Hub',
    footerNote: 'You are receiving this email because you created an account on Paniquill.',
  },
  trial_ending: {
    key: 'trial_ending',
    name: '7-Day Trial Ending Reminder',
    category: 'Billing',
    variables: ['name', 'daysLeft', 'upgradeUrl', 'supportEmail', 'supportPhone'],
    subject: 'Your Paniquill 7-day trial ends in {{daysLeft}} — your data stays safe',
    preheader: 'Renew anytime to keep full Journal Hub access. Nothing you wrote will be deleted.',
    heading: 'A gentle heads-up about your trial.',
    body: `Hi {{name}},

Your 7-day free Journal Hub trial ends in {{daysLeft}}. We wanted to remind you ahead of time — no surprises and no automatic charges.

First, a promise: we never delete your journal entries, mood history, or Anxiety Meter results when a trial ends. Everything stays safely encrypted in your account and unlocks the moment you choose a pass.

With a Paniquill Calm Pass, you keep uninterrupted access to:
- Daily personalized Reflection Prompts & encrypted journal archive
- Weekly AI Insights & My Journey calm garden milestones
- Unlimited private conversations with your AI Companion

You can choose a Monthly or Quarterly pass anytime, or simply export your progress from My Account → My Data.

With warmth and care,
The Paniquill Team`,
    ctaLabel: 'View membership plans',
    footerNote: 'No card was charged automatically. Renew only if Paniquill has been helpful to you.',
  },
  password_reset: {
    key: 'password_reset',
    name: 'Password Reset',
    category: 'Security',
    variables: ['name', 'resetUrl', 'supportEmail', 'supportPhone'],
    subject: 'Reset your Paniquill password',
    preheader: 'Use this secure, single-use link to set a new password (expires in 1 hour).',
    heading: 'Reset your password',
    body: `Hi {{name}},

We received a request to reset the password for your Paniquill account. Click the button below to choose a new password.

Security details:
- Link Validity: Expires in 1 hour
- Usage: Single-use only (automatically invalidated after reset)

If you did not request a password reset, you can safely ignore this email — your password will remain unchanged and your account stays secure.

With care,
Paniquill Account Security`,
    ctaLabel: 'Reset my password',
    footerNote: 'For your safety, Paniquill staff will never ask you for your password or reset link.',
  },
  order_confirmation: {
    key: 'order_confirmation',
    name: 'Order Confirmation',
    category: 'Commerce',
    variables: ['name', 'orderNumber', 'items', 'total', 'orderUrl', 'supportEmail', 'supportPhone'],
    subject: 'Order #{{orderNumber}} confirmed — Paniquill',
    preheader: 'Thank you for your order. We are packing it by hand with care.',
    heading: 'Thank you for your order, {{name}}.',
    body: `We have received your payment and your Paniquill order is now confirmed. Every parcel is packed by hand in Bangalore with care.

Order Summary:
- Order Number: #{{orderNumber}}
- Items: {{items}}
- Total Paid: {{total}} (Free shipping across India)

What happens next:
- Our team packs your order within 1–2 business days
- As soon as it is dispatched, we will email you the courier name and live tracking link
- Standard delivery usually arrives within 3–5 business days

Thank you for letting Paniquill be a small part of your calm routine.

With warmth,
Paniquill Orders & Care`,
    ctaLabel: 'View & track order',
    footerNote: 'Damaged or defective item? We offer a 7-day free replacement or full refund.',
  },
  order_shipped: {
    key: 'order_shipped',
    name: 'Order Shipped & Tracking',
    category: 'Commerce',
    variables: ['name', 'orderNumber', 'courier', 'trackingId', 'trackingUrl', 'supportEmail', 'supportPhone'],
    subject: 'Your Paniquill order #{{orderNumber}} is on its way',
    preheader: 'Dispatched via {{courier}} — track your parcel live.',
    heading: 'Your order is on its way.',
    body: `Hi {{name}},

Good news — your Paniquill parcel has been packed and handed over to our delivery partner.

Shipment Details:
- Order Number: #{{orderNumber}}
- Courier Partner: {{courier}}
- Tracking ID: {{trackingId}}

Please allow a few hours for the courier partner's live tracking link to show the first scan. Standard delivery takes 3–5 business days across India.

With warmth,
Paniquill Orders & Care`,
    ctaLabel: 'Track my parcel',
    footerNote: 'Need help with delivery? Reach our care desk below with your order number.',
  },
  order_delivered: {
    key: 'order_delivered',
    name: 'Order Delivered & Gentle Check-In',
    category: 'Commerce',
    variables: ['name', 'orderNumber', 'reviewUrl', 'supportEmail', 'supportPhone'],
    subject: 'Your Paniquill parcel (#{{orderNumber}}) has arrived',
    preheader: 'We hope it brings a little calm to your desk.',
    heading: 'Your parcel has arrived.',
    body: `Hi {{name}},

Our delivery partner confirmed that your Paniquill order #{{orderNumber}} has been delivered.

When you open your journal for the first time, there is no right or wrong way to begin — start on any page, write two honest lines, and let the rest wait for tomorrow.

If everything arrived safely and you have a moment, sharing a short verified review helps other readers find a gentle place to start. If anything arrived damaged, reply right away and we will replace it free of charge.

With warmth,
The Paniquill Team`,
    ctaLabel: 'Share a verified review',
    footerNote: '7-day hassle-free replacement or full refund on any damaged item.',
  },
  order_refunded: {
    key: 'order_refunded',
    name: 'Refund Processed',
    category: 'Commerce',
    variables: ['name', 'orderNumber', 'refundAmount', 'refundRef', 'supportEmail', 'supportPhone'],
    subject: 'Refund processed for Order #{{orderNumber}} — Paniquill',
    preheader: 'Your refund of {{refundAmount}} has been initiated.',
    heading: 'Your refund has been processed.',
    body: `Hi {{name}},

We have processed your refund for Paniquill Order #{{orderNumber}}.

Refund Details:
- Order Number: #{{orderNumber}}
- Refund Amount: {{refundAmount}}
- Reference ID: {{refundRef}}

Depending on your bank or UPI provider, the amount typically reflects in your original payment method within 5–7 business days.

With care,
Paniquill Orders & Care`,
    ctaLabel: 'View my orders',
    footerNote: 'If you do not see the credit after 7 business days, share your Reference ID with our care desk.',
  },
  booking_confirmation: {
    key: 'booking_confirmation',
    name: 'Therapy Session Confirmed',
    category: 'Therapy',
    variables: ['name', 'sessionCode', 'therapistName', 'dateTimeIst', 'sessionType', 'joinUrl', 'manageUrl', 'supportEmail', 'supportPhone'],
    subject: 'Session confirmed with {{therapistName}} — Paniquill',
    preheader: 'Your private video session is booked for {{dateTimeIst}} IST.',
    heading: 'Your therapy session is confirmed.',
    body: `Hi {{name}},

Taking time to talk things through is a meaningful step. Your private video session is confirmed.

Session Details:
- Session ID: {{sessionCode}}
- Therapist: {{therapistName}}
- Session Type: {{sessionType}}
- Date & Time: {{dateTimeIst}} IST
- Private Video Link: {{joinUrl}}
- Manage / Reschedule: {{manageUrl}}

Before your session:
- Your private 1-on-1 encrypted video room opens 10 minutes before start time (5 minutes for discovery calls) — no app download required
- Find a quiet, comfortable space with a stable internet connection and a glass of water
- Need to change the time? You can reschedule directly from My Account up to 1 hour before start time

With warmth and care,
Paniquill Therapy Care`,
    ctaLabel: 'Join video session',
    footerNote: 'Paniquill therapy is confidential and not an emergency service. Crisis helpline: Tele-MANAS 14416 / 1800-891-4416 (24×7 India).',
  },
  booking_rescheduled: {
    key: 'booking_rescheduled',
    name: 'Therapy Session Rescheduled',
    category: 'Therapy',
    variables: ['name', 'therapistName', 'dateTimeIst', 'joinUrl', 'supportEmail', 'supportPhone'],
    subject: 'Session rescheduled — {{therapistName}} ({{dateTimeIst}} IST)',
    preheader: 'Your updated therapy session time is confirmed.',
    heading: 'Your session time has been updated.',
    body: `Hi {{name}},

Your therapy session has been rescheduled and your therapist has been notified.

Updated Session Details:
- Therapist: {{therapistName}}
- New Date & Time: {{dateTimeIst}} IST

Your private video room will automatically open 10 minutes before the new start time from My Account → Orders & Sessions.

With warmth,
Paniquill Therapy Care`,
    ctaLabel: 'View my sessions',
    footerNote: 'Need to adjust again? You can reschedule up to 1 hour before the session.',
  },
  booking_cancelled: {
    key: 'booking_cancelled',
    name: 'Therapy Session Cancelled',
    category: 'Therapy',
    variables: ['name', 'therapistName', 'dateTimeIst', 'therapyUrl', 'supportEmail', 'supportPhone'],
    subject: 'Therapy session cancelled — {{therapistName}}',
    preheader: 'Your session for {{dateTimeIst}} IST has been cancelled.',
    heading: 'Your session has been cancelled.',
    body: `Hi {{name}},

This is to confirm that your therapy session with {{therapistName}} scheduled for {{dateTimeIst}} IST has been cancelled and the time slot has been released.

Whenever you feel ready, you can pick a new time that works better for you — we are always here when you need support.

With care,
Paniquill Therapy Care`,
    ctaLabel: 'Book a new time',
    footerNote: 'If you believe this cancellation was made in error or need help with a refund, please reach our care desk below.',
  },
  session_reminder: {
    key: 'session_reminder',
    name: 'Upcoming Session Reminder',
    category: 'Therapy',
    variables: ['name', 'therapistName', 'dateTimeIst', 'windowLabel', 'joinUrl', 'supportEmail', 'supportPhone'],
    subject: 'Gentle reminder: Session with {{therapistName}} in {{windowLabel}}',
    preheader: 'Your private video session begins at {{dateTimeIst}} IST.',
    heading: 'A gentle reminder for your session.',
    body: `Hi {{name}},

Your therapy session with {{therapistName}} begins in {{windowLabel}}.

Session Details:
- Therapist: {{therapistName}}
- Start Time: {{dateTimeIst}} IST

Quick pre-session checklist:
- Settle into a quiet, private corner with headphones if comfortable
- Keep a glass of water and a notebook nearby if you like to jot thoughts down
- Click the button below a few minutes early to check your camera and microphone

With warmth,
Paniquill Therapy Care`,
    ctaLabel: 'Join video session',
    footerNote: 'Automated session reminder from Paniquill Care.',
  },
  therapist_welcome: {
    key: 'therapist_welcome',
    name: 'Therapist Onboarding & Credentials',
    category: 'Therapy',
    variables: ['therapistName', 'designation', 'portalUrl', 'email', 'tempPassword', 'supportEmail', 'supportPhone'],
    subject: 'Welcome to Paniquill, {{therapistName}} — Your Confidential Portal Access',
    preheader: 'We are honoured to welcome you. Your private Therapist Portal credentials are inside.',
    heading: 'Welcome to the Paniquill clinical family.',
    body: `Dear {{therapistName}},

It is our genuine honour to welcome you to Paniquill as {{designation}}. At Paniquill, every conversation is a quiet turning point for someone navigating anxiety, overwhelm, or a difficult season — having a clinician of your warmth and calibre alongside us means the world to our community.

Your Confidential Portal Access:
- Login ID: {{email}}
- Temporary Password: {{tempPassword}}

Important First Step:
When you sign in for the first time, you will be prompted to replace this temporary password with your own permanent password before accessing your workspace.

Inside your Therapist Portal, you can:
- Set your weekly IST availability and mark Days Off (syncs immediately to the website)
- Start private 1-on-1 video sessions directly as Host with waiting-room controls
- Maintain encrypted per-client clinical notes & session timelines (private to you alone)
- Track completed sessions and monthly payout settlements

With gratitude and respect,
The Paniquill Leadership Team`,
    ctaLabel: 'Open Therapist Portal',
    footerNote: 'Please keep your login credentials strictly confidential. Reply if you need any onboarding help.',
  },
  subscription_activated: {
    key: 'subscription_activated',
    name: 'Membership Pass Activated',
    category: 'Billing',
    variables: ['name', 'planName', 'validUntil', 'hubUrl', 'supportEmail', 'supportPhone'],
    subject: 'Your {{planName}} is now active — Paniquill',
    preheader: 'Full Journal Hub access is unlocked through {{validUntil}}.',
    heading: 'Your {{planName}} is active.',
    body: `Hi {{name}},

Thank you for investing in your peace of mind. Your Paniquill membership is now active.

Membership Details:
- Plan: {{planName}}
- Active Through: {{validUntil}}

Everything unlocked for you right now:
- Unlimited encrypted Reflection Prompts & private journal archive
- Weekly AI Insights & My Journey calm garden milestones
- Private AI Companion support whenever thoughts feel heavy
- Monthly PDF progress exports from My Account → My Data

With warmth and care,
The Paniquill Team`,
    ctaLabel: 'Open Journal Hub',
    footerNote: 'Manage or view your membership anytime in My Account → My Plan.',
  },
  account_delete_otp: {
    key: 'account_delete_otp',
    name: 'Account Deletion Security OTP',
    category: 'Security',
    variables: ['name', 'otp', 'supportEmail', 'supportPhone'],
    subject: 'Your Paniquill account deletion verification code: {{otp}}',
    preheader: 'One-time security code valid for 10 minutes.',
    heading: 'Confirm permanent account deletion',
    body: `Hi {{name}},

We received a request to permanently delete your Paniquill account. To protect your privacy, please enter the one-time security code below to confirm:

- Verification Code: {{otp}}
- Expires In: 10 minutes

What will be permanently erased once confirmed:
- Your profile, login credentials, and active sessions
- All encrypted Journal Hub entries, mood check-ins, Anxiety Meter results, and AI Companion chats

If you did not request account deletion, please ignore this email and reset your password immediately.

With care,
Paniquill Account Security`,
    ctaLabel: '',
    footerNote: 'Permanent deletion cannot be undone once confirmed with this OTP.',
  },
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function interpolate(str, vars, escapeValues = false) {
  return String(str || '').replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => {
    const val = vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : '';
    return escapeValues ? escapeHtml(val) : val;
  });
}

async function getPublicSupportContact() {
  const ck = 'cache:settings:public';
  const cached = await cacheGet(ck).catch(() => null);
  if (cached) {
    return {
      supportEmail: cached.site_email || 'support@paniquill.com',
      supportPhone: cached.site_phone || '',
      supportHours: cached.support_hours || 'Mon–Sat, 10am–6pm IST',
      sellerName: cached.seller_name || 'Paniquill',
    };
  }
  const rows = await prisma.setting.findMany({
    where: { key: { in: ['site_email', 'site_phone', 'support_hours', 'seller_name'] } },
  }).catch(() => []);
  const map = {};
  for (const r of rows) map[r.key] = r.value;
  return {
    supportEmail: map.site_email || 'support@paniquill.com',
    supportPhone: map.site_phone || '',
    supportHours: map.support_hours || 'Mon–Sat, 10am–6pm IST',
    sellerName: map.seller_name || 'Paniquill',
  };
}

async function listEmailTemplates() {
  const rows = await prisma.$queryRaw`
    SELECT "key", subject, preheader, heading, body, "ctaLabel", "footerNote", "updatedBy", "updatedAt"
    FROM email_templates
  `.catch(() => []);
  const customMap = new Map((rows || []).map((r) => [r.key, r]));

  return Object.values(DEFAULT_TEMPLATES).map((def) => {
    const custom = customMap.get(def.key);
    return {
      ...def,
      ...(custom ? {
        subject: custom.subject,
        preheader: custom.preheader,
        heading: custom.heading,
        body: custom.body,
        ctaLabel: custom.ctaLabel,
        footerNote: custom.footerNote,
        updatedBy: custom.updatedBy,
        updatedAt: custom.updatedAt,
      } : {}),
      customized: Boolean(custom),
    };
  });
}

async function getEmailTemplate(key) {
  const def = DEFAULT_TEMPLATES[key];
  if (!def) return null;
  const ck = `cache:email_tpl:${key}`;
  const cached = await cacheGet(ck).catch(() => null);
  if (cached) return cached;

  const rows = await prisma.$queryRaw`
    SELECT "key", subject, preheader, heading, body, "ctaLabel", "footerNote", "updatedBy", "updatedAt"
    FROM email_templates WHERE "key" = ${key} LIMIT 1
  `.catch(() => []);
  const custom = rows?.[0];
  const tpl = {
    ...def,
    ...(custom ? {
      subject: custom.subject,
      preheader: custom.preheader,
      heading: custom.heading,
      body: custom.body,
      ctaLabel: custom.ctaLabel,
      footerNote: custom.footerNote,
      updatedBy: custom.updatedBy,
      updatedAt: custom.updatedAt,
    } : {}),
    customized: Boolean(custom),
  };
  await cacheSet(ck, tpl, 120).catch(() => {});
  return tpl;
}

function buildBrandedHtml({ preheader, heading, bodyHtml, ctaLabel, ctaUrl, footerNote, contact }) {
  const safeCtaUrl = ctaUrl && /^https?:\/\//i.test(ctaUrl) ? escapeHtml(ctaUrl) : '';
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#faf6f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f1724;">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>` : ''}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf6f0;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#fffcf7;border:1px solid #e8dfd4;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="background:#24172b;padding:26px 32px;text-align:left;">
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;letter-spacing:0.18em;color:#faf6f0;font-weight:600;">PANIQUILL</div>
              <div style="font-size:12px;color:#f2ce9e;margin-top:4px;letter-spacing:0.06em;">Your mind, your calm, your pace.</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px 32px 24px;">
              ${heading ? `<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:500;line-height:1.25;color:#1f1724;">${heading}</h1>` : ''}
              <div style="font-size:15px;line-height:1.68;color:#3b3140;">${bodyHtml}</div>
              ${ctaLabel && safeCtaUrl ? `
              <div style="margin:26px 0 8px;">
                <a href="${safeCtaUrl}" style="display:inline-block;background:#24172b;color:#faf6f0;padding:13px 26px;border-radius:999px;text-decoration:none;font-size:14px;font-weight:600;">${escapeHtml(ctaLabel)} &rarr;</a>
              </div>
              <p style="margin:10px 0 0;font-size:12px;color:#7a6f80;word-break:break-all;">Or copy this link: <a href="${safeCtaUrl}" style="color:#b4532a;">${safeCtaUrl}</a></p>` : ''}
            </td>
          </tr>
          <tr>
            <td style="background:#f5efe6;padding:20px 32px;border-top:1px solid #e8dfd4;">
              ${footerNote ? `<p style="margin:0 0 10px;font-size:12px;line-height:1.5;color:#6a5f6f;">${escapeHtml(footerNote)}</p>` : ''}
              <p style="margin:0;font-size:12px;line-height:1.6;color:#4a3f50;">
                Need help? Email <a href="mailto:${escapeHtml(contact.supportEmail)}" style="color:#b4532a;text-decoration:none;font-weight:600;">${escapeHtml(contact.supportEmail)}</a>
                ${contact.supportPhone ? ` &middot; Call/WhatsApp <strong>${escapeHtml(contact.supportPhone)}</strong>` : ''}
                ${contact.supportHours ? ` (${escapeHtml(contact.supportHours)})` : ''}
              </p>
              <p style="margin:8px 0 0;font-size:11px;color:#8a7f90;">&copy; ${new Date().getFullYear()} ${escapeHtml(contact.sellerName)} &middot; Bangalore, India</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function formatRichEmailBody(rawBody) {
  const blocks = String(rawBody || '').split(/\n{2,}/);
  return blocks.map((block) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const bulletLines = lines.filter((l) => /^[-•]\s+/.test(l));
    if (bulletLines.length > 0 && bulletLines.length === lines.length) {
      const items = lines.map((l) => {
        const clean = l.replace(/^[-•]\s+/, '');
        const colonIdx = clean.indexOf(':');
        if (colonIdx > 0 && colonIdx < 32) {
          const label = escapeHtml(clean.slice(0, colonIdx));
          const rest = escapeHtml(clean.slice(colonIdx + 1).trim());
          return `<li style="margin:0 0 8px;"><strong style="color:#1f1724;">${label}:</strong> ${rest}</li>`;
        }
        return `<li style="margin:0 0 8px;">${escapeHtml(clean)}</li>`;
      }).join('');
      return `<div style="background:#f7f2ea;border:1px solid #eadfd2;border-radius:14px;padding:16px 20px 8px;margin:0 0 16px;"><ul style="margin:0;padding-left:18px;color:#3b3140;">${items}</ul></div>`;
    }
    if (bulletLines.length > 0) {
      const intro = [];
      const bullets = [];
      for (const l of lines) {
        if (/^[-•]\s+/.test(l)) bullets.push(l);
        else intro.push(l);
      }
      const introHtml = intro.length
        ? `<p style="margin:0 0 10px;font-weight:600;color:#24172b;">${escapeHtml(intro.join(' '))}</p>`
        : '';
      const items = bullets.map((l) => {
        const clean = l.replace(/^[-•]\s+/, '');
        const colonIdx = clean.indexOf(':');
        if (colonIdx > 0 && colonIdx < 32) {
          const label = escapeHtml(clean.slice(0, colonIdx));
          const rest = escapeHtml(clean.slice(colonIdx + 1).trim());
          return `<li style="margin:0 0 8px;"><strong style="color:#1f1724;">${label}:</strong> ${rest}</li>`;
        }
        return `<li style="margin:0 0 8px;">${escapeHtml(clean)}</li>`;
      }).join('');
      return `<div style="background:#f7f2ea;border:1px solid #eadfd2;border-radius:14px;padding:16px 20px 8px;margin:0 0 16px;">${introHtml}<ul style="margin:0;padding-left:18px;color:#3b3140;">${items}</ul></div>`;
    }
    return `<p style="margin:0 0 14px;">${escapeHtml(block).replace(/\n/g, '<br>')}</p>`;
  }).join('');
}

async function renderEmailTemplate(key, vars = {}, overrideTpl = null) {
  const tpl = overrideTpl || (await getEmailTemplate(key));
  if (!tpl) throw new Error(`Unknown email template: ${key}`);
  const contact = await getPublicSupportContact();
  const mergedVars = { ...contact, ...vars };

  const subject = interpolate(tpl.subject, mergedVars, false);
  const preheader = interpolate(tpl.preheader, mergedVars, false);
  const heading = interpolate(tpl.heading, mergedVars, true);
  const rawBody = interpolate(tpl.body, mergedVars, false);
  const bodyHtml = formatRichEmailBody(rawBody);
  const ctaLabel = interpolate(tpl.ctaLabel, mergedVars, false);
  const footerNote = interpolate(tpl.footerNote, mergedVars, false);
  const ctaUrl = vars.ctaUrl || vars.resetUrl || vars.joinUrl || vars.orderUrl || vars.trackingUrl || vars.portalUrl || vars.hubUrl || vars.upgradeUrl || vars.reviewUrl || vars.therapyUrl || '';

  const html = buildBrandedHtml({ preheader, heading, bodyHtml, ctaLabel, ctaUrl, footerNote, contact });
  const text = [
    interpolate(tpl.heading, mergedVars, false),
    '',
    rawBody,
    ctaUrl ? `\n${ctaLabel || 'Open link'}: ${ctaUrl}` : '',
    '',
    footerNote,
    `Support: ${contact.supportEmail}${contact.supportPhone ? ` | ${contact.supportPhone}` : ''} (${contact.supportHours})`,
  ].filter((x) => x !== undefined).join('\n');

  return { subject, html, text, contact };
}

async function invalidateEmailTemplateCache(key) {
  if (key) await cacheDel(`cache:email_tpl:${key}`).catch(() => {});
  else await cacheDelPrefix('cache:email_tpl:').catch(() => {});
}

module.exports = {
  DEFAULT_TEMPLATES,
  listEmailTemplates,
  getEmailTemplate,
  renderEmailTemplate,
  invalidateEmailTemplateCache,
  getPublicSupportContact,
};

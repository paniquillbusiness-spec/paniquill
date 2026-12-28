'use strict';
const nodemailer = require('nodemailer');

const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.zoho.in',
  port: smtpPort,
  secure: smtpPort === 465,
  connectionTimeout: 8000,
  greetingTimeout: 8000,
  socketTimeout: 12000,
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
});

const FROM_NAME = process.env.EMAIL_FROM_NAME || 'Paniquill';
const FROM_DEFAULT = `"${FROM_NAME}" <${process.env.EMAIL_FROM || process.env.SMTP_USER || 'support@paniquill.com'}>`;
const FROM_NOREPLY = `"${FROM_NAME}" <${process.env.EMAIL_FROM_NOREPLY || 'noreply@paniquill.com'}>`;
const FROM_ORDERS = `"${FROM_NAME} Orders" <${process.env.EMAIL_FROM_ORDERS || process.env.EMAIL_FROM || 'orders@paniquill.com'}>`;
const FROM_THERAPY = `"${FROM_NAME} Therapy" <${process.env.EMAIL_FROM_THERAPY || process.env.EMAIL_FROM || 'therapist@paniquill.com'}>`;

async function sendMail({ to, cc, bcc, subject, html, text, from }) {
  const sender = from || FROM_DEFAULT;

  // Prefer HTTPS email API (Resend) when configured — bypasses Render SMTP port blocks (25/465/587).
  if (process.env.RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: sender,
        to: Array.isArray(to) ? to : [to],
        ...(cc ? { cc: Array.isArray(cc) ? cc : [cc] } : {}),
        ...(bcc ? { bcc: Array.isArray(bcc) ? bcc : [bcc] } : {}),
        subject,
        html,
        text,
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.message || `Resend API error (${res.status})`);
    }
    return res.json();
  }

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log(`[Mail] SMTP/Resend not configured — skipping mail to ${to}: ${subject}`);
    return;
  }
  return transporter.sendMail({
    from: sender,
    to,
    ...(cc ? { cc } : {}),
    ...(bcc ? { bcc } : {}),
    subject,
    html,
    text,
  });
}

const { renderEmailTemplate } = require('./emailTemplates');

// ─── Templates (DB-managed + branded Paniquill HTML) ──────────────────────────
async function sendTemplatedEmail(key, { to, vars = {}, from }) {
  const rendered = await renderEmailTemplate(key, vars);
  return sendMail({
    from: from || FROM_DEFAULT,
    to,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  });
}

async function sendWelcome({ to, name }) {
  const siteUrl = (process.env.WEBSITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  await sendTemplatedEmail('welcome', {
    to,
    vars: { name: name || 'there', hubUrl: `${siteUrl}/hub` },
  });
}

async function sendPasswordReset({ to, name, resetUrl }) {
  await sendTemplatedEmail('password_reset', {
    to,
    from: FROM_NOREPLY,
    vars: { name: name || 'there', resetUrl },
  });
}

async function sendOrderConfirmation({ to, order, orderId, totalPaise, items: rawItems, name }) {
  const siteUrl = (process.env.WEBSITE_URL || 'http://localhost:3000').replace(/\/$/, '');
  const list = rawItems || order?.items || [];
  const items = list.map((i) => `${i.name} × ${i.qty}`).join(', ');
  const oid = orderId || order?.id || '';
  const totalP = totalPaise ?? order?.totalPaise ?? 0;
  await sendTemplatedEmail('order_confirmation', {
    from: FROM_ORDERS,
    to,
    vars: {
      name: name || order?.address?.name || 'there',
      orderNumber: oid.slice(0, 8).toUpperCase(),
      items: items || 'Paniquill Order',
      total: `₹${(totalP / 100).toLocaleString('en-IN')}`,
      orderUrl: `${siteUrl}/order/${oid}`,
    },
  });
}

async function sendBookingConfirmation({ to, booking, therapistName, startsAt, meetingLink, name }) {
  const siteUrl = (process.env.WEBSITE_URL || 'https://www.paniquill.com').replace(/\/$/, '');
  const slotDate = startsAt || booking?.startsAt;
  const manageUrl = `${siteUrl}/account/orders#sessions`;
  const doctorName = therapistName || booking?.therapist?.name || 'your Paniquill therapist';
  const isDiscovery = booking?.type === 'discovery';
  const mins = isDiscovery ? 15 : (booking?.therapist?.sessionMinutes || 50);
  const sessionCode = booking?.id
    ? `PQ-SES-${String(booking.id).replace(/-/g, '').slice(0, 6).toUpperCase()}`
    : 'PQ-SES';
  const dateTimeIst = slotDate
    ? new Date(slotDate).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
    : '';
  const directLink = meetingLink || booking?.meetingLink || manageUrl;
  await sendTemplatedEmail('booking_confirmation', {
    from: FROM_THERAPY,
    to,
    vars: {
      name: name || 'there',
      sessionCode,
      therapistName: doctorName,
      dateTimeIst,
      sessionType: isDiscovery ? '15-minute discovery call' : `${mins}-minute therapy session`,
      joinUrl: directLink,
      manageUrl,
    },
  });
}

async function sendNewsletterConfirm({ to, confirmUrl }) {
  await sendMail({
    to,
    subject: 'Confirm your Paniquill newsletter subscription',
    html: `<p>Click <a href="${confirmUrl}">here</a> to confirm your subscription.</p>`,
    text: `Confirm your subscription: ${confirmUrl}`,
  });
}

module.exports = {
  FROM_NOREPLY,
  FROM_ORDERS,
  FROM_THERAPY,
  sendMail,
  sendTemplatedEmail,
  sendWelcome,
  sendPasswordReset,
  sendOrderConfirmation,
  sendBookingConfirmation,
  sendNewsletterConfirm,
};


'use strict';

/**
 * Zoho Workplace Cliq incoming webhook notifier.
 * Uses free included Zoho Cliq channels (#orders, #support, #therapy-ops, #alerts).
 * Gracefully no-ops if webhook URLs are not configured yet.
 */
async function sendCliqAlert(channel, { title, text, theme = 'modern-inline' }) {
  const envMap = {
    orders: process.env.ZOHO_CLIQ_WEBHOOK_ORDERS,
    support: process.env.ZOHO_CLIQ_WEBHOOK_SUPPORT,
    therapy: process.env.ZOHO_CLIQ_WEBHOOK_THERAPY,
    alerts: process.env.ZOHO_CLIQ_WEBHOOK_ALERTS,
  };
  const url = envMap[channel] || process.env.ZOHO_CLIQ_WEBHOOK_ALERTS;
  if (!url) return { sent: false, reason: 'webhook_not_configured' };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text,
      card: { title: `Paniquill · ${title}`, theme },
    }),
  });
  if (!res.ok) {
    throw new Error(`Zoho Cliq webhook failed (${res.status})`);
  }
  return { sent: true };
}

module.exports = { sendCliqAlert };

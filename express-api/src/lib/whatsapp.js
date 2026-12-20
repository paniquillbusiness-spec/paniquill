'use strict';

/**
 * Meta WhatsApp Cloud API adapter for Paniquill booking confirmations & session reminders.
 * Set WHATSAPP_TOKEN and WHATSAPP_PHONE_ID in express-api/.env to send live WhatsApp messages.
 */
async function sendWhatsAppMessage(phone, text) {
  const cleanPhone = String(phone || '').replace(/[^\d]/g, '');
  if (!cleanPhone || cleanPhone.length < 10) {
    return { sent: false, skipped: true, reason: 'no_phone' };
  }
  const normalizedPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  const token = process.env.WHATSAPP_TOKEN || '';
  const phoneId = process.env.WHATSAPP_PHONE_ID || '';

  if (!token || !phoneId) {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`💬  [WhatsApp Sandbox] → +${normalizedPhone}: ${text.slice(0, 140)}`);
    }
    return { sent: false, sandbox: true, to: normalizedPhone };
  }

  const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: normalizedPhone,
      type: 'text',
      text: { body: text },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`WhatsApp API error (${res.status}): ${errText.slice(0, 180)}`);
  }
  return { sent: true, to: normalizedPhone };
}

module.exports = { sendWhatsAppMessage };

'use strict';
const crypto = require('crypto');

const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const FREEBUSY_URL = 'https://www.googleapis.com/calendar/v3/freeBusy';

let cachedToken = { token: null, expiresAt: 0 };

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function isConfigured() {
  const hasServiceAccount = Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
  );
  const hasOAuth = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN
  );
  return hasServiceAccount || hasOAuth;
}

async function getAccessToken() {
  if (cachedToken.token && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.token;
  }

  // Option A: OAuth2 refresh token (best for personal/workspace Google Calendars + Google Meet links)
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN) {
    const body = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
      grant_type: 'refresh_token',
    });
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) throw new Error(`Google OAuth token failed (${res.status})`);
    const data = await res.json();
    cachedToken = { token: data.access_token, expiresAt: Date.now() + (data.expires_in || 3500) * 1000 };
    return cachedToken.token;
  }

  // Option B: Service Account JWT
  if (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) {
    const now = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const payload = base64Url(
      JSON.stringify({
        iss: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
        scope: CALENDAR_SCOPE,
        aud: TOKEN_URL,
        iat: now,
        exp: now + 3600,
      })
    );
    const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY.replace(/\\n/g, '\n');
    const signature = crypto.createSign('RSA-SHA256').update(`${header}.${payload}`).sign(privateKey);
    const assertion = `${header}.${payload}.${base64Url(signature)}`;

    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });
    if (!res.ok) throw new Error(`Google Service Account auth failed (${res.status})`);
    const data = await res.json();
    cachedToken = { token: data.access_token, expiresAt: Date.now() + (data.expires_in || 3500) * 1000 };
    return cachedToken.token;
  }

  return null;
}

/**
 * Query Google Calendar FreeBusy API for busy intervals.
 * Returns { synced: boolean, busy: Array<{ start: number, end: number }> }.
 */
async function getBusyWindows(calendarId, timeMin, timeMax) {
  const targetId = calendarId || process.env.GOOGLE_CALENDAR_ID;
  if (!isConfigured() || !targetId) {
    return { synced: false, busy: [] };
  }

  try {
    const token = await getAccessToken();
    if (!token) return { synced: false, busy: [] };

    const res = await fetch(FREEBUSY_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        timeMin: new Date(timeMin).toISOString(),
        timeMax: new Date(timeMax).toISOString(),
        timeZone: 'Asia/Kolkata',
        items: [{ id: targetId }],
      }),
    });
    if (!res.ok) return { synced: false, busy: [] };

    const data = await res.json();
    const rawBusy = data?.calendars?.[targetId]?.busy || [];
    return {
      synced: true,
      busy: rawBusy.map((b) => ({
        start: new Date(b.start).getTime(),
        end: new Date(b.end).getTime(),
      })),
    };
  } catch (err) {
    console.warn('Google Calendar FreeBusy check failed:', err.message);
    return { synced: false, busy: [] };
  }
}

/**
 * Create a private event on the therapist's Google Calendar with a Google Meet link
 * restricted to the invited therapist & customer (guests cannot invite others or modify).
 */
async function createCalendarEvent({
  calendarId,
  summary,
  description,
  startsAt,
  endsAt,
  attendeeEmail,
  attendeeEmails,
}) {
  const targetId = calendarId || process.env.GOOGLE_CALENDAR_ID;
  if (!isConfigured() || !targetId) return null;

  try {
    const token = await getAccessToken();
    if (!token) return null;

    const emails = [
      ...(Array.isArray(attendeeEmails) ? attendeeEmails : []),
      ...(attendeeEmail ? [attendeeEmail] : []),
    ]
      .map((e) => String(e || '').trim().toLowerCase())
      .filter((e, i, arr) => e && e.includes('@') && arr.indexOf(e) === i);

    const eventBody = {
      summary,
      description,
      start: { dateTime: new Date(startsAt).toISOString(), timeZone: 'Asia/Kolkata' },
      end: { dateTime: new Date(endsAt).toISOString(), timeZone: 'Asia/Kolkata' },
      visibility: 'private',
      guestsCanInviteOthers: false,
      guestsCanModify: false,
      guestsCanSeeOtherGuests: false,
      conferenceData: {
        createRequest: {
          requestId: `pq-${crypto.randomBytes(8).toString('hex')}`,
          conferenceSolutionKey: { type: 'hangoutsMeet' },
        },
      },
    };
    if (emails.length) {
      eventBody.attendees = emails.map((email) => ({ email }));
    }

    const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      targetId
    )}/events?conferenceDataVersion=1&sendUpdates=none`;

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventBody),
    });
    if (!res.ok) return null;

    const created = await res.json();
    return {
      eventId: created.id,
      htmlLink: created.htmlLink,
      meetingLink: created.hangoutLink || created.conferenceData?.entryPoints?.[0]?.uri || null,
    };
  } catch (err) {
    console.warn('Google Calendar event creation failed:', err.message);
    return null;
  }
}

/**
 * Build a direct "Add to Google Calendar" URL for the user's own calendar.
 */
function buildAddToCalendarUrl({ title, details, startsAt, endsAt, location }) {
  const fmt = (d) =>
    new Date(d)
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${fmt(startsAt)}/${fmt(endsAt)}`,
    details: details || '',
    location: location || 'Online Video Session (Paniquill)',
    ctz: 'Asia/Kolkata',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

module.exports = {
  isConfigured,
  getBusyWindows,
  createCalendarEvent,
  buildAddToCalendarUrl,
};

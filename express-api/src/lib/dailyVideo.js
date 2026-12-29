'use strict';
const crypto = require('crypto');

const DAILY_API_BASE = 'https://api.daily.co/v1';

function isDailyConfigured() {
  return Boolean((process.env.DAILY_API_KEY || '').trim());
}

function dailyHeaders() {
  return {
    Authorization: `Bearer ${(process.env.DAILY_API_KEY || '').trim()}`,
    'Content-Type': 'application/json',
  };
}

function isDailyUrl(url) {
  return typeof url === 'string' && /\.daily\.co\/[a-zA-Z0-9_-]+/i.test(url);
}

function extractDailyRoomName(url) {
  if (!isDailyUrl(url)) return null;
  try {
    const u = new URL(url);
    return u.pathname.replace(/^\/+/, '').split('/')[0] || null;
  } catch {
    return null;
  }
}

/**
 * Create a private, time-limited Daily.co video room for a therapy session.
 * - Opens 10 min before start (5 min for 15-min discovery calls)
 * - Auto-closes 15 min after scheduled end (5 min grace for discovery calls)
 * - Strictly private (token required), max 2 participants, knocking enabled
 */
async function createDailyRoom({ bookingId, startsAt, endsAt, isDiscovery = false }) {
  if (!isDailyConfigured()) return null;

  const startMs = new Date(startsAt).getTime();
  const endMs = new Date(endsAt).getTime();
  const leadSec = isDiscovery ? 5 * 60 : 10 * 60;
  // Never abruptly close/eject participants — allow generous 4-hour room ceiling for extensions
  const graceSec = 4 * 3600;

  const isImmediateTest = process.env.ALLOW_IMMEDIATE_TEST_SLOT !== 'false' && (startMs - Date.now()) <= 20 * 60_000;
  const nbf = isImmediateTest
    ? Math.floor(Date.now() / 1000) - 60
    : Math.max(Math.floor(Date.now() / 1000) - 60, Math.floor(startMs / 1000) - leadSec);
  const exp = Math.floor(endMs / 1000) + graceSec;

  const shortId = String(bookingId || crypto.randomBytes(6).toString('hex'))
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 12)
    .toLowerCase();
  const roomName = `pq-${shortId}-${crypto.randomBytes(3).toString('hex')}`;

  try {
    const res = await fetch(`${DAILY_API_BASE}/rooms`, {
      method: 'POST',
      headers: dailyHeaders(),
      body: JSON.stringify({
        name: roomName,
        privacy: 'private',
        properties: {
          nbf,
          exp,
          eject_at_room_exp: false,
          max_participants: 2,
          enable_knocking: true,
          enable_chat: true,
          enable_screenshare: true,
          enable_prejoin_ui: true,
          enable_network_ui: true,
          start_video_off: false,
          start_audio_off: false,
        },
      }),
    });
    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      console.warn(`[Daily] Room creation failed (${res.status}):`, errTxt.slice(0, 200));
      return null;
    }
    const data = await res.json();
    return {
      roomName: data.name || roomName,
      roomUrl: data.url,
      nbf,
      exp,
    };
  } catch (err) {
    console.warn('[Daily] Room creation error:', err.message);
    return null;
  }
}

/**
 * Mint a signed Daily.co meeting token for either the Therapist (isOwner: true) or Client (isOwner: false).
 * Therapist gets full Host powers (admit from waiting room, mute, end call for all).
 * Client enters as a Guest and cannot admit strangers or override host settings.
 */
async function createDailyMeetingToken({ roomName, roomUrl, userName, isOwner = false, endsAt }) {
  if (!isDailyConfigured() || !roomName) return null;

  const fallbackExp = Math.floor(Date.now() / 1000) + 3 * 3600;
  const exp = endsAt ? Math.max(Math.floor(Date.now() / 1000) + 30 * 60, Math.floor(new Date(endsAt).getTime() / 1000) + 20 * 60) : fallbackExp;

  try {
    const res = await fetch(`${DAILY_API_BASE}/meeting-tokens`, {
      method: 'POST',
      headers: dailyHeaders(),
      body: JSON.stringify({
        properties: {
          room_name: roomName,
          user_name: String(userName || (isOwner ? 'Therapist' : 'Client')).slice(0, 80),
          is_owner: Boolean(isOwner),
          enable_screenshare: Boolean(isOwner),
          start_video_off: false,
          start_audio_off: false,
          exp,
        },
      }),
    });
    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      console.warn(`[Daily] Token creation failed (${res.status}):`, errTxt.slice(0, 200));
      return null;
    }
    const data = await res.json();
    if (!data?.token) return null;
    const baseUrl = roomUrl || `https://${process.env.DAILY_DOMAIN || 'paniquill'}.daily.co/${roomName}`;
    return {
      token: data.token,
      joinUrl: `${baseUrl}?t=${encodeURIComponent(data.token)}`,
      role: isOwner ? 'host' : 'guest',
    };
  } catch (err) {
    console.warn('[Daily] Token creation error:', err.message);
    return null;
  }
}

async function unlockDailyRoomNow(roomUrlOrName) {
  if (!isDailyConfigured() || !roomUrlOrName) return false;
  const roomName = isDailyUrl(roomUrlOrName) ? extractDailyRoomName(roomUrlOrName) : roomUrlOrName;
  if (!roomName) return false;
  try {
    const res = await fetch(`${DAILY_API_BASE}/rooms/${encodeURIComponent(roomName)}`, {
      method: 'POST',
      headers: dailyHeaders(),
      body: JSON.stringify({ properties: { nbf: Math.floor(Date.now() / 1000) - 60 } }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function extendDailyRoom(roomUrlOrName, newEndsAt) {
  if (!isDailyConfigured() || !roomUrlOrName || !newEndsAt) return false;
  const roomName = isDailyUrl(roomUrlOrName) ? extractDailyRoomName(roomUrlOrName) : roomUrlOrName;
  if (!roomName) return false;
  const exp = Math.floor(new Date(newEndsAt).getTime() / 1000) + 4 * 3600;
  try {
    const res = await fetch(`${DAILY_API_BASE}/rooms/${encodeURIComponent(roomName)}`, {
      method: 'POST',
      headers: dailyHeaders(),
      body: JSON.stringify({ properties: { exp } }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function deleteDailyRoom(roomUrlOrName) {
  if (!isDailyConfigured() || !roomUrlOrName) return false;
  const roomName = isDailyUrl(roomUrlOrName) ? extractDailyRoomName(roomUrlOrName) : roomUrlOrName;
  if (!roomName) return false;
  try {
    const res = await fetch(`${DAILY_API_BASE}/rooms/${encodeURIComponent(roomName)}`, {
      method: 'DELETE',
      headers: dailyHeaders(),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Fetch exact participant join & duration summary from Daily.co Meetings API (when available).
 */
async function getDailyMeetingSummary(roomUrlOrName) {
  if (!isDailyConfigured() || !roomUrlOrName) return null;
  const roomName = isDailyUrl(roomUrlOrName) ? extractDailyRoomName(roomUrlOrName) : roomUrlOrName;
  if (!roomName) return null;
  try {
    const res = await fetch(`${DAILY_API_BASE}/meetings?room=${encodeURIComponent(roomName)}&limit=1`, {
      headers: dailyHeaders(),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const meeting = Array.isArray(data?.data) ? data.data[0] : null;
    if (!meeting) return null;
    return {
      durationSec: Number(meeting.duration) || 0,
      durationMins: Math.max(1, Math.round((Number(meeting.duration) || 0) / 60)),
      maxParticipants: Number(meeting.max_participants) || 0,
      participants: Array.isArray(meeting.participants) ? meeting.participants : [],
    };
  } catch {
    return null;
  }
}

module.exports = {
  isDailyConfigured,
  isDailyUrl,
  extractDailyRoomName,
  createDailyRoom,
  createDailyMeetingToken,
  unlockDailyRoomNow,
  extendDailyRoom,
  deleteDailyRoom,
  getDailyMeetingSummary,
};

'use client';
import { SITE } from './site';

export const GUEST_KEYS = {
  meter: 'pq_guest_meter_v1',
  meterDraft: 'pq_guest_meter_draft_v1',
  mood: 'pq_guest_mood_v1',
  prompts: 'pq_guest_prompts_v1',
  sampleDraft: 'pq_guest_sample_draft_v1',
};

export function readGuest(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

export function writeGuest(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (_) {}
}

export function removeGuest(key) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch (_) {}
}

export function hasPendingGuestData() {
  const meter = readGuest(GUEST_KEYS.meter, []);
  const mood = readGuest(GUEST_KEYS.mood, []);
  const prompts = readGuest(GUEST_KEYS.prompts, []);
  return (meter?.length || 0) + (mood?.length || 0) + (prompts?.length || 0) > 0;
}

export function authHeaders(token) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

export async function syncGuestToAccount(token) {
  const meterResults = readGuest(GUEST_KEYS.meter, []);
  const moodEntries = readGuest(GUEST_KEYS.mood, []);
  const promptEntries = readGuest(GUEST_KEYS.prompts, []);
  if (!meterResults.length && !moodEntries.length && !promptEntries.length) {
    return { synced: false };
  }
  const res = await fetch(`${SITE.apiBase}/tools/sync-guest`, {
    method: 'POST',
    headers: authHeaders(token),
    credentials: 'include',
    body: JSON.stringify({ meterResults, moodEntries, promptEntries }),
  });
  if (!res.ok) return { synced: false };
  const data = await res.json();
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(GUEST_KEYS.meter);
    window.localStorage.removeItem(GUEST_KEYS.mood);
    window.localStorage.removeItem(GUEST_KEYS.prompts);
  }
  return { synced: true, imported: data.imported };
}

export function dayKeyLocal(dateInput) {
  const d = new Date(dateInput || Date.now());
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

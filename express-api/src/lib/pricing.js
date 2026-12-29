'use strict';
const crypto = require('crypto');
const prisma = require('../prisma');
const { cacheGet } = require('./redis');

const INVITE_SECRET = () => process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'dev-only-jwt-secret-change-me');

function signBookingInvite(therapistId, clientEmail = '', ttlDays = 30) {
  const secret = INVITE_SECRET();
  if (!secret || !therapistId) return '';
  const payload = {
    tid: String(therapistId),
    email: String(clientEmail || '').trim().toLowerCase(),
    exp: Math.floor(Date.now() / 1000) + ttlDays * 24 * 3600,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyBookingInvite(token, therapistId, userEmail = '') {
  try {
    const secret = INVITE_SECRET();
    if (!secret || !token || typeof token !== 'string' || !token.includes('.')) return false;
    const [body, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return false;
    if (String(payload.tid) !== String(therapistId)) return false;
    if (payload.email && userEmail && payload.email !== String(userEmail).trim().toLowerCase()) return false;
    return true;
  } catch {
    return false;
  }
}

const VALID_CATEGORIES = ['adult', 'student', 'couple'];

const DEFAULT_PRICING_PCT = {
  therapy_pricing_adult_pct: 0,
  therapy_pricing_student_pct: -20,
  therapy_pricing_couple_pct: 25,
};

function normalizeClientCategory(raw) {
  const c = String(raw || 'adult').trim().toLowerCase();
  return VALID_CATEGORIES.includes(c) ? c : 'adult';
}

function clampPct(val, fallback) {
  const n = parseFloat(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(-90, Math.min(200, Math.round(n)));
}

async function getPricingSettingsMap() {
  const cached = await cacheGet('cache:settings:public').catch(() => null);
  if (cached && cached.therapy_pricing_adult_pct !== undefined) {
    return {
      adultPct: clampPct(cached.therapy_pricing_adult_pct, DEFAULT_PRICING_PCT.therapy_pricing_adult_pct),
      studentPct: clampPct(cached.therapy_pricing_student_pct, DEFAULT_PRICING_PCT.therapy_pricing_student_pct),
      couplePct: clampPct(cached.therapy_pricing_couple_pct, DEFAULT_PRICING_PCT.therapy_pricing_couple_pct),
    };
  }
  const rows = await prisma.setting.findMany({
    where: {
      key: { in: Object.keys(DEFAULT_PRICING_PCT) },
    },
  }).catch(() => []);
  const m = {};
  for (const r of rows || []) m[r.key] = r.value;
  return {
    adultPct: clampPct(m.therapy_pricing_adult_pct, DEFAULT_PRICING_PCT.therapy_pricing_adult_pct),
    studentPct: clampPct(m.therapy_pricing_student_pct, DEFAULT_PRICING_PCT.therapy_pricing_student_pct),
    couplePct: clampPct(m.therapy_pricing_couple_pct, DEFAULT_PRICING_PCT.therapy_pricing_couple_pct),
  };
}

function computeTherapyFeePaise(baseFeePaise, rawCategory, pricingMap = {}) {
  const category = normalizeClientCategory(rawCategory);
  const base = Math.max(0, Math.round(Number(baseFeePaise) || 0));
  const adjustmentPct =
    category === 'student'
      ? clampPct(pricingMap.studentPct ?? pricingMap.therapy_pricing_student_pct, DEFAULT_PRICING_PCT.therapy_pricing_student_pct)
      : category === 'couple'
        ? clampPct(pricingMap.couplePct ?? pricingMap.therapy_pricing_couple_pct, DEFAULT_PRICING_PCT.therapy_pricing_couple_pct)
        : clampPct(pricingMap.adultPct ?? pricingMap.therapy_pricing_adult_pct, DEFAULT_PRICING_PCT.therapy_pricing_adult_pct);

  const finalFeePaise = base > 0 ? Math.max(100, Math.round((base * (100 + adjustmentPct)) / 100)) : 0;
  return {
    baseFeePaise: base,
    finalFeePaise,
    category,
    adjustmentPct,
  };
}

module.exports = {
  VALID_CATEGORIES,
  DEFAULT_PRICING_PCT,
  normalizeClientCategory,
  getPricingSettingsMap,
  computeTherapyFeePaise,
  signBookingInvite,
  verifyBookingInvite,
};

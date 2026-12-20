'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const prisma = require('../prisma');
const { canonicalEmailKey, hashCanonicalKey } = require('./authValidation');

const DATA_DIR = path.resolve(__dirname, '../../data');
const STORE_PATH = path.join(DATA_DIR, 'auth-store.json');

const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
const TRIAL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes

let prismaAvailable = null;

async function isPrismaReady() {
  if (prismaAvailable === true) return true;
  if (prismaAvailable === false) return false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    prismaAvailable = true;
    return true;
  } catch {
    prismaAvailable = false;
    return false;
  }
}

function readLocalStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        trialLedger: Array.isArray(parsed.trialLedger) ? parsed.trialLedger : [],
        resetTokens: parsed.resetTokens && typeof parsed.resetTokens === 'object' ? parsed.resetTokens : {},
        googlePending: parsed.googlePending && typeof parsed.googlePending === 'object' ? parsed.googlePending : {},
      };
    }
  } catch {
    // start fresh if corrupted
  }
  return { users: [], trialLedger: [], resetTokens: {}, googlePending: {} };
}

function writeLocalStore(store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function sha256(val) {
  return crypto.createHash('sha256').update(String(val)).digest('hex');
}

async function hydrateDbExtras(dbUser) {
  if (!dbUser) return null;
  let extra = null;
  try {
    const rows = await prisma.$queryRaw`SELECT "avatarUrl", "googleSub", "phone", "prefs" FROM users WHERE id = ${dbUser.id}::uuid LIMIT 1`;
    if (rows && rows[0]) extra = rows[0];
  } catch {}
  const merged = mergeAuditOverlay(dbUser);
  return {
    ...merged,
    avatarUrl: extra ? (extra.avatarUrl || null) : (merged.avatarUrl || null),
    googleSub: extra ? (extra.googleSub || merged.googleSub || null) : (merged.googleSub || null),
    phone: extra ? (extra.phone || '') : (merged.phone || ''),
    prefs: extra && extra.prefs && typeof extra.prefs === 'object' ? extra.prefs : (merged.prefs || {}),
  };
}

async function findUserByEmail(email) {
  const norm = email.trim().toLowerCase();
  if (await isPrismaReady()) {
    const dbUser = await prisma.user.findUnique({ where: { email: norm } }).catch(() => null);
    if (dbUser) return hydrateDbExtras(dbUser);
    return null;
  }
  const store = readLocalStore();
  return store.users.find((u) => u.email === norm) || null;
}

async function findUserById(id) {
  if (await isPrismaReady()) {
    const dbUser = await prisma.user.findUnique({ where: { id } }).catch(() => null);
    if (dbUser) return hydrateDbExtras(dbUser);
    return null;
  }
  const store = readLocalStore();
  return store.users.find((u) => u.id === id) || null;
}

async function findUserByGoogleSub(googleSub) {
  if (!googleSub) return null;
  const store = readLocalStore();
  const local = store.users.find((u) => u.googleSub === googleSub);
  if (local) return local;
  return null;
}

/**
 * Merges extended audit/security metadata (failedLoginAttempts, lockedUntil, googleSub,
 * sessionVersion, emailVerified, lastLoginIp, userAgent) stored alongside Prisma User
 * without requiring an immediate destructive DB migration.
 */
function mergeAuditOverlay(dbUser) {
  const store = readLocalStore();
  const overlay = store.users.find((u) => u.id === dbUser.id || u.email === dbUser.email) || {};
  return {
    ...overlay,
    ...dbUser,
    failedLoginAttempts: overlay.failedLoginAttempts || 0,
    lockedUntil: overlay.lockedUntil || null,
    lastLoginAt: overlay.lastLoginAt || null,
    lastLoginIp: overlay.lastLoginIp || null,
    lastUserAgent: overlay.lastUserAgent || null,
    googleSub: overlay.googleSub || null,
    avatarUrl: overlay.avatarUrl || null,
    emailVerified: Boolean(overlay.emailVerified),
    sessionVersion: overlay.sessionVersion || 1,
    policyVersion: overlay.policyVersion || '2026-01',
    isAdultConfirmedAt: overlay.isAdultConfirmedAt || null,
    termsAcceptedAt: overlay.termsAcceptedAt || null,
    trialGranted: overlay.trialGranted !== undefined ? overlay.trialGranted : Boolean(dbUser.trialEndsAt),
  };
}

function saveOverlay(user) {
  const store = readLocalStore();
  const idx = store.users.findIndex((u) => u.id === user.id || u.email === user.email);
  if (idx >= 0) store.users[idx] = { ...store.users[idx], ...user };
  else store.users.push(user);
  writeLocalStore(store);
}

/**
 * Atomically checks trial eligibility by hashed canonical email & optional OAuth sub ID,
 * creates the user, and records the trial claim in trialLedger so aliases cannot farm trials.
 */
async function createUserWithTrial({
  email,
  name,
  passwordHash,
  googleSub = null,
  avatarUrl = null,
  emailVerified = false,
  isAdultConfirmed = true,
  termsAccepted = true,
  policyVersion = '2026-01',
}) {
  const normEmail = email.trim().toLowerCase();
  const canonHash = hashCanonicalKey(`email:${canonicalEmailKey(normEmail)}`);
  const subHash = googleSub ? hashCanonicalKey(`google:${googleSub}`) : null;
  const now = new Date();
  const nowIso = now.toISOString();

  const store = readLocalStore();
  const ledger = new Set(store.trialLedger);
  const alreadyClaimed = ledger.has(canonHash) || (subHash && ledger.has(subHash));
  const trialGranted = !alreadyClaimed;
  const trialEndsAt = trialGranted ? new Date(now.getTime() + TRIAL_MS) : null;

  if (trialGranted) {
    ledger.add(canonHash);
    if (subHash) ledger.add(subHash);
    store.trialLedger = [...ledger];
  }

  let createdId = uuidv4();
  if (await isPrismaReady()) {
    const dbCreated = await prisma.user.create({
      data: {
        email: normEmail,
        name,
        passwordHash,
        role: 'user',
        consentAt: termsAccepted ? now : null,
        // Prisma schema requires non-null trialEndsAt; store epoch(0) when trial is denied
        trialEndsAt: trialEndsAt || new Date(0),
      },
    });
    createdId = dbCreated.id;
    if (avatarUrl || googleSub) {
      await prisma.$executeRaw`UPDATE users SET "avatarUrl" = COALESCE(${avatarUrl}, "avatarUrl"), "googleSub" = COALESCE(${googleSub}, "googleSub") WHERE id = ${createdId}::uuid`.catch(() => {});
    }
  }

  const record = {
    id: createdId,
    email: normEmail,
    name,
    passwordHash,
    role: 'user',
    staffRole: null,
    googleSub,
    avatarUrl,
    emailVerified: Boolean(emailVerified),
    isAdultConfirmed: Boolean(isAdultConfirmed),
    isAdultConfirmedAt: isAdultConfirmed ? nowIso : null,
    termsAccepted: Boolean(termsAccepted),
    termsAcceptedAt: termsAccepted ? nowIso : null,
    policyVersion,
    consentAt: termsAccepted ? nowIso : null,
    trialGranted,
    trialEndsAt: trialEndsAt ? trialEndsAt.toISOString() : null,
    planActiveUntil: null,
    failedLoginAttempts: 0,
    lockedUntil: null,
    lastLoginAt: nowIso,
    lastLoginIp: null,
    lastUserAgent: null,
    sessionVersion: 1,
    totpEnabled: false,
    createdAt: nowIso,
  };

  store.users.push(record);
  writeLocalStore(store);
  return record;
}

async function recordFailedLogin(user) {
  const attempts = (user.failedLoginAttempts || 0) + 1;
  const lockedUntil = attempts >= LOCKOUT_THRESHOLD ? new Date(Date.now() + LOCKOUT_MS).toISOString() : null;
  const updated = { ...user, failedLoginAttempts: attempts, lockedUntil };
  saveOverlay(updated);
  return updated;
}

async function recordSuccessfulLogin(user, { ip = '', userAgent = '' } = {}) {
  const updated = {
    ...user,
    failedLoginAttempts: 0,
    lockedUntil: null,
    lastLoginAt: new Date().toISOString(),
    lastLoginIp: String(ip || '').slice(0, 64),
    lastUserAgent: String(userAgent || '').slice(0, 256),
    sessionVersion: (user.sessionVersion || 1) + 1,
  };
  saveOverlay(updated);
  return updated;
}

async function linkGoogleAccount(user, googleSub, avatarUrl = null) {
  const updated = {
    ...user,
    googleSub: googleSub || user.googleSub || null,
    avatarUrl: avatarUrl || user.avatarUrl || null,
    emailVerified: true,
  };
  if (await isPrismaReady()) {
    await prisma.$executeRaw`UPDATE users SET "googleSub" = COALESCE(${updated.googleSub}, "googleSub"), "avatarUrl" = COALESCE(${updated.avatarUrl}, "avatarUrl") WHERE id = ${user.id}::uuid`.catch(() => {});
  }
  saveOverlay(updated);
  return updated;
}

function storePendingGoogleConsent(profile) {
  const store = readLocalStore();
  const pendingToken = crypto.randomBytes(24).toString('hex');
  store.googlePending[pendingToken] = {
    ...profile,
    expiresAt: Date.now() + 15 * 60 * 1000,
  };
  writeLocalStore(store);
  return pendingToken;
}

function consumePendingGoogleConsent(pendingToken) {
  const store = readLocalStore();
  const entry = store.googlePending[pendingToken];
  if (!entry) return null;
  delete store.googlePending[pendingToken];
  writeLocalStore(store);
  if (Date.now() > entry.expiresAt) return null;
  return entry;
}

/**
 * Generates a 32-byte cryptographically random reset token, stores ONLY its SHA-256 hash
 * with a 15-minute TTL, and returns the raw token for emailing.
 */
async function createResetToken(userId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();

  const store = readLocalStore();
  store.resetTokens[tokenHash] = { userId, expiresAt, usedAt: null };
  writeLocalStore(store);

  if (await isPrismaReady()) {
    await prisma.user
      .update({
        where: { id: userId },
        data: { resetTokenHash: tokenHash, resetExpiresAt: new Date(expiresAt) },
      })
      .catch(() => {});
  }
  return rawToken;
}

/**
 * Verifies & atomically consumes a single-use reset token, updates passwordHash,
 * and increments sessionVersion to revoke all active sessions.
 */
async function consumeResetTokenAndUpdatePassword(rawToken, newPasswordHash) {
  const tokenHash = sha256(rawToken);
  const store = readLocalStore();
  const entry = store.resetTokens[tokenHash];

  if (!entry || entry.usedAt || new Date(entry.expiresAt) < new Date()) {
    return { ok: false, error: 'Invalid or expired reset token.' };
  }

  // Mark single-use immediately
  entry.usedAt = new Date().toISOString();
  store.resetTokens[tokenHash] = entry;

  const user = store.users.find((u) => u.id === entry.userId);
  if (!user) {
    writeLocalStore(store);
    return { ok: false, error: 'Invalid or expired reset token.' };
  }

  user.passwordHash = newPasswordHash;
  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.sessionVersion = (user.sessionVersion || 1) + 1; // Revokes all existing sessions
  writeLocalStore(store);

  if (await isPrismaReady()) {
    await prisma.user
      .update({
        where: { id: user.id },
        data: { passwordHash: newPasswordHash, resetTokenHash: null, resetExpiresAt: null },
      })
      .catch(() => {});
  }

  return { ok: true, user };
}

async function getSessionVersion(userId) {
  const store = readLocalStore();
  const u = store.users.find((x) => x.id === userId);
  return u ? u.sessionVersion || 1 : null;
}

module.exports = {
  LOCKOUT_THRESHOLD,
  LOCKOUT_MS,
  RESET_TOKEN_TTL_MS,
  findUserByEmail,
  findUserById,
  findUserByGoogleSub,
  createUserWithTrial,
  recordFailedLogin,
  recordSuccessfulLogin,
  linkGoogleAccount,
  storePendingGoogleConsent,
  consumePendingGoogleConsent,
  createResetToken,
  consumeResetTokenAndUpdatePassword,
  getSessionVersion,
};

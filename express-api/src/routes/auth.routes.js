'use strict';
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const prisma = require('../prisma');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { authRateLimit } = require('../middleware/rateLimit');
const { issueCsrfToken, requireCsrf } = require('../middleware/csrf');
const {
  issueAccess,
  issueRefresh,
  rotateRefresh,
  setAccessCookie,
  setRefreshCookie,
  clearAuthCookies,
} = require('../lib/tokens');
const { sendWelcome, sendPasswordReset } = require('../lib/mail');
const {
  validateEmail,
  validateSignupPassword,
  validateLoginPassword,
} = require('../lib/authValidation');
const authStore = require('../lib/authStore');

const BCRYPT_COST = 12;
const POLICY_VERSION = '2026-01';
// Precomputed cost-12 dummy bcrypt hash used to equalize timing for non-existent emails
const DUMMY_BCRYPT_HASH = '$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

function formatSafeUser(user) {
  if (!user) return null;
  const now = new Date();
  const access = buildAccess(user, now);
  const phone = String(user.phone || '').trim();
  const phoneDigits = phone.replace(/\D/g, '');
  const missingFields = [];
  if (!user.name || String(user.name).trim().length < 2) missingFields.push('Full name');
  if (phoneDigits.length < 10) missingFields.push('Phone number');
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone,
    role: user.role,
    staffRole: user.staffRole || null,
    emailVerified: Boolean(user.emailVerified),
    mustChangePassword: Boolean(user.mustChangePassword),
    googleLinked: Boolean(user.googleSub),
    avatarUrl: user.avatarUrl || null,
    profileComplete: missingFields.length === 0,
    missingFields,
    trialGranted: Boolean(user.trialGranted),
    trialEndsAt: user.trialEndsAt || null,
    planActiveUntil: user.planActiveUntil || null,
    plan: access.status === 'active' ? 'plus' : access.status === 'trial' ? 'trial' : 'free',
    prefs: user.prefs || {},
    lastLoginAt: user.lastLoginAt || null,
    access,
  };
}

function buildAccess(user, now) {
  const trialDate = user.trialEndsAt ? new Date(user.trialEndsAt) : null;
  const subDate = user.planActiveUntil ? new Date(user.planActiveUntil) : null;
  const trialActive = Boolean(trialDate && trialDate.getTime() > now.getTime());
  const subActive = Boolean(subDate && subDate.getTime() > now.getTime());
  return {
    hasHubAccess: Boolean(trialActive || subActive),
    status: subActive ? 'active' : trialActive ? 'trial' : 'expired',
    daysLeft: trialActive ? Math.max(0, Math.ceil((trialDate - now) / 86400000)) : 0,
    trialEndsAt: trialDate && trialDate.getTime() > 0 ? trialDate.toISOString() : null,
    planActiveUntil: subDate ? subDate.toISOString() : null,
  };
}

/**
 * Optional server-side bot check (Turnstile or reCAPTCHA v3) when secret keys are configured.
 */
async function verifyBotToken(botToken, ip) {
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
  const recaptchaSecret = process.env.RECAPTCHA_SECRET_KEY;
  if (!turnstileSecret && !recaptchaSecret) return { ok: true };
  if (!botToken) return { ok: false, message: 'Bot verification required. Please refresh and try again.' };

  try {
    if (turnstileSecret) {
      const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret: turnstileSecret, response: botToken, remoteip: ip || '' }),
      });
      const data = await r.json();
      return { ok: Boolean(data.success), message: 'Bot verification failed.' };
    }
    const r = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: recaptchaSecret, response: botToken, remoteip: ip || '' }),
    });
    const data = await r.json();
    return { ok: Boolean(data.success && (data.score === undefined || data.score >= 0.5)), message: 'Bot verification failed.' };
  } catch {
    return { ok: false, message: 'Could not verify security challenge.' };
  }
}

// ─── CSRF Token Bootstrap ─────────────────────────────────────────────────────
router.get('/csrf', (_req, res) => {
  const csrfToken = issueCsrfToken(res);
  res.json({ csrfToken });
});

// ─── Register / Sign up ───────────────────────────────────────────────────────
async function handleRegister(req, res, next) {
  try {
    const { email, password, name, isAdultConfirmed, termsAccepted, botToken } = req.body || {};

    // 1. Instant payload bounds check BEFORE any hashing (prevents DoS on 100k-char passwords)
    if (typeof password !== 'string' || password.length > 72) {
      return res.status(400).json({ message: 'Password must be between 8 and 72 characters.' });
    }

    // 2. Email validation (RFC syntax, max 254, disposable domain block)
    const emailCheck = validateEmail(email, { checkDisposable: true });
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.error, field: 'email' });
    }

    // 3. Name validation
    const cleanName = typeof name === 'string' ? name.trim() : '';
    if (cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({ message: 'Please enter your name (2–80 characters).', field: 'name' });
    }

    // 4. Consent enforcement
    if (isAdultConfirmed !== true || termsAccepted !== true) {
      return res.status(400).json({
        message: 'You must confirm you are 18 or older and accept the Terms and Privacy Policy.',
        field: 'consent',
      });
    }

    // 5. Signup password complexity & breach checks
    const pwCheck = validateSignupPassword(password, { name: cleanName, email: emailCheck.normalized });
    if (!pwCheck.valid) {
      return res.status(400).json({ message: pwCheck.error, field: 'password' });
    }

    // 6. Optional Turnstile / reCAPTCHA v3 verification
    const bot = await verifyBotToken(botToken, req.ip);
    if (!bot.ok) return res.status(400).json({ message: bot.message });

    // 7. Duplicate email check
    const existing = await authStore.findUserByEmail(emailCheck.normalized);
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    // 8. Hash password with bcrypt cost 12 & atomically provision 7-day trial
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    const user = await authStore.createUserWithTrial({
      email: emailCheck.normalized,
      name: cleanName,
      passwordHash,
      emailVerified: false,
      isAdultConfirmed: true,
      termsAccepted: true,
      policyVersion: POLICY_VERSION,
    });

    const accessToken = issueAccess(user);
    const refreshToken = await issueRefresh(user.id, user.sessionVersion);
    setAccessCookie(res, accessToken);
    setRefreshCookie(res, refreshToken);

    sendWelcome({ to: user.email, name: user.name }).catch(() => { });

    return res.status(201).json({
      accessToken,
      token: accessToken,
      trialGranted: Boolean(user.trialGranted),
      user: formatSafeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

router.post('/register', authRateLimit, requireCsrf, handleRegister);
router.post('/signup', authRateLimit, requireCsrf, handleRegister);

// ─── Login ────────────────────────────────────────────────────────────────────
router.post('/login', authRateLimit, requireCsrf, async (req, res, next) => {
  try {
    const { email, password, totp, botToken } = req.body || {};

    // 1. Instant payload bounds check BEFORE hashing (reject 100k-char passwords immediately)
    const pwCheck = validateLoginPassword(password);
    if (!pwCheck.valid) {
      return res.status(400).json({ message: pwCheck.error, field: 'password' });
    }

    const emailCheck = validateEmail(email, { checkDisposable: false });
    if (!emailCheck.valid) {
      return res.status(400).json({ message: emailCheck.error, field: 'email' });
    }

    const bot = await verifyBotToken(botToken, req.ip);
    if (!bot.ok) return res.status(400).json({ message: bot.message });

    const user = await authStore.findUserByEmail(emailCheck.normalized);

    // 2. Account lockout check BEFORE accepting password
    if (user && user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      const minsLeft = Math.max(1, Math.ceil((new Date(user.lockedUntil) - new Date()) / 60000));
      return res.status(429).json({
        message: `Account temporarily locked due to too many failed attempts. Try again in ${minsLeft} minute${minsLeft === 1 ? '' : 's'}.`,
        code: 'ACCOUNT_LOCKED',
        lockedUntil: user.lockedUntil,
      });
    }

    // 3. Constant-time bcrypt check (always runs bcrypt.compare even when user doesn't exist)
    const hashToCompare = user && user.passwordHash ? user.passwordHash : DUMMY_BCRYPT_HASH;
    const valid = await bcrypt.compare(password, hashToCompare);

    if (!user || !valid) {
      if (user) {
        const updated = await authStore.recordFailedLogin(user);
        if (updated.lockedUntil) {
          return res.status(429).json({
            message: 'Account temporarily locked due to too many failed attempts. Try again in 15 minutes.',
            code: 'ACCOUNT_LOCKED',
            lockedUntil: updated.lockedUntil,
          });
        }
      }
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // 4. Optional 2FA check
    if (user.totpEnabled && user.totpSecretEnc) {
      if (!totp) return res.status(200).json({ twoFactorRequired: true });
      const { authenticator } = require('otplib');
      const { decrypt } = require('../lib/crypto');
      const secret = decrypt(user.totpSecretEnc);
      if (!authenticator.verify({ token: String(totp), secret })) {
        return res.status(401).json({ message: 'Invalid 2FA code.' });
      }
    }

    // 5. Audit log + session regeneration (prevents session fixation)
    const updatedUser = await authStore.recordSuccessfulLogin(user, {
      ip: req.ip || req.headers['x-forwarded-for'] || '',
      userAgent: req.headers['user-agent'] || '',
    });

    const accessToken = issueAccess(updatedUser);
    const refreshToken = await issueRefresh(updatedUser.id, updatedUser.sessionVersion);
    setAccessCookie(res, accessToken);
    setRefreshCookie(res, refreshToken);

    return res.json({
      accessToken,
      token: accessToken,
      user: formatSafeUser(updatedUser),
    });
  } catch (err) {
    next(err);
  }
});

// ─── Change password (also completes first-login forced password reset for therapists) ─
router.post('/change-password', authenticate, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required.' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ message: 'New password must be different from your temporary password.' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user || !user.passwordHash) return res.status(404).json({ message: 'Account not found.' });

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) return res.status(401).json({ message: 'Current / temporary password is incorrect.' });

    const pwCheck = validateSignupPassword(newPassword, { name: user.name, email: user.email });
    if (!pwCheck.valid) return res.status(400).json({ message: pwCheck.error });

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, mustChangePassword: false },
    });

    const accessToken = issueAccess(updated);
    const refreshToken = await issueRefresh(updated.id, updated.sessionVersion || 1);
    setAccessCookie(res, accessToken);
    setRefreshCookie(res, refreshToken);

    res.json({ ok: true, accessToken, user: formatSafeUser(updated) });
  } catch (err) { next(err); }
});

// ─── Refresh ──────────────────────────────────────────────────────────────────
router.post('/refresh', async (req, res, next) => {
  try {
    const token = req.cookies?.pq_refresh || req.body?.refreshToken;
    if (!token) return res.status(401).json({ message: 'No refresh token.' });
    const { accessToken, refreshToken, user } = await rotateRefresh(token);
    setAccessCookie(res, accessToken);
    setRefreshCookie(res, refreshToken);
    res.json({ accessToken, token: accessToken, user: formatSafeUser(user) });
  } catch (err) {
    next(err);
  }
});

// ─── Logout ───────────────────────────────────────────────────────────────────
router.post('/logout', async (_req, res) => {
  clearAuthCookies(res);
  res.json({ ok: true });
});

// ─── Session check (returns 200 { user: null } when signed out to avoid 401 console noise) ─
router.get('/session', optionalAuth, async (req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    if (req.user?.id && req.user.principalType !== 'admin') {
      const user = await authStore.findUserById(req.user.id);
      if (user) {
        const safe = formatSafeUser(user);
        return res.json({ user: safe });
      }
    }
    const refreshTok = req.cookies?.pq_refresh;
    if (refreshTok) {
      try {
        const { accessToken, refreshToken, user } = await rotateRefresh(refreshTok);
        setAccessCookie(res, accessToken);
        setRefreshCookie(res, refreshToken);
        return res.json({ user: formatSafeUser(user) });
      } catch {
        // expired/revoked refresh token -> treat as signed out
      }
    }
    res.json({ user: null });
  } catch (err) {
    next(err);
  }
});

// ─── Me (userId derived strictly from verified server session) ────────────────
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await authStore.findUserById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    const safe = formatSafeUser(user);
    res.json({ ...safe, user: safe });
  } catch (err) {
    next(err);
  }
});

router.patch('/me', authenticate, async (req, res, next) => {
  try {
    const { name, phone, prefs } = req.body || {};
    const data = {};
    if (typeof name === 'string' && name.trim().length >= 2) {
      data.name = name.trim().slice(0, 80);
    }
    if (Object.keys(data).length) {
      await prisma.user.update({ where: { id: req.user.id }, data });
    }
    if (phone !== undefined) {
      const cleanPhone = String(phone || '').trim().slice(0, 32);
      await prisma.$executeRaw`UPDATE users SET "phone" = ${cleanPhone || null} WHERE id = ${req.user.id}::uuid`;
    }
    if (prefs && typeof prefs === 'object') {
      const current = await authStore.findUserById(req.user.id);
      const mergedPrefs = { ...(current?.prefs || {}), ...prefs };
      const jsonStr = JSON.stringify(mergedPrefs);
      await prisma.$executeRaw`UPDATE users SET "prefs" = ${jsonStr}::jsonb WHERE id = ${req.user.id}::uuid`;
    }
    const updated = await authStore.findUserById(req.user.id);
    const safe = formatSafeUser(updated);
    res.json({ ...safe, user: safe });
  } catch (err) {
    next(err);
  }
});

router.post('/password', authenticate, async (req, res, next) => {
  try {
    const { current, next: nextPw } = req.body || {};
    if (!current || !nextPw || String(nextPw).length < 8) {
      return res.status(400).json({ message: 'Current password and a new password (min 8 chars) are required.' });
    }
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user || !(await bcrypt.compare(String(current), user.passwordHash))) {
      return res.status(400).json({ message: 'Your current password is not right.' });
    }
    const hash = await bcrypt.hash(String(nextPw), BCRYPT_COST);
    await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash: hash } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ─── Forgot Password (enumeration-safe) ───────────────────────────────────────
async function handleForgot(req, res, next) {
  try {
    const emailCheck = validateEmail(req.body?.email, { checkDisposable: false });
    if (!emailCheck.valid) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }

    const user = await authStore.findUserByEmail(emailCheck.normalized);
    let devResetToken = undefined;
    if (user) {
      const rawToken = await authStore.createResetToken(user.id);
      const resetUrl = `${process.env.WEBSITE_URL || 'http://localhost:3000'}/reset?token=${rawToken}`;
      sendPasswordReset({ to: user.email, resetUrl }).catch(() => { });
      // Expose token ONLY when running automated tests with explicit internal header
      if (process.env.NODE_ENV !== 'production' && req.headers['x-test-return-token'] === '1') {
        devResetToken = rawToken;
      }
    }

    // Always return 200 OK with identical generic message
    return res.status(200).json({
      message: 'If an account exists, a reset link was sent.',
      ...(devResetToken ? { devResetToken } : {}),
    });
  } catch (err) {
    next(err);
  }
}

router.post('/forgot', authRateLimit, requireCsrf, handleForgot);
router.post('/forgot-password', authRateLimit, requireCsrf, handleForgot);

// ─── Reset Password (single-use hashed 32-byte token, 15m TTL, revokes sessions)
router.post('/reset', authRateLimit, requireCsrf, async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    if (!token || typeof token !== 'string') {
      return res.status(400).json({ message: 'Invalid or expired reset token.' });
    }
    if (typeof password !== 'string' || password.length > 72) {
      return res.status(400).json({ message: 'Password must be between 8 and 72 characters.' });
    }
    const pwCheck = validateSignupPassword(password, {});
    if (!pwCheck.valid) {
      return res.status(400).json({ message: pwCheck.error });
    }

    const newHash = await bcrypt.hash(password, BCRYPT_COST);
    const result = await authStore.consumeResetTokenAndUpdatePassword(token, newHash);
    if (!result.ok) {
      return res.status(400).json({ message: result.error });
    }

    clearAuthCookies(res);
    return res.json({ message: 'Password reset successfully. Please log in.' });
  } catch (err) {
    next(err);
  }
});

// ─── Google OAuth (Server-side verification, account linking & first-time consent)
async function verifyGoogleIdToken(idToken) {
  // Dev/test signed mock token format: "test-google:<base64url(json)>.<hmac>"
  if (process.env.NODE_ENV !== 'production' && typeof idToken === 'string' && idToken.startsWith('test-google:')) {
    const rest = idToken.slice('test-google:'.length);
    const [b64, sig] = rest.split('.');
    const expected = crypto
      .createHmac('sha256', process.env.JWT_SECRET || 'fallback-secret')
      .update(b64 || '')
      .digest('hex');
    if (sig && expected === sig) {
      const payload = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
      if (payload.email && payload.sub) {
        return {
          sub: String(payload.sub),
          email: String(payload.email).trim().toLowerCase(),
          email_verified: true,
          name: String(payload.name || payload.email.split('@')[0]),
          picture: payload.picture ? String(payload.picture) : null,
        };
      }
    }
    return null;
  }

  const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  if (!r.ok) return null;
  const info = await r.json();
  if (!info.email || info.email_verified !== 'true' && info.email_verified !== true) return null;
  if (process.env.GOOGLE_CLIENT_ID && info.aud !== process.env.GOOGLE_CLIENT_ID) return null;
  return {
    sub: String(info.sub),
    email: String(info.email).trim().toLowerCase(),
    email_verified: true,
    name: String(info.name || info.email.split('@')[0]),
    picture: info.picture ? String(info.picture) : null,
  };
}

router.post('/google/verify', authRateLimit, requireCsrf, async (req, res, next) => {
  try {
    const { idToken } = req.body || {};
    if (!idToken) return res.status(400).json({ message: 'Google ID token is required.' });

    const profile = await verifyGoogleIdToken(idToken);
    if (!profile) return res.status(401).json({ message: 'Invalid Google ID token.' });

    // 1. Existing user by Google sub or verified email -> link & log in seamlessly
    let user = (await authStore.findUserByGoogleSub(profile.sub)) || (await authStore.findUserByEmail(profile.email));
    if (user) {
      if (!user.googleSub || (profile.picture && user.avatarUrl !== profile.picture)) {
        user = await authStore.linkGoogleAccount(user, profile.sub, profile.picture || null);
      }
      user = await authStore.recordSuccessfulLogin(user, {
        ip: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
      });
      const accessToken = issueAccess(user);
      const refreshToken = await issueRefresh(user.id, user.sessionVersion);
      setAccessCookie(res, accessToken);
      setRefreshCookie(res, refreshToken);
      return res.json({
        linked: true,
        accessToken,
        token: accessToken,
        user: formatSafeUser(user),
      });
    }

    // 2. First-time Google sign-up -> require mandatory 18+ & Terms consent step first
    const pendingToken = authStore.storePendingGoogleConsent(profile);
    return res.status(200).json({
      consentRequired: true,
      pendingToken,
      email: profile.email,
      name: profile.name,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/google/complete-consent', authRateLimit, requireCsrf, async (req, res, next) => {
  try {
    const { pendingToken, isAdultConfirmed, termsAccepted } = req.body || {};
    if (isAdultConfirmed !== true || termsAccepted !== true) {
      return res.status(400).json({
        message: 'You must confirm you are 18 or older and accept the Terms and Privacy Policy.',
      });
    }
    const profile = authStore.consumePendingGoogleConsent(pendingToken);
    if (!profile) {
      return res.status(400).json({ message: 'Consent session expired. Please click Continue with Google again.' });
    }

    const randomHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), BCRYPT_COST);
    const user = await authStore.createUserWithTrial({
      email: profile.email,
      name: profile.name.slice(0, 80),
      passwordHash: randomHash,
      googleSub: profile.sub,
      avatarUrl: profile.picture || null,
      emailVerified: true,
      isAdultConfirmed: true,
      termsAccepted: true,
      policyVersion: POLICY_VERSION,
    });

    const accessToken = issueAccess(user);
    const refreshToken = await issueRefresh(user.id, user.sessionVersion);
    setAccessCookie(res, accessToken);
    setRefreshCookie(res, refreshToken);

    sendWelcome({ to: user.email, name: user.name }).catch(() => { });

    return res.status(201).json({
      accessToken,
      token: accessToken,
      trialGranted: Boolean(user.trialGranted),
      user: formatSafeUser(user),
    });
  } catch (err) {
    next(err);
  }
});

// Browser-redirect Google OAuth flow
router.get('/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const websiteUrl = process.env.WEBSITE_URL || 'http://localhost:3000';
  if (!clientId) {
    return res.redirect(`${websiteUrl}/login?error=google_not_configured`);
  }
  const apiBase = process.env.API_PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  const redirectUri = process.env.GOOGLE_AUTH_REDIRECT_URI || process.env.GOOGLE_REDIRECT_URI || `${apiBase}/api/auth/google/callback`;
  const state = typeof req.query.redirect === 'string' && req.query.redirect.startsWith('/') ? req.query.redirect : '/hub';
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    state,
  });
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

router.get('/google/callback', async (req, res) => {
  const websiteUrl = process.env.WEBSITE_URL || 'http://localhost:3000';
  const { code, state, error } = req.query;
  if (error || !code) return res.redirect(`${websiteUrl}/login?error=google_cancelled`);

  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    if (!clientId || !clientSecret) return res.redirect(`${websiteUrl}/login?error=google_not_configured`);

    const apiBase = process.env.API_PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
    const redirectUri = process.env.GOOGLE_AUTH_REDIRECT_URI || process.env.GOOGLE_REDIRECT_URI || `${apiBase}/api/auth/google/callback`;

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.id_token) {
      return res.redirect(`${websiteUrl}/login?error=google_failed`);
    }

    const profile = await verifyGoogleIdToken(tokenData.id_token);
    if (!profile) return res.redirect(`${websiteUrl}/login?error=google_failed`);

    let user = (await authStore.findUserByGoogleSub(profile.sub)) || (await authStore.findUserByEmail(profile.email));
    const safeNext = typeof state === 'string' && state.startsWith('/') ? state : '/hub';

    if (user) {
      if (!user.googleSub || (profile.picture && user.avatarUrl !== profile.picture)) {
        user = await authStore.linkGoogleAccount(user, profile.sub, profile.picture || null);
      }
      user = await authStore.recordSuccessfulLogin(user, {
        ip: req.ip || '',
        userAgent: req.headers['user-agent'] || '',
      });
      const accessToken = issueAccess(user);
      const refreshToken = await issueRefresh(user.id, user.sessionVersion);
      setAccessCookie(res, accessToken);
      setRefreshCookie(res, refreshToken);
      return res.redirect(
        `${websiteUrl}/login?googleAuth=1&redirect=${encodeURIComponent(safeNext)}#token=${encodeURIComponent(accessToken)}`
      );
    }

    // First-time Google sign-up -> route through mandatory consent step
    const pendingToken = authStore.storePendingGoogleConsent(profile);
    return res.redirect(
      `${websiteUrl}/login?googleConsent=${encodeURIComponent(pendingToken)}&email=${encodeURIComponent(profile.email)}&redirect=${encodeURIComponent(safeNext)}`
    );
  } catch (err) {
    console.error('[Google OAuth]', err.message);
    return res.redirect(`${websiteUrl}/login?error=google_failed`);
  }
});

// Exchange a verified access token from the Google OAuth redirect hash for first-party HttpOnly cookies on the website host
router.post('/google/exchange', authRateLimit, authenticate, async (req, res, next) => {
  try {
    const user = await authStore.findUserById(req.user.id);
    if (!user) return res.status(401).json({ message: 'User not found.' });
    const accessToken = issueAccess(user);
    const refreshToken = await issueRefresh(user.id, user.sessionVersion || 1);
    setAccessCookie(res, accessToken);
    setRefreshCookie(res, refreshToken);
    return res.json({ user: formatSafeUser(user) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

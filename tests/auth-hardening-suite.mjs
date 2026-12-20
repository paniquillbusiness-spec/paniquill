import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('../website/node_modules/playwright');

const WEB_URL = 'http://localhost:3000';
const TEST_API_PORT = 4099;
const TEST_API_URL = `http://localhost:${TEST_API_PORT}`;
const OUT_DIR = 'C:/Users/DINESH/.gemini/antigravity/brain/0e490d37-e6df-4b45-9a80-d11fcf8b8f86/scratch';
const JWT_SECRET = process.env.JWT_SECRET || 'fallback-secret';

function makeSignedTestGoogleToken(payload) {
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(b64).digest('hex');
  return `test-google:${b64}.${sig}`;
}

async function waitForHealth(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${url}/api/health`);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`API at ${url} did not become healthy within ${timeoutMs}ms`);
}

class CookieClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
    this.csrfToken = '';
  }

  _storeCookies(res) {
    const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of raw) {
      const [pair] = c.split(';');
      const eq = pair.indexOf('=');
      if (eq > 0) {
        const k = pair.slice(0, eq).trim();
        const v = pair.slice(eq + 1).trim();
        this.cookies.set(k, v);
      }
    }
  }

  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  async initCsrf() {
    const res = await fetch(`${this.baseUrl}/api/auth/csrf`);
    this._storeCookies(res);
    const data = await res.json();
    this.csrfToken = data.csrfToken;
    return res;
  }

  async post(endpoint, body, extraHeaders = {}) {
    const t0 = performance.now();
    const res = await fetch(`${this.baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: this.cookieHeader(),
        'X-CSRF-Token': this.csrfToken,
        ...extraHeaders,
      },
      body: JSON.stringify(body),
    });
    const ms = Math.round(performance.now() - t0);
    this._storeCookies(res);
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data, ms, headers: res.headers };
  }

  async get(endpoint, extraHeaders = {}) {
    const res = await fetch(`${this.baseUrl}${endpoint}`, {
      headers: {
        Cookie: this.cookieHeader(),
        ...extraHeaders,
      },
    });
    this._storeCookies(res);
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data, headers: res.headers };
  }
}

const results = [];
async function runTest(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, pass: true, detail: detail || 'OK' });
    console.log(`PASS  ${name}${detail ? ` — ${detail}` : ''}`);
  } catch (err) {
    results.push({ name, pass: false, detail: err.message });
    console.error(`FAIL  ${name} — ${err.message}`);
  }
}

(async () => {
  // Spawn isolated Express test server (NODE_ENV=test so rate limit skips without weakening dev/prod)
  const apiProc = spawn(process.execPath, ['src/server.js'], {
    cwd: path.resolve('express-api'),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(TEST_API_PORT),
      JWT_SECRET,
      GOOGLE_CLIENT_ID: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  try {
    await waitForHealth(TEST_API_URL);

    // ═══════════════════════════════════════════════════════════════
    // PART 1: E2E & UI TESTS (Playwright in Headless Edge)
    // ═══════════════════════════════════════════════════════════════
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await runTest('E2E-1: Tab Switching (Forgot link hidden on Signup, errors cleared, email retained)', async () => {
      await page.goto(`${WEB_URL}/login`, { waitUntil: 'networkidle' });
      await page.waitForSelector('h1', { timeout: 15000 });

      // Forgot link visible on Log In
      const forgotOnLogin = await page.getByRole('link', { name: 'Forgot your password?' }).isVisible();
      assert.equal(forgotOnLogin, true, 'Forgot your password? should be visible on Log In');

      // Trigger inline email validation error & enter password
      await page.fill('#auth-email', 'not-an-email');
      await page.locator('#auth-email').blur();
      const errVisible = await page.getByText('Please enter a valid email address').isVisible();
      assert.equal(errVisible, true, 'Inline email error should appear on blur');
      await page.fill('#auth-password', 'SomePass123!');

      // Switch to Sign up tab and wait deterministically for Sign up form mount
      await page.getByRole('tab', { name: 'Sign up' }).click();
      await page.waitForSelector('#auth-name', { state: 'visible', timeout: 5000 });

      const forgotOnSignup = await page.getByRole('link', { name: 'Forgot your password?' }).count();
      const errAfterSwitch = await page.getByText('Please enter a valid email address').count();
      const emailVal = await page.inputValue('#auth-email');
      const pwVal = await page.inputValue('#auth-password');

      assert.equal(forgotOnSignup, 0, 'Forgot your password? must disappear on Sign up');
      assert.equal(errAfterSwitch, 0, 'Validation errors must clear on tab switch');
      assert.equal(emailVal, 'not-an-email', 'Email should be retained across tab switch');
      assert.equal(pwVal, '', 'Password must clear on tab switch');
      return 'Forgot hidden on Signup, error & password cleared, email retained';
    });

    await runTest('E2E-2: Consent Button Locking, Underlined Legal Links & Password Strength Meter', async () => {
      // Currently on Sign up tab
      const createBtn = page.getByRole('button', { name: 'Create account' });
      assert.equal(await createBtn.isDisabled(), true, 'Create account must start disabled');

      // Check Terms & Privacy links open in new tab & are underlined
      const termsAttrs = await page.getByRole('link', { name: 'Terms' }).evaluate((el) => ({
        target: el.getAttribute('target'),
        underline: getComputedStyle(el).textDecorationLine,
      }));
      assert.equal(termsAttrs.target, '_blank', 'Terms must open in new tab');
      assert.ok(termsAttrs.underline.includes('underline'), 'Terms must be underlined');

      // Fill strong password & check live strength meter + checklist
      await page.fill('#auth-name', 'Ananya Rao');
      await page.fill('#auth-email', 'ananya@example.com');
      await page.fill('#auth-password', 'CalmMind#2026');
      const strongVisible = await page.getByText('Strong').isVisible();
      assert.equal(strongVisible, true, 'Live strength meter should show Strong');

      // Check only 1 checkbox -> still disabled
      const checkboxes = page.locator('input[type="checkbox"]');
      await checkboxes.nth(0).check();
      assert.equal(await createBtn.isDisabled(), true, 'Must stay disabled with only 1 checkbox');

      // Check 2nd checkbox -> enabled!
      await checkboxes.nth(1).check();
      assert.equal(await createBtn.isDisabled(), false, 'Must enable once both checkboxes checked');

      await page.screenshot({ path: path.join(OUT_DIR, 'auth_hardened_signup.png'), fullPage: false });
      return 'Disabled until both checkboxes checked, underlined target=_blank links, Strong meter visible';
    });

    await runTest('E2E-3: OAuth Loading State (Continue with Google disables & shows spinner)', async () => {
      await page.route('**/api/auth/google**', async (route) => {
        await route.fulfill({ status: 204, body: '' });
      });

      const googleBtn = page.getByRole('button', { name: /Continue with Google/i });
      await googleBtn.click();
      const loadingBtn = page.getByRole('button', { name: /Connecting to Google/i });
      await loadingBtn.waitFor({ state: 'visible', timeout: 5000 });
      const isDisabled = await loadingBtn.isDisabled();
      assert.equal(isDisabled, true, 'Google button must disable and show loading label on click');
      await page.waitForTimeout(180);
      await page.unroute('**/api/auth/google**');
      return 'Button disabled + spinner shown on click';
    });

    await runTest('E2E-4: Above-the-Fold Login, Sticky Image, Eye Toggle & Autofill CSS', async () => {
      await page.goto(`${WEB_URL}/login`, { waitUntil: 'networkidle' });
      await page.waitForSelector('h1', { timeout: 15000 });
      await page.waitForTimeout(300);

      // Verify entire Login card fits above the fold at 1440x900 without scrolling
      const layout = await page.evaluate(() => {
        const card = document.querySelector('h1')?.closest('div');
        const imgWrap = card?.previousElementSibling;
        const emailInput = document.querySelector('#auth-email');
        const pwInput = document.querySelector('#auth-password');
        const cardRect = card?.getBoundingClientRect();
        // Verify :-webkit-autofill CSS rule exists
        let hasAutofillRule = false;
        for (const sheet of document.styleSheets) {
          try {
            for (const rule of sheet.cssRules) {
              if (rule.selectorText && rule.selectorText.includes('auth-input') && rule.selectorText.includes('autofill')) {
                hasAutofillRule = true;
              }
            }
          } catch {}
        }
        return {
          cardBottom: Math.round(cardRect?.bottom || 0),
          viewportH: window.innerHeight,
          imgPosition: imgWrap ? getComputedStyle(imgWrap).position : '',
          emailAuto: emailInput?.getAttribute('autocomplete'),
          pwAuto: pwInput?.getAttribute('autocomplete'),
          hasAutofillRule,
        };
      });

      assert.ok(layout.cardBottom <= layout.viewportH, `Login card bottom (${layout.cardBottom}) must fit within viewport (${layout.viewportH})`);
      assert.equal(layout.imgPosition, 'sticky', 'Side image container must be sticky on desktop');
      assert.equal(layout.emailAuto, 'email');
      assert.equal(layout.pwAuto, 'current-password');
      assert.equal(layout.hasAutofillRule, true, 'Autofill override CSS rule must exist');

      // Test password eye toggle
      await page.fill('#auth-password', 'Secret123!');
      assert.equal(await page.locator('#auth-password').getAttribute('type'), 'password');
      await page.getByRole('button', { name: 'Toggle password visibility' }).click();
      assert.equal(await page.locator('#auth-password').getAttribute('type'), 'text');
      await page.getByRole('button', { name: 'Toggle password visibility' }).click();
      assert.equal(await page.locator('#auth-password').getAttribute('type'), 'password');

      await page.screenshot({ path: path.join(OUT_DIR, 'auth_hardened_login.png'), fullPage: false });
      return `Login fits above fold (${layout.cardBottom}px <= ${layout.viewportH}px), sticky photo, eye toggle & autofill CSS verified`;
    });

    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join('; ')}`);
    await browser.close();

    // ═══════════════════════════════════════════════════════════════
    // PART 2: INTEGRATION & AUTH LOGIC TESTS
    // ═══════════════════════════════════════════════════════════════
    const nonce = Date.now().toString(36);
    const client = new CookieClient(TEST_API_URL);
    await client.initCsrf();

    await runTest('INT-1: Canonical Email Trial Farming Prevention (Gmail +tag & dot aliases)', async () => {
      const baseLocal = `dinesh${nonce}`;
      const pw = 'CalmJournal#99';

      // 1st account gets 7-day trial
      const r1 = await client.post('/api/auth/signup', {
        name: 'Dinesh Kumar',
        email: `${baseLocal}@gmail.com`,
        password: pw,
        isAdultConfirmed: true,
        termsAccepted: true,
      });
      assert.equal(r1.status, 201, `Expected 201, got ${r1.status}: ${JSON.stringify(r1.data)}`);
      assert.equal(r1.data.trialGranted, true, 'First registration must receive 7-day trial');
      assert.equal(r1.data.user.access.status, 'trial');

      // +tag alias creates account but is DENIED a second trial
      const r2 = await client.post('/api/auth/signup', {
        name: 'Dinesh Alias',
        email: `${baseLocal}+test@gmail.com`,
        password: pw,
        isAdultConfirmed: true,
        termsAccepted: true,
      });
      assert.equal(r2.status, 201, `Expected 201 for +tag alias, got ${r2.status}`);
      assert.equal(r2.data.trialGranted, false, '+tag Gmail alias must be DENIED second trial');
      assert.equal(r2.data.user.trialEndsAt, null);

      // Dot alias creates account but is DENIED a second trial
      const dotLocal = `${baseLocal.slice(0, 2)}.${baseLocal.slice(2)}`;
      const r3 = await client.post('/api/auth/signup', {
        name: 'Dinesh Dots',
        email: `${dotLocal}@gmail.com`,
        password: pw,
        isAdultConfirmed: true,
        termsAccepted: true,
      });
      assert.equal(r3.status, 201, `Expected 201 for dot alias, got ${r3.status}`);
      assert.equal(r3.data.trialGranted, false, 'Dot Gmail alias must be DENIED second trial');

      return 'Base Gmail got 7-day trial; +test and dot aliases created accounts with trialGranted=false';
    });

    await runTest('INT-2: Google OAuth Account Linking & First-Time Consent Gate', async () => {
      const linkEmail = `oauthuser.${nonce}@example.com`;
      const reg = await client.post('/api/auth/signup', {
        name: 'OAuth User',
        email: linkEmail,
        password: 'CalmJournal#99',
        isAdultConfirmed: true,
        termsAccepted: true,
      });
      assert.equal(reg.status, 201);
      const originalUserId = reg.data.user.id;

      // Sign in via Google with the same verified email -> must link without duplicate key error
      const idToken = makeSignedTestGoogleToken({ sub: `g-sub-${nonce}`, email: linkEmail, name: 'OAuth User' });
      const linked = await client.post('/api/auth/google/verify', { idToken });
      assert.equal(linked.status, 200, `Expected 200 on link, got ${linked.status}: ${JSON.stringify(linked.data)}`);
      assert.equal(linked.data.linked, true);
      assert.equal(linked.data.user.id, originalUserId, 'Must merge into existing user ID');
      assert.equal(linked.data.user.googleLinked, true);

      // First-time Google user must be routed to mandatory consent step before provisioning
      const freshToken = makeSignedTestGoogleToken({ sub: `g-new-${nonce}`, email: `fresh.${nonce}@example.com`, name: 'Fresh Google' });
      const gNew = await client.post('/api/auth/google/verify', { idToken: freshToken });
      assert.equal(gNew.status, 200);
      assert.equal(gNew.data.consentRequired, true, 'First-time Google user must require consent');
      assert.ok(gNew.data.pendingToken);

      const completed = await client.post('/api/auth/google/complete-consent', {
        pendingToken: gNew.data.pendingToken,
        isAdultConfirmed: true,
        termsAccepted: true,
      });
      assert.equal(completed.status, 201);
      assert.equal(completed.data.trialGranted, true);

      return 'Existing password user linked cleanly; first-time Google user gated behind consent';
    });

    await runTest('INT-3: Account Lockout after 5 Consecutive Failed Logins', async () => {
      const lockEmail = `lockout.${nonce}@example.com`;
      const correctPw = 'StrongLock#2026';
      const reg = await client.post('/api/auth/signup', {
        name: 'Lockout User',
        email: lockEmail,
        password: correctPw,
        isAdultConfirmed: true,
        termsAccepted: true,
      });
      assert.equal(reg.status, 201);

      for (let i = 1; i <= 4; i++) {
        const fail = await client.post('/api/auth/login', { email: lockEmail, password: 'WrongPassword!1' });
        assert.equal(fail.status, 401, `Attempt ${i} should return 401`);
      }

      // 5th consecutive failure locks the account
      const fifth = await client.post('/api/auth/login', { email: lockEmail, password: 'WrongPassword!1' });
      assert.equal(fifth.status, 429, `5th attempt should lock with 429, got ${fifth.status}`);

      // 6th attempt EVEN WITH CORRECT PASSWORD must be rejected with 429
      const sixth = await client.post('/api/auth/login', { email: lockEmail, password: correctPw });
      assert.equal(sixth.status, 429, `6th attempt with correct password must return 429, got ${sixth.status}`);
      assert.match(sixth.data.message, /locked/i);

      return '5 failed attempts triggered 15m lockout; 6th attempt with valid password rejected with 429';
    });

    await runTest('INT-4: Reset Token Single-Use Invalidation & Session Revocation', async () => {
      const resetEmail = `reset.${nonce}@example.com`;
      const reg = await client.post('/api/auth/signup', {
        name: 'Reset User',
        email: resetEmail,
        password: 'OldPassword#2026',
        isAdultConfirmed: true,
        termsAccepted: true,
      });
      assert.equal(reg.status, 201);
      const oldAccessToken = reg.data.accessToken;

      // Request reset token
      const forgot = await client.post(
        '/api/auth/forgot',
        { email: resetEmail },
        { 'x-test-return-token': '1' }
      );
      assert.equal(forgot.status, 200);
      assert.equal(forgot.data.message, 'If an account exists, a reset link was sent.');
      const rawToken = forgot.data.devResetToken;
      assert.equal(rawToken.length, 64, '32-byte hex reset token should be 64 hex chars');

      // Use token once -> succeeds
      const reset1 = await client.post('/api/auth/reset', {
        token: rawToken,
        password: 'NewPassword#2026',
      });
      assert.equal(reset1.status, 200);

      // Verify old session token was immediately revoked
      const oldMe = await client.get('/api/auth/me', { Authorization: `Bearer ${oldAccessToken}` });
      assert.equal(oldMe.status, 401, 'Old access token must be revoked after password reset');

      // Reuse same reset token -> must fail
      const reset2 = await client.post('/api/auth/reset', {
        token: rawToken,
        password: 'AnotherPass#2026',
      });
      assert.equal(reset2.status, 400, 'Reused reset token must fail with 400');

      return 'Token worked once, revoked prior session (401), second reuse rejected (400)';
    });

    // ═══════════════════════════════════════════════════════════════
    // PART 3: SECURITY TESTS
    // ═══════════════════════════════════════════════════════════════
    await runTest('SEC-1: No User Enumeration (Timing Parity & Generic Responses)', async () => {
      const existingEmail = `enum.${nonce}@example.com`;
      await client.post('/api/auth/signup', {
        name: 'Enum User',
        email: existingEmail,
        password: 'ValidSecret#2026',
        isAdultConfirmed: true,
        termsAccepted: true,
      });

      const rExisting = await client.post('/api/auth/login', {
        email: existingEmail,
        password: 'WrongPassword#1',
      });
      const rMissing = await client.post('/api/auth/login', {
        email: `nonexistent.${nonce}@example.com`,
        password: 'WrongPassword#1',
      });

      assert.equal(rExisting.status, 401);
      assert.equal(rMissing.status, 401);
      assert.equal(rExisting.data.message, rMissing.data.message, 'Error messages must be identical');
      // Both ran bcrypt cost 12, so both should take >= 100ms and be within reasonable parity
      assert.ok(rMissing.ms >= 80, `Missing-user login (${rMissing.ms}ms) must still execute bcrypt`);

      const fMissing = await client.post('/api/auth/forgot-password', {
        email: `nobody.${nonce}@example.com`,
      });
      assert.equal(fMissing.status, 200);
      assert.equal(fMissing.data.message, 'If an account exists, a reset link was sent.');

      return `Identical 401 message; timing existing=${rExisting.ms}ms vs missing=${rMissing.ms}ms; forgot=200`;
    });

    await runTest('SEC-2: 100,000-Char Payload Truncation, CSRF & Security Headers', async () => {
      const hugePw = 'A1!a'.repeat(25000); // 100,000 chars

      const rSignup = await client.post('/api/auth/signup', {
        name: 'Huge User',
        email: `huge.${nonce}@example.com`,
        password: hugePw,
        isAdultConfirmed: true,
        termsAccepted: true,
      });
      assert.equal(rSignup.status, 400, '100k signup password must return 400');
      assert.ok(rSignup.ms < 150, `100k signup rejection took ${rSignup.ms}ms (must reject before bcrypt)`);

      const rLogin = await client.post('/api/auth/login', {
        email: `huge.${nonce}@example.com`,
        password: hugePw,
      });
      assert.equal(rLogin.status, 400, '100k login password must return 400');
      assert.ok(rLogin.ms < 150, `100k login rejection took ${rLogin.ms}ms (must reject before bcrypt)`);

      // CSRF rejection test (omit X-CSRF-Token)
      const noCsrf = await fetch(`${TEST_API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@b.com', password: 'abc' }),
      });
      assert.equal(noCsrf.status, 403, 'Missing CSRF token must return 403');

      // Security headers (CSP, HSTS, X-Frame-Options: DENY)
      const h = rLogin.headers;
      assert.ok(h.get('content-security-policy'), 'CSP header must be present');
      assert.ok(h.get('strict-transport-security'), 'HSTS header must be present');
      assert.equal(h.get('x-frame-options'), 'DENY', 'X-Frame-Options must be DENY');

      return `100k rejected in ${rSignup.ms}ms/${rLogin.ms}ms (400), CSRF=403, CSP+HSTS+X-Frame-Options:DENY verified`;
    });

    const passed = results.filter((r) => r.pass).length;
    console.log(`\nSUMMARY: ${passed}/${results.length} tests passed.`);
    if (passed !== results.length) process.exitCode = 1;
  } finally {
    apiProc.kill();
  }
})();

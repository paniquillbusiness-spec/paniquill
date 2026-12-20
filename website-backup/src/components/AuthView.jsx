'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../lib/auth';
import { SITE } from '../lib/site';
import {
  normalizeEmail,
  validateEmail,
  validateSignupPassword,
  validateLoginPassword,
} from '../lib/authValidation';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[17px] h-[17px] shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.17 7.17 0 0 1-10.69-3.76H1.37v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.37 14.33a7.2 7.2 0 0 1 0-4.66V6.57H1.37a12 12 0 0 0 0 10.86l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.37 6.57l4 3.1A7.16 7.16 0 0 1 12 4.75z"
      />
    </svg>
  );
}

function Spinner({ light = true }) {
  return (
    <svg
      className={`w-4 h-4 animate-spin shrink-0 ${light ? 'text-white' : 'text-[#003366]'}`}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
      <path
        className="opacity-90"
        fill="currentColor"
        d="M4 12a8 8 0 0 1 8-8v3a5 5 0 0 0-5 5H4z"
      />
    </svg>
  );
}

function EyeIcon({ open }) {
  return open ? (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

const GOOGLE_ERRORS = {
  google_not_configured: 'Google sign-in is not configured yet. Please use email and password.',
  google_cancelled: 'Google sign-in was cancelled. You can try again anytime.',
  google_failed: 'Could not complete Google sign-in. Please try again.',
};

const STRENGTH_COLORS = ['#E5E7EB', '#DC2626', '#D97706', '#2563EB', '#15803D'];

async function getInvisibleBotToken(action = 'auth') {
  if (typeof window === 'undefined') return undefined;
  // Cloudflare Turnstile invisible widget if loaded
  if (window.turnstile && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
    try {
      return await new Promise((resolve) => {
        const container = document.createElement('div');
        container.style.display = 'none';
        document.body.appendChild(container);
        window.turnstile.render(container, {
          sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
          callback: (token) => {
            container.remove();
            resolve(token);
          },
          'error-callback': () => {
            container.remove();
            resolve(undefined);
          },
        });
      });
    } catch {
      return undefined;
    }
  }
  // Google reCAPTCHA v3 if loaded
  if (window.grecaptcha && process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY) {
    try {
      return await window.grecaptcha.execute(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY, { action });
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function safeRedirectPath(raw) {
  if (typeof raw !== 'string') return '/hub';
  const trimmed = raw.trim();
  // Reject protocol-relative (//evil.com), backslash (/\evil.com), or external URLs
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return '/hub';
  }
  return trimmed;
}

export default function AuthView({ defaultTab = 'login' }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const initialMode = searchParams?.get('mode') === 'signup' ? 'signup' : defaultTab;
  const redirectTo = safeRedirectPath(searchParams?.get('redirect') || '/hub');
  const googleConsentToken = searchParams?.get('googleConsent') || '';
  const googleConsentEmail = searchParams?.get('email') || '';

  const [tab, setTab] = useState(initialMode);
  const [csrfToken, setCsrfToken] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [totp, setTotp] = useState('');
  const [twoFactorNeeded, setTwoFactorNeeded] = useState(false);
  const [isAdult, setIsAdult] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Bootstrap CSRF double-submit cookie & header token
  const ensureCsrf = useCallback(async () => {
    if (csrfToken) return csrfToken;
    try {
      const r = await fetch(`${SITE.apiBase}/auth/csrf`, { credentials: 'include' });
      const data = await r.json();
      if (data.csrfToken) {
        setCsrfToken(data.csrfToken);
        return data.csrfToken;
      }
    } catch {
      // handled on submit
    }
    return '';
  }, [csrfToken]);

  useEffect(() => {
    ensureCsrf();
  }, [ensureCsrf]);

  // Handle Google OAuth return (?googleAuth=1#token=...) or ?error=...
  useEffect(() => {
    const errCode = searchParams?.get('error');
    if (errCode && GOOGLE_ERRORS[errCode]) {
      setError(GOOGLE_ERRORS[errCode]);
    }

    if (typeof window === 'undefined') return;
    const hash = window.location.hash || '';
    const match = hash.match(/token=([^&]+)/);
    if (match && match[1]) {
      const accessToken = decodeURIComponent(match[1]);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      setBusy(true);
      fetch(`${SITE.apiBase}/auth/me`, {
        credentials: 'include',
        headers: { Authorization: `Bearer ${accessToken}` },
      })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Google login session failed'))))
        .then((userData) => {
          login(userData, accessToken);
          router.push(redirectTo.startsWith('/') ? redirectTo : '/hub');
        })
        .catch(() => {
          setError('Could not complete Google sign-in. Please try again.');
          setBusy(false);
        });
    }
  }, [searchParams, login, router, redirectTo]);

  // Switching tabs clears password & all validation errors while retaining email
  const switchTab = (next) => {
    setTab(next);
    setPassword('');
    setShowPassword(false);
    setError('');
    setEmailError('');
    setPasswordError('');
    setTwoFactorNeeded(false);
  };

  const handleEmailBlur = () => {
    if (!email) {
      setEmailError('');
      return;
    }
    const normalized = normalizeEmail(email);
    setEmail(normalized);
    const check = validateEmail(normalized, { checkDisposable: tab === 'signup' });
    setEmailError(check.valid ? '' : check.error);
  };

  const handleGoogleLogin = () => {
    setGoogleBusy(true);
    setError('');
    const safeRedirect = redirectTo.startsWith('/') ? redirectTo : '/hub';
    const target = `${SITE.apiBase}/auth/google?redirect=${encodeURIComponent(safeRedirect)}`;
    setTimeout(() => {
      window.location.href = target;
    }, 60);
  };

  const handleCompleteGoogleConsent = async (e) => {
    e.preventDefault();
    if (!isAdult || !acceptedTerms) {
      setError('Please confirm both age and policy consent to create your account.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const token = await ensureCsrf();
      const res = await fetch(`${SITE.apiBase}/auth/google/complete-consent`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token },
        body: JSON.stringify({
          pendingToken: googleConsentToken,
          isAdultConfirmed: isAdult,
          termsAccepted: acceptedTerms,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not finish Google sign-up.');
      login(data.user, data.accessToken || data.token);
      router.push(redirectTo.startsWith('/') ? redirectTo : '/hub');
    } catch (err) {
      setError(err.message || 'Could not complete sign-up.');
      setBusy(false);
    }
  };

  const pwStrength = tab === 'signup' ? validateSignupPassword(password, { name, email }) : null;
  const signupDisabled = busy || googleBusy || !isAdult || !acceptedTerms;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setEmailError('');
    setPasswordError('');

    const normalizedEmail = normalizeEmail(email);
    setEmail(normalizedEmail);

    const emailCheck = validateEmail(normalizedEmail, { checkDisposable: tab === 'signup' });
    if (!emailCheck.valid) {
      setEmailError(emailCheck.error);
      return;
    }

    if (tab === 'signup') {
      const pwCheck = validateSignupPassword(password, { name, email: normalizedEmail });
      if (!pwCheck.valid) {
        setPasswordError(pwCheck.error);
        return;
      }
      if (!isAdult || !acceptedTerms) {
        setError('You must confirm you are 18 or older and accept the Terms and Privacy Policy.');
        return;
      }
    } else {
      const pwCheck = validateLoginPassword(password);
      if (!pwCheck.valid) {
        setPasswordError(pwCheck.error);
        return;
      }
    }

    setBusy(true);
    try {
      const [token, botToken] = await Promise.all([ensureCsrf(), getInvisibleBotToken(tab)]);
      const endpoint = tab === 'signup' ? '/auth/register' : '/auth/login';
      const payload =
        tab === 'signup'
          ? {
            name: name.trim(),
            email: normalizedEmail,
            password,
            isAdultConfirmed: isAdult,
            termsAccepted: acceptedTerms,
            botToken,
          }
          : {
            email: normalizedEmail,
            password,
            totp: twoFactorNeeded ? totp.trim() : undefined,
            botToken,
          };

      const res = await fetch(`${SITE.apiBase}${endpoint}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': token,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.message ||
          (tab === 'signup' ? 'Could not create your account.' : 'Invalid email or password.')
        );
      }

      if (data.twoFactorRequired) {
        setTwoFactorNeeded(true);
        setBusy(false);
        return;
      }

      login(data.user, data.accessToken || data.token);
      router.push(redirectTo.startsWith('/') ? redirectTo : '/hub');
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className="w-full bg-white text-[#111827] [font-family:'Poppins',sans-serif] pt-[82px] sm:pt-[90px] pb-[48px] sm:pb-[64px]">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-10">
        <div
          className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] gap-6 lg:gap-12 items-start"
          style={{ '--auth-h': 'clamp(460px, calc(100vh - 124px), 580px)' }}
        >
          {/* Left Sticky Portrait Image Card — fits viewport on login & sticks while scrolling signup */}
          <div className="w-full h-[215px] sm:h-[380px] lg:sticky lg:top-[88px] lg:h-[var(--auth-h)] rounded-[20px] overflow-hidden bg-[#BFAEC0]">
            <img
              src="/images/auth/auth-login-hero.png"
              alt="Navigating anxiety and finding calm with Paniquill"
              className="w-full h-full object-cover object-center block"
            />
          </div>

          {/* Right Compact Auth Card — min-height matches sticky image on desktop */}
          <div className="w-full lg:min-h-[var(--auth-h)] md:rounded-[20px] bg-white md:border md:border-[#E6E0D8] px-0 sm:px-9 py-1 sm:py-7 flex flex-col justify-center">
            <h1 className="font-serif font-bold text-[28px] sm:text-[32px] leading-[1.18] text-[#003366] m-0 mb-4 [font-family:'Playfair_Display',serif]">
              Welcome back to your calm space
            </h1>

            {/* First-Time Google OAuth Mandatory Consent Step */}
            {googleConsentToken ? (
              <form onSubmit={handleCompleteGoogleConsent} className="flex flex-col">
                <div className="rounded-[10px] bg-[#D8D3B0] px-3.5 py-2.5 text-[12.5px] font-medium text-[#1F2937] mb-4">
                  One quick step before creating your account{googleConsentEmail ? ` (${googleConsentEmail})` : ''} and activating your 7-day Journal Hub trial.
                </div>

                <div className="mb-4 space-y-2.5 text-[12.5px] leading-[1.45] text-[#374151]">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isAdult}
                      onChange={(e) => setIsAdult(e.target.checked)}
                      className="mt-0.5 w-[16px] h-[16px] shrink-0 rounded-[4px] border border-[#003366] accent-[#003366] cursor-pointer"
                    />
                    <span>I confirm I am 18 or older.</span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 w-[16px] h-[16px] shrink-0 rounded-[4px] border border-[#003366] accent-[#003366] cursor-pointer"
                    />
                    <span>
                      I agree to the{' '}
                      <Link href="/terms" target="_blank" rel="noopener noreferrer" className="auth-legal-link">
                        Terms
                      </Link>{' '}
                      and the{' '}
                      <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="auth-legal-link">
                        Privacy Policy
                      </Link>
                      , and consent to Paniquill storing my data.
                    </span>
                  </label>
                </div>

                {error && (
                  <p className="mb-3 text-[12.5px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] px-3 py-2 m-0" role="alert">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy || !isAdult || !acceptedTerms}
                  className="w-full h-[42px] rounded-full bg-[#003366] text-white text-[13.5px] font-medium hover:bg-[#002244] disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer border-0 flex items-center justify-center gap-2"
                >
                  {busy && <Spinner light />}
                  <span>{busy ? 'Creating account…' : 'Complete Google Sign up'}</span>
                </button>
              </form>
            ) : (
              <>
                {/* Segmented Pill Toggle: Log In | Sign up */}
                <div
                  className="relative grid grid-cols-2 rounded-full bg-[#F7ECE4] p-1 mb-4"
                  role="tablist"
                  aria-label="Authentication mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'login'}
                    onClick={() => switchTab('login')}
                    className={`relative z-10 h-[38px] rounded-full text-[13.5px] font-medium transition-colors border-0 cursor-pointer bg-transparent ${tab === 'login' ? '!text-white text-white' : 'text-[#003366]'
                      }`}
                  >
                    {tab === 'login' && (
                      <motion.span
                        layoutId="auth-tab-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#003366] -z-10"
                      />
                    )}
                    Log In
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'signup'}
                    onClick={() => switchTab('signup')}
                    className={`relative z-10 h-[38px] rounded-full text-[13.5px] font-medium transition-colors border-0 cursor-pointer bg-transparent ${tab === 'signup' ? '!text-white text-white' : 'text-[#003366]'
                      }`}
                  >
                    {tab === 'signup' && (
                      <motion.span
                        layoutId="auth-tab-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#003366] -z-10"
                      />
                    )}
                    Sign up
                  </button>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.form
                    key={tab}
                    onSubmit={handleSubmit}
                    noValidate
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="flex flex-col"
                  >
                    {/* 7-Day Free Trial Banner (Sign up tab only) */}
                    {tab === 'signup' && (
                      <div className="rounded-[9px] bg-[#D8D3B0] px-3.5 py-2.5 text-[12.5px] font-medium text-[#1F2937] mb-3.5">
                        New accounts get a 7-day free trial of Journal Hub.
                      </div>
                    )}

                    {/* Name Field (Sign up only) */}
                    {tab === 'signup' && (
                      <div className="mb-3">
                        <label
                          htmlFor="auth-name"
                          className="block text-[12.5px] font-medium text-[#003366] mb-1"
                        >
                          Name
                        </label>
                        <input
                          id="auth-name"
                          name="name"
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          autoComplete="name"
                          placeholder="Your name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="auth-input !min-h-0 h-[46px] md:h-[40px] w-full !rounded-[14px] md:!rounded-[8px] !border !border-[#E2DCD5] md:!border-0 !bg-white md:!bg-[#D9D9D9] !px-4 md:!px-3.5 !py-0 text-[13.5px] md:text-[13px] text-[#111827] placeholder:text-[#9CA3AF] md:placeholder:text-[#6B7280] focus:ring-2 focus:ring-[#003366]/30 outline-none"
                        />
                      </div>
                    )}

                    {/* Email Field (retained across tab switches) */}
                    <div className="mb-3">
                      <label
                        htmlFor="auth-email"
                        className="block text-[12.5px] font-medium text-[#003366] mb-1"
                      >
                        Email
                      </label>
                      <input
                        id="auth-email"
                        name="email"
                        type="email"
                        required
                        maxLength={254}
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (emailError) setEmailError('');
                        }}
                        onBlur={handleEmailBlur}
                        aria-invalid={Boolean(emailError)}
                        className={`auth-input !min-h-0 h-[46px] md:h-[40px] w-full !rounded-[14px] md:!rounded-[8px] !border !border-[#E2DCD5] md:!border-0 !bg-white md:!bg-[#D9D9D9] !px-4 md:!px-3.5 !py-0 text-[13.5px] md:text-[13px] text-[#111827] placeholder:text-[#9CA3AF] md:placeholder:text-[#6B7280] outline-none ${emailError ? 'ring-2 ring-[#DC2626]' : 'focus:ring-2 focus:ring-[#003366]/30'
                          }`}
                      />
                      {emailError && (
                        <p className="mt-1 text-[11.5px] text-[#B91C1C] m-0" role="alert">
                          {emailError}
                        </p>
                      )}
                    </div>

                    {/* Password Field with Eye Toggle */}
                    <div className="mb-3">
                      <label
                        htmlFor="auth-password"
                        className="block text-[12.5px] font-medium text-[#003366] mb-1"
                      >
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="auth-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          maxLength={72}
                          autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                          placeholder={tab === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (passwordError) setPasswordError('');
                          }}
                          aria-invalid={Boolean(passwordError)}
                          className={`auth-input !min-h-0 h-[46px] md:h-[40px] w-full !rounded-[14px] md:!rounded-[8px] !border !border-[#E2DCD5] md:!border-0 !bg-white md:!bg-[#D9D9D9] !pl-4 md:!pl-3.5 !pr-10 !py-0 text-[13.5px] md:text-[13px] text-[#111827] placeholder:text-[#9CA3AF] md:placeholder:text-[#6B7280] outline-none ${passwordError ? 'ring-2 ring-[#DC2626]' : 'focus:ring-2 focus:ring-[#003366]/30'
                            }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label="Toggle password visibility"
                          aria-pressed={showPassword}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-[#374151] hover:text-[#003366] bg-transparent border-0 p-0 cursor-pointer rounded"
                        >
                          <EyeIcon open={showPassword} />
                        </button>
                      </div>
                      {passwordError && (
                        <p className="mt-1 text-[11.5px] text-[#B91C1C] m-0" role="alert">
                          {passwordError}
                        </p>
                      )}

                      {/* Live Password Strength Meter & Rule Checklist (Sign up tab) */}
                      {tab === 'signup' && password.length > 0 && pwStrength && (
                        <div className="mt-2.5 space-y-2" aria-live="polite">
                          <div className="flex items-center gap-1.5">
                            {[1, 2, 3, 4].map((lvl) => (
                              <span
                                key={lvl}
                                className="h-1.5 flex-1 rounded-full transition-colors"
                                style={{
                                  backgroundColor:
                                    pwStrength.score >= lvl
                                      ? STRENGTH_COLORS[pwStrength.score]
                                      : '#E5E7EB',
                                }}
                              />
                            ))}
                            <span
                              className="text-[11px] font-semibold ml-1 min-w-[42px] text-right"
                              style={{ color: STRENGTH_COLORS[pwStrength.score] || '#6B7280' }}
                            >
                              {pwStrength.label}
                            </span>
                          </div>

                          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] list-none p-0 m-0">
                            {[
                              { ok: pwStrength.rules.length, text: '8–72 characters' },
                              { ok: pwStrength.rules.upper, text: 'Uppercase (A–Z)' },
                              { ok: pwStrength.rules.lower, text: 'Lowercase (a–z)' },
                              { ok: pwStrength.rules.number, text: 'Number (0–9)' },
                              { ok: pwStrength.rules.special, text: 'Special (!@#$%^&*)' },
                              { ok: pwStrength.rules.notPersonalOrBreached, text: 'Not common/personal' },
                            ].map((rule) => (
                              <li
                                key={rule.text}
                                className={`flex items-center gap-1.5 ${rule.ok ? 'text-[#15803D]' : 'text-[#6B7280]'
                                  }`}
                              >
                                <span aria-hidden="true">{rule.ok ? '✓' : '○'}</span>
                                <span>{rule.text}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Optional 2FA Field (Log In) */}
                    {tab === 'login' && twoFactorNeeded && (
                      <div className="mb-3">
                        <label
                          htmlFor="auth-totp"
                          className="block text-[12.5px] font-medium text-[#003366] mb-1"
                        >
                          2FA Code
                        </label>
                        <input
                          id="auth-totp"
                          type="text"
                          required
                          maxLength={6}
                          placeholder="6-digit code from authenticator app"
                          value={totp}
                          onChange={(e) => setTotp(e.target.value)}
                          className="auth-input !min-h-0 h-[46px] md:h-[40px] w-full !rounded-[14px] md:!rounded-[8px] !border !border-[#E2DCD5] md:!border-0 !bg-white md:!bg-[#D9D9D9] !px-4 md:!px-3.5 !py-0 text-[13.5px] md:text-[13px] text-[#111827] placeholder:text-[#9CA3AF] md:placeholder:text-[#6B7280] focus:ring-2 focus:ring-[#003366]/30 outline-none"
                        />
                      </div>
                    )}

                    {/* Age & Privacy Checkboxes (Sign up only) */}
                    {tab === 'signup' && (
                      <div className="mt-1 mb-4 space-y-2 text-[12px] leading-[1.45] text-[#374151]">
                        <label className="flex items-start gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={isAdult}
                            onChange={(e) => setIsAdult(e.target.checked)}
                            className="mt-0.5 w-[15px] h-[15px] shrink-0 rounded-[4px] border border-[#003366] accent-[#003366] cursor-pointer"
                          />
                          <span>I confirm I am 18 or older.</span>
                        </label>

                        <label className="flex items-start gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={acceptedTerms}
                            onChange={(e) => setAcceptedTerms(e.target.checked)}
                            className="mt-0.5 w-[15px] h-[15px] shrink-0 rounded-[4px] border border-[#003366] accent-[#003366] cursor-pointer"
                          />
                          <span>
                            I agree to the{' '}
                            <Link
                              href="/terms"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="auth-legal-link"
                            >
                              Terms
                            </Link>{' '}
                            and the{' '}
                            <Link
                              href="/privacy"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="auth-legal-link"
                            >
                              Privacy Policy
                            </Link>
                            , and consent to Paniquill storing my data.
                          </span>
                        </label>
                      </div>
                    )}

                    {error && (
                      <p
                        className="mb-3 text-[12.5px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] px-3 py-2 m-0"
                        role="alert"
                      >
                        {error}
                      </p>
                    )}

                    {/* Primary Navy Pill Submit */}
                    <button
                      type="submit"
                      disabled={tab === 'signup' ? signupDisabled : busy || googleBusy}
                      className="mt-1 w-full h-[46px] md:h-[42px] rounded-full bg-[#003366] text-white text-[14px] md:text-[13.5px] font-medium hover:bg-[#002244] active:scale-[0.99] disabled:opacity-45 disabled:cursor-not-allowed transition-all cursor-pointer border-0 flex items-center justify-center gap-2"
                    >
                      {busy && <Spinner light />}
                      <span>
                        {busy
                          ? tab === 'signup'
                            ? 'Creating account…'
                            : 'Logging in…'
                          : tab === 'signup'
                            ? 'Create account'
                            : 'Log In'}
                      </span>
                    </button>

                    <span className="md:hidden text-center text-[12px] text-[#6B7280] my-2.5">or</span>

                    {/* Continue with Google Pill */}
                    <button
                      type="button"
                      onClick={handleGoogleLogin}
                      disabled={busy || googleBusy}
                      className="md:mt-2.5 w-full h-[46px] md:h-[42px] rounded-full bg-white border border-[#003366]/70 text-[#003366] text-[14px] md:text-[13.5px] font-medium hover:bg-[#FAF1EA] active:scale-[0.99] disabled:opacity-55 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {googleBusy ? <Spinner light={false} /> : <GoogleIcon />}
                      <span>{googleBusy ? 'Connecting to Google…' : 'Continue with Google'}</span>
                    </button>

                    {/* Forgot Password Link — ONLY on Log In tab */}
                    {tab === 'login' && (
                      <div className="mt-3.5 text-center">
                        <Link
                          href="/reset-password"
                          className="text-[12.5px] font-medium text-[#003366] hover:underline no-underline"
                        >
                          Forgot your password?
                        </Link>
                      </div>
                    )}
                  </motion.form>
                </AnimatePresence>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

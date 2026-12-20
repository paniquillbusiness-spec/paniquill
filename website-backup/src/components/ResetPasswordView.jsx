'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { SITE } from '../lib/site';
import { normalizeEmail, validateEmail, validateSignupPassword } from '../lib/authValidation';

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

export default function ResetPasswordView() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams?.get('token') || '';

  const [csrfToken, setCsrfToken] = useState('');
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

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

  const handleRequestLink = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    const normalized = normalizeEmail(email);
    setEmail(normalized);
    const emailCheck = validateEmail(normalized);
    if (!emailCheck.valid) {
      setError(emailCheck.error);
      return;
    }

    setBusy(true);
    try {
      const csrf = await ensureCsrf();
      const res = await fetch(`${SITE.apiBase}/auth/forgot`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: JSON.stringify({ email: normalized }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not send reset link.');
      setMessage(data.message || 'If an account exists, a reset link was sent.');
      setEmail('');
    } catch (err) {
      setError(err.message || 'Could not send reset link. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    const pwCheck = validateSignupPassword(newPassword, {});
    if (!pwCheck.valid) {
      setError(pwCheck.error);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const csrf = await ensureCsrf();
      const res = await fetch(`${SITE.apiBase}/auth/reset`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: JSON.stringify({ token, password: newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Invalid or expired reset link.');
      setMessage(data.message || 'Password updated! Redirecting to log in…');
      setTimeout(() => router.push('/login'), 1800);
    } catch (err) {
      setError(err.message || 'Could not reset password. Please request a new link.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full bg-white lg:bg-[#F8EDE4] pt-[68px] [font-family:'Poppins',sans-serif]">
      <div className="grid grid-cols-1 lg:grid-cols-[43%_57%] lg:min-h-[650px]">
        {/* Left Full-Bleed Photo (Desktop split layout) */}
        <div className="hidden lg:block w-full lg:h-full overflow-hidden bg-[#D9D3CC]">
          <img
            src="/images/auth/auth-reset-hero.jpg"
            alt="Smiling woman checking her phone peacefully"
            className="w-full h-full object-cover object-center block"
          />
        </div>

        {/* Right Warm Peach Form Column (Clean white on mobile, warm peach on desktop) */}
        <div className="w-full bg-white lg:bg-[#F8EDE4] px-6 sm:px-14 lg:px-16 xl:px-20 py-10 sm:py-14 lg:py-16 flex flex-col justify-center">
          <div className="w-full max-w-[680px]">
            {!token ? (
              <>
                <h1 className="font-serif font-bold text-[34px] sm:text-[42px] leading-[1.18] text-[#003366] m-0 mb-3 [font-family:'Playfair_Display',serif]">
                  Forgot your password?
                </h1>
                <p className="text-[14.5px] sm:text-[15.5px] leading-[1.55] text-[#4B5563] m-0 mb-7">
                  Enter your email and we will send you a link to set a new one.
                </p>

                <form onSubmit={handleRequestLink} noValidate className="flex flex-col">
                  <label
                    htmlFor="reset-email"
                    className="block text-[14px] font-medium text-[#003366] mb-2"
                  >
                    Email
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="reset-input !min-h-0 h-[50px] w-full !rounded-[10px] !border-0 !bg-[#F4F2F0] !px-4 !py-0 text-[14px] text-[#111827] placeholder:text-[#9CA3AF] focus:ring-2 focus:ring-[#003366]/25 outline-none"
                  />

                  {error && (
                    <p className="mt-4 text-[13px] text-[#B91C1C] m-0" role="alert">
                      {error}
                    </p>
                  )}
                  {message && (
                    <p className="mt-4 text-[13.5px] text-[#166534] m-0" role="status">
                      {message}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="mt-6 w-full h-[50px] rounded-full bg-[#003366] text-white text-[14.5px] font-medium hover:bg-[#002244] active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer border-0"
                  >
                    {busy ? 'Sending…' : 'Send reset link'}
                  </button>
                </form>

                <div className="mt-5 text-center lg:text-left">
                  <Link
                    href="/login"
                    className="inline-block text-[14px] font-semibold text-[#003366] hover:underline no-underline"
                  >
                    Back to log in
                  </Link>
                </div>

                <p className="hidden lg:block mt-3.5 text-[12.5px] sm:text-[13px] text-[#6B7280] m-0">
                  Next screen (from the email link): New password, Confirm password, Save password.
                </p>
              </>
            ) : (
              <>
                <h1 className="font-serif font-bold text-[34px] sm:text-[42px] leading-[1.18] text-[#003366] m-0 mb-3 [font-family:'Playfair_Display',serif]">
                  Set a new password
                </h1>
                <p className="text-[14.5px] sm:text-[15.5px] leading-[1.55] text-[#4B5563] m-0 mb-7">
                  Choose a strong password (8–72 characters, uppercase, lowercase, number, and symbol).
                </p>

                <form onSubmit={handleSetPassword} noValidate className="flex flex-col">
                  <label
                    htmlFor="new-password"
                    className="block text-[14px] font-medium text-[#003366] mb-2"
                  >
                    New password
                  </label>
                  <div className="relative mb-4">
                    <input
                      id="new-password"
                      type={showPw ? 'text' : 'password'}
                      required
                      maxLength={72}
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="reset-input !min-h-0 h-[50px] w-full !rounded-[10px] !border-0 !bg-[#F4F2F0] !pl-4 !pr-11 !py-0 text-[14px] text-[#111827] placeholder:text-[#9CA3AF] focus:ring-2 focus:ring-[#003366]/25 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((p) => !p)}
                      aria-label="Toggle password visibility"
                      aria-pressed={showPw}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#374151] hover:text-[#003366] bg-transparent border-0 p-0 cursor-pointer"
                    >
                      <EyeIcon open={showPw} />
                    </button>
                  </div>

                  <label
                    htmlFor="confirm-password"
                    className="block text-[14px] font-medium text-[#003366] mb-2"
                  >
                    Confirm password
                  </label>
                  <input
                    id="confirm-password"
                    type={showPw ? 'text' : 'password'}
                    required
                    maxLength={72}
                    autoComplete="new-password"
                    placeholder="Re-enter your new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="reset-input !min-h-0 h-[50px] w-full !rounded-[10px] !border-0 !bg-[#F4F2F0] !px-4 !py-0 text-[14px] text-[#111827] placeholder:text-[#9CA3AF] focus:ring-2 focus:ring-[#003366]/25 outline-none"
                  />

                  {error && (
                    <p className="mt-4 text-[13px] text-[#B91C1C] m-0" role="alert">
                      {error}
                    </p>
                  )}
                  {message && (
                    <p className="mt-4 text-[13.5px] text-[#166534] m-0" role="status">
                      {message}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="mt-6 w-full h-[50px] rounded-full bg-[#003366] text-white text-[14.5px] font-medium hover:bg-[#002244] active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer border-0"
                  >
                    {busy ? 'Saving…' : 'Save password'}
                  </button>
                </form>

                <div className="mt-5">
                  <Link
                    href="/login"
                    className="inline-block text-[14px] font-semibold text-[#003366] hover:underline no-underline"
                  >
                    Back to log in
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

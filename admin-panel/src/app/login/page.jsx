'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAdminAuth } from '../../lib/auth';
import PasswordInput from '../../components/PasswordInput';

export default function AdminLoginPage() {
  const router = useRouter();
  const { login } = useAdminAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totp, setTotp] = useState('');
  const [twoFactorNeeded, setTwoFactorNeeded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');

    try {
      const csrfRes = await fetch('/api/auth/csrf', { credentials: 'include' });
      const csrfData = csrfRes.ok ? await csrfRes.json() : {};
      const csrfToken = csrfData.csrfToken || csrfData.token || '';

      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
          totp: twoFactorNeeded ? totp.trim() : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Invalid credentials');
      }

      if (data.twoFactorRequired) {
        setTwoFactorNeeded(true);
        setBusy(false);
        return;
      }

      login(data.user, data.accessToken);
      router.push('/');
    } catch (err) {
      setError(err.message || 'Login failed.');
      setBusy(false);
    }
  };

  return (
    <div className="gate">
      <div className="gate-art">
        <div className="gate-brand">
          <span className="gate-mark">PQ</span>
          <span>PANIQUILL</span>
        </div>
        <div className="gate-copy">
          <p className="gate-eyebrow">PANIQUILL PORTAL</p>
          <h1>Quiet, steady tools for the <em>team behind the calm.</em></h1>
          <p>Manage orders, therapy schedules, Journal Hub plans, and support conversations in one private console.</p>
        </div>
        <div className="gate-roles">
          <div>
            <b>Owner &amp; Admin</b>
            <span>Full visibility across commerce, therapists, staff permissions, and system health.</span>
          </div>
          <div>
            <b>Scoped Staff Access</b>
            <span>Role-based permissions for Fulfilment, Support, Editorial, Finance, and Marketing.</span>
          </div>
        </div>
      </div>

      <div className="gate-form">
        <div className="gate-card">
          <div>
            <p className="gate-eyebrow-dark">OPERATOR SIGN IN</p>
            <h2 className="gate-h2">Welcome <em>back.</em></h2>
            <p className="muted small">Authorized Paniquill personnel only.</p>
          </div>

          <form onSubmit={submit} className="stack">
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                required
                autoComplete="email"
                maxLength={254}
                placeholder="operator@paniquill.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label className="field">
              <span>Password</span>
              <PasswordInput
                required
                autoComplete="current-password"
                maxLength={72}
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>

            {twoFactorNeeded && (
              <label className="field">
                <span>2FA Authenticator Code</span>
                <input
                  type="text"
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={totp}
                  onChange={(e) => setTotp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </label>
            )}

            {error && <p className="error" role="alert">{error}</p>}

            <button className={`btn btn--block ${busy ? 'is-loading' : ''}`} type="submit" disabled={busy}>
              Sign In to Console →
            </button>

            <div className="center" style={{ marginTop: 4 }}>
              <Link href="/forgot" className="muted small" style={{ textDecoration: 'underline' }}>
                Forgot password?
              </Link>
            </div>
          </form>
        </div>
      </div>

      <style jsx>{`
        .gate { min-height: 100vh; display: grid; grid-template-columns: 1fr 1fr; background: var(--ivory); }
        .gate-art { background: var(--plum); color: var(--plum-text); padding: 48px 56px; display: flex; flex-direction: column; justify-content: space-between; gap: 32px; }
        .gate-brand { display: flex; align-items: center; gap: 12px; font-family: var(--font-head); font-size: 1.35rem; letter-spacing: 0.16em; color: var(--ivory); font-weight: 600; }
        .gate-mark { width: 36px; height: 36px; border-radius: 10px; background: var(--apricot); color: var(--plum); display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 0.95rem; letter-spacing: 0; }
        .gate-eyebrow { font-size: 0.72rem; letter-spacing: 0.16em; font-weight: 600; color: var(--apricot); margin: 0 0 12px; }
        .gate-copy h1 { font-family: var(--font-head); font-size: clamp(2rem, 3vw, 2.8rem); font-weight: 500; color: var(--ivory); line-height: 1.12; margin: 0 0 14px; }
        .gate-copy h1 em { color: var(--apricot); font-style: italic; }
        .gate-copy p { font-size: 0.95rem; color: var(--plum-text); max-width: 440px; margin: 0; }
        .gate-roles { display: flex; flex-direction: column; gap: 12px; max-width: 440px; }
        .gate-roles div { background: var(--plum-soft); border-radius: 18px; padding: 16px 20px; }
        .gate-roles b { color: var(--ivory); display: block; margin-bottom: 4px; font-size: 0.92rem; }
        .gate-roles span { font-size: 0.82rem; color: var(--plum-text); opacity: 0.88; }
        .gate-form { display: flex; align-items: center; justify-content: center; padding: 40px 28px; background: var(--ivory); }
        .gate-card { width: 100%; max-width: 420px; display: flex; flex-direction: column; gap: 22px; }
        .gate-eyebrow-dark { font-size: 0.72rem; letter-spacing: 0.14em; font-weight: 600; color: var(--terracotta); margin: 0 0 6px; }
        .gate-h2 { font-family: var(--font-head); font-size: 2.3rem; font-weight: 500; color: var(--ink); margin: 0 0 4px; }
        .gate-h2 em { color: var(--terracotta); font-style: italic; }
        @media (max-width: 900px) { .gate { grid-template-columns: 1fr; } .gate-art { padding: 28px 24px; } .gate-roles { display: none; } }
      `}</style>
    </div>
  );
}


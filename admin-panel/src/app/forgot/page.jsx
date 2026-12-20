'use client';
import { useState } from 'react';
import Link from 'next/link';

export default function AdminForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setDone('');
    try {
      const csrfRes = await fetch('/api/auth/csrf', { credentials: 'include' });
      const csrfData = csrfRes.ok ? await csrfRes.json() : {};
      const csrfToken = csrfData.csrfToken || '';

      const res = await fetch('/api/admin/auth/forgot', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not process request.');
      setDone(data.message || 'If an active administrator account exists, a reset link has been sent.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-container">
      <div className="card card--white stack login-card">
        <div className="center">
          <img src="/images/logo.webp" alt="Paniquill" width="48" height="48" style={{ margin: '0 auto 12px' }} />
          <h2>Reset Admin Password</h2>
          <p className="muted small">Enter your operator email to receive a 1-hour reset link via Zoho Mail.</p>
        </div>

        {done ? (
          <div className="stack">
            <div className="alert-ok">{done}</div>
            <Link href="/login" className="btn btn--block center">← Back to Sign In</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="stack">
            <label className="field">
              <span>Operator Email</span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@paniquill.com"
              />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <button type="submit" className="btn btn--block" disabled={busy}>
              {busy ? 'Sending link…' : 'Send Reset Link'}
            </button>
            <div className="center">
              <Link href="/login" className="muted small" style={{ textDecoration: 'underline' }}>← Back to Sign In</Link>
            </div>
          </form>
        )}
      </div>

      <style jsx>{`
        .login-container { min-height: 100vh; display: grid; place-items: center; background: var(--plum, #24172b); padding: 20px; }
        .login-card { width: 100%; max-width: 420px; padding: 36px 32px; border-radius: 22px; background: var(--paper, #fffcf7); box-shadow: 0 24px 48px rgba(15, 8, 22, 0.35); }
      `}</style>
    </div>
  );
}

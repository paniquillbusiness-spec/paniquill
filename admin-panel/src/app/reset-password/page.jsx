'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import PasswordInput from '../../components/PasswordInput';

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params?.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!token) { setError('Missing reset token in URL.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      const csrfRes = await fetch('/api/auth/csrf', { credentials: 'include' });
      const csrfData = csrfRes.ok ? await csrfRes.json() : {};
      const csrfToken = csrfData.csrfToken || '';

      const res = await fetch('/api/admin/auth/reset', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not reset password.');
      setDone(data.message || 'Password updated! Redirecting to sign in…');
      setTimeout(() => router.push('/login'), 1500);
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
          <h2>Set New Admin Password</h2>
          <p className="muted small">Use 8–72 characters with uppercase, lowercase, number, and symbol.</p>
        </div>

        {done ? (
          <div className="stack">
            <div className="alert-ok">{done}</div>
            <Link href="/login" className="btn btn--block center">Sign In Now</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="stack">
            <label className="field">
              <span>New Password</span>
              <PasswordInput required minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label className="field">
              <span>Confirm New Password</span>
              <PasswordInput required minLength={8} maxLength={72} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </label>
            {error && <p className="error" role="alert">{error}</p>}
            <button type="submit" className="btn btn--block" disabled={busy}>
              {busy ? 'Updating…' : 'Update Password'}
            </button>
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

export default function AdminResetPasswordPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40, textAlign: 'center' }}>Loading…</div>}>
      <ResetForm />
    </Suspense>
  );
}

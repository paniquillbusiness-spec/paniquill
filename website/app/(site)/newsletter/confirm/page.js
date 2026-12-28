'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

function ConfirmBody() {
  const params = useSearchParams();
  const token = params.get('t') || '';
  const [state, setState] = useState({ loading: true, ok: false, message: '' });

  useEffect(() => {
    if (!token) {
      setState({ loading: false, ok: false, message: 'Confirmation link is missing or invalid.' });
      return;
    }
    let cancelled = false;
    fetch(`/api/newsletter/confirm?t=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!cancelled) {
          setState({
            loading: false,
            ok: res.ok,
            message: data.message || (res.ok ? 'Your subscription is confirmed!' : 'This confirmation link has expired or was already used.'),
          });
        }
      })
      .catch(() => {
        if (!cancelled) setState({ loading: false, ok: false, message: 'Could not confirm subscription right now. Please try again.' });
      });
    return () => { cancelled = true; };
  }, [token]);

  return (
    <div className="wrap" style={{ paddingBlock: 'clamp(64px, 10vw, 120px)', maxWidth: 560 }}>
      <div className="card stack gap-16" style={{ textAlign: 'center', padding: '40px 28px' }}>
        <p className="eyebrow">Letters, not spam</p>
        <h1 className="h2">
          {state.loading ? 'Confirming your subscription…' : state.ok ? 'You are subscribed.' : 'Confirmation issue'}
        </h1>
        <p className="soft">{state.loading ? 'Just a moment while we verify your link.' : state.message}</p>
        <div className="row center gap-12" style={{ justifyContent: 'center', marginTop: 8 }}>
          <Link href="/" className="btn">Back to Paniquill</Link>
          <Link href="/free-tools" className="btn btn-soft">Explore free tools</Link>
        </div>
      </div>
    </div>
  );
}

export default function NewsletterConfirmPage() {
  return (
    <Suspense fallback={<div className="wrap" style={{ paddingBlock: 80, textAlign: 'center' }}><p className="soft">Confirming…</p></div>}>
      <ConfirmBody />
    </Suspense>
  );
}

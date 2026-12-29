'use client';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { call } from '@/lib/api';
import { useAuth } from '@/components/shared/Providers';

const loadRazorpay = () => new Promise((resolve) => {
  if (typeof window !== 'undefined' && window.Razorpay) return resolve(true);
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = () => resolve(true);
  s.onerror = () => resolve(false);
  document.body.appendChild(s);
});

function formatCountdown(ms) {
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function CustomerVideoSessionInner() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [iframeKey, setIframeKey] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [endedView, setEndedView] = useState(false);
  const [redirectSec, setRedirectSec] = useState(5);
  const [extBusy, setExtBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [pendingExt, setPendingExt] = useState(null);
  const warned5Ref = useRef(false);
  const loadingRef = useRef(false);

  const loadRoom = useCallback(async (isRejoin = false) => {
    if (!id || loadingRef.current) return;
    loadingRef.current = true;
    if (!isRejoin) setLoading(true);
    setError('');
    try {
      const data = await call(`/api/bookings/${id}/join?_t=${Date.now()}`);
      setSession(data);
      setPendingExt(data.pendingExtension || null);
      setEndedView(false);
      setIframeKey((k) => k + 1);
      if (isRejoin) {
        setToast('Reconnected to your private video room.');
        setTimeout(() => setToast(''), 3500);
      }
    } catch (err) {
      if (err.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/session/${id}`)}`);
        return;
      }
      setError(err.message || 'Could not load your video session.');
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [id, router]);

  const userId = user?.id || null;
  useEffect(() => {
    if (user === undefined) return;
    if (user === null) {
      router.replace(`/login?next=${encodeURIComponent(`/session/${id}`)}`);
      return;
    }
    loadRoom(false);
  }, [userId, id, loadRoom, router]); // eslint-disable-line react-hooks/exhaustive-deps

  // 1-second live countdown clock
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Poll live status every 4s while waiting for therapist admission, or every 10s during the call
  useEffect(() => {
    if (!session || endedView) return;
    const isWaiting = Boolean(session.waitingForTherapist);
    const intervalMs = isWaiting ? 4000 : 10000;
    const poll = setInterval(async () => {
      try {
        const st = await call(`/api/bookings/${id}/live-status?_t=${Date.now()}`);
        if (isWaiting && st.admitted) {
          clearInterval(poll);
          loadRoom(false);
          return;
        }
        if (st.endsAt && st.endsAt !== session.endsAt) {
          setSession((prev) => (prev ? { ...prev, endsAt: st.endsAt, status: st.status } : prev));
        }
        setPendingExt(st.pendingExtension || null);
        if (String(st.status || '').toLowerCase() === 'completed') {
          setEndedView(true);
        }
      } catch { /* ignore transient poll hiccup */ }
    }, intervalMs);
    return () => clearInterval(poll);
  }, [id, session, endedView, loadRoom]);

  // Listen for Daily Prebuilt postMessage leave event to redirect cleanly
  useEffect(() => {
    const onMsg = (ev) => {
      if (!ev?.data || typeof ev.data !== 'object') return;
      if (ev.data.action === 'left-meeting' || ev.data.action === 'meeting-ended') {
        setEndedView(true);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  // Gentle 5-minute warning toast (never ends the call automatically)
  const endsMs = session?.endsAt ? new Date(session.endsAt).getTime() : 0;
  const rawRemainingMs = endsMs ? endsMs - nowMs : 0;
  const remainingMs = Math.max(0, rawRemainingMs);
  const overtimeMs = endsMs && rawRemainingMs < 0 ? Math.abs(rawRemainingMs) : 0;
  useEffect(() => {
    if (session && !endedView && remainingMs > 0 && remainingMs <= 5 * 60_000 && !warned5Ref.current) {
      warned5Ref.current = true;
      setToast('5 minutes remaining in this session. You can extend if your therapist offers extra time.');
      setTimeout(() => setToast(''), 6000);
    }
  }, [session, endedView, remainingMs]);

  // Post-call gentle auto-redirect to My Sessions
  useEffect(() => {
    if (!endedView) { setRedirectSec(5); return; }
    const timer = setInterval(() => {
      setRedirectSec((s) => {
        if (s <= 1) {
          clearInterval(timer);
          router.push('/account/orders#sessions');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [endedView, router]);

  async function handlePayExtension() {
    if (!pendingExt || extBusy) return;
    setExtBusy(true);
    try {
      const order = await call('/api/payments/booking/extend/create', {
        method: 'POST',
        body: { bookingId: id },
      });
      if (order.testMode) {
        const verified = await call('/api/payments/booking/extend/verify', {
          method: 'POST',
          body: { bookingId: id, razorpay_order_id: order.razorpayOrderId, testMode: true },
        });
        setSession((prev) => (prev ? { ...prev, endsAt: verified.newEndsAt } : prev));
        setPendingExt(null);
        warned5Ref.current = false;
        setToast(`Session extended by +${verified.extraMinutes} minutes!`);
        setTimeout(() => setToast(''), 5000);
        return;
      }
      const ok = await loadRazorpay();
      if (!ok || !window.Razorpay) throw new Error('Could not load Razorpay. Please try again.');
      await new Promise((resolve, reject) => {
        const rzp = new window.Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency || 'INR',
          order_id: order.razorpayOrderId,
          name: 'Paniquill Therapy',
          description: `Extend session (+${order.extraMinutes} min)`,
          prefill: { name: user?.name || '', email: user?.email || '' },
          theme: { color: '#24192a' },
          handler: async (resp) => {
            try {
              const verified = await call('/api/payments/booking/extend/verify', {
                method: 'POST',
                body: { bookingId: id, ...resp },
              });
              setSession((prev) => (prev ? { ...prev, endsAt: verified.newEndsAt } : prev));
              setPendingExt(null);
              warned5Ref.current = false;
              setToast(`Session extended by +${verified.extraMinutes} minutes!`);
              setTimeout(() => setToast(''), 5000);
              resolve();
            } catch (e) { reject(e); }
          },
          modal: { ondismiss: () => reject(new Error('Extension payment cancelled.')) },
        });
        rzp.open();
      });
    } catch (err) {
      setToast(err.message || 'Could not complete extension payment.');
      setTimeout(() => setToast(''), 5000);
    } finally {
      setExtBusy(false);
    }
  }

  // Auto-trigger extension modal if opened via ?extend=1 link and pendingExt is ready
  const autoExtTriggered = useRef(false);
  useEffect(() => {
    if (searchParams?.get('extend') === '1' && pendingExt && !autoExtTriggered.current && !loading) {
      autoExtTriggered.current = true;
      handlePayExtension();
    }
  }, [searchParams, pendingExt, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const timerTone = remainingMs <= 60_000 ? 'urgent' : remainingMs <= 5 * 60_000 ? 'warn' : 'normal';
  const canRejoin = session && String(session.status || '').toLowerCase() !== 'completed';

  return (
    <div className="pq-room">
      <header className="pq-topbar">
        <div className="pq-top-left">
          <Link href="/account/orders#sessions" className="pq-brand">
            <span className="pq-mark">PQ</span>
            <span className="pq-brand-txt">PANIQUILL</span>
          </Link>
          {session && (
            <div className="pq-meta">
              <strong className="pq-doc">{session.therapistName}</strong>
              <span className="pq-code">{session.sessionCode}</span>
              <span className="pq-enc">Encrypted 1-on-1</span>
            </div>
          )}
        </div>

        <div className="pq-top-right">
          {session && !endedView && (
            <div className={`pq-timer pq-timer--${timerTone}`} title="Session timer — call stays open until ended">
              <span className="pq-dot" />
              <span>{overtimeMs > 0 ? `+${formatCountdown(overtimeMs)} over` : `${formatCountdown(remainingMs)} left`}</span>
            </div>
          )}
          {session && !endedView && (
            <button type="button" className="pq-btn pq-btn--ghost" onClick={() => loadRoom(true)}>
              Reconnect
            </button>
          )}
          <button
            type="button"
            className="pq-btn pq-btn--leave"
            onClick={() => (endedView ? router.push('/account/orders#sessions') : setEndedView(true))}
          >
            {endedView ? 'My Sessions →' : 'Leave Session'}
          </button>
        </div>
      </header>

      {pendingExt && !endedView && (
        <div className="pq-ext-bar" role="region" aria-label="Session extension offer">
          <span>
            <strong>{pendingExt.requestedBy || 'Your therapist'}</strong> offered a <strong>+{pendingExt.extraMinutes} min</strong> extension (₹{(pendingExt.amountPaise / 100).toLocaleString('en-IN')}) — your call stays connected.
          </span>
          <button type="button" className="pq-btn pq-btn--gold" disabled={extBusy} onClick={handlePayExtension}>
            {extBusy ? 'Opening Razorpay…' : `Pay ₹${(pendingExt.amountPaise / 100).toLocaleString('en-IN')} & Extend →`}
          </button>
        </div>
      )}

      {toast && <div className="pq-toast" role="status">{toast}</div>}

      <main className="pq-stage">
        {loading ? (
          <div className="pq-center-card">
            <span className="pq-spin" />
            <h2>Preparing your private video room…</h2>
            <p>Verifying encrypted session token and audio/video permissions.</p>
          </div>
        ) : error ? (
          <div className="pq-center-card">
            <h2>Unable to open session</h2>
            <p>{error}</p>
            <div className="pq-card-actions">
              <button type="button" className="pq-btn pq-btn--gold" onClick={() => loadRoom(false)}>Try Again</button>
              <Link href="/account/orders#sessions" className="pq-btn pq-btn--ghost">Back to My Sessions</Link>
            </div>
          </div>
        ) : endedView ? (
          <div className="pq-center-card">
            <span className="pq-eyebrow">SESSION ENDED</span>
            <h2>Thank you for taking this time for yourself.</h2>
            <p>
              {canRejoin
                ? `Disconnected by mistake? You can rejoin immediately, or we’ll take you back to My Sessions in ${redirectSec}s.`
                : `Your session has been marked complete. Returning to My Sessions in ${redirectSec}s.`}
            </p>
            <div className="pq-card-actions">
              {canRejoin && (
                <button type="button" className="pq-btn pq-btn--gold" onClick={() => loadRoom(true)}>
                  Rejoin Video Session
                </button>
              )}
              <Link href="/account/orders#sessions" className="pq-btn pq-btn--ghost">
                Go to My Sessions →
              </Link>
            </div>
          </div>
        ) : session?.waitingForTherapist ? (
          <div className="pq-center-card">
            <span className="pq-spin" />
            <span className="pq-eyebrow">WAITING ROOM</span>
            <h2>Waiting for {session.therapistName} to admit you…</h2>
            <p>
              Your therapist has been notified that you are ready. As soon as they accept and start the session, your private video call will open automatically.
            </p>
            <div className="pq-card-actions">
              <button type="button" className="pq-btn pq-btn--ghost" onClick={() => loadRoom(false)}>Check Again</button>
              <Link href="/account/orders#sessions" className="pq-btn pq-btn--ghost">Back to My Sessions</Link>
            </div>
          </div>
        ) : session?.provider === 'external' ? (
          <div className="pq-center-card">
            <span className="pq-eyebrow">VIDEO SESSION READY</span>
            <h2>Session with {session.therapistName}</h2>
            <p>Your therapist uses an external video room for this session. Click below to join.</p>
            <div className="pq-card-actions">
              <a href={session.joinUrl} target="_blank" rel="noopener noreferrer" className="pq-btn pq-btn--gold">
                Open Video Room ↗
              </a>
              <Link href="/account/orders#sessions" className="pq-btn pq-btn--ghost">Back to My Sessions</Link>
            </div>
          </div>
        ) : (
          <iframe
            key={iframeKey}
            src={session?.joinUrl}
            title={`Paniquill Session with ${session?.therapistName || 'Therapist'}`}
            allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
            className="pq-iframe"
          />
        )}
      </main>

      <style jsx>{`
        .pq-room {
          height: 100dvh;
          width: 100vw;
          display: flex;
          flex-direction: column;
          background: #17111e;
          color: #f8f5f0;
          overflow: hidden;
          font-family: system-ui, -apple-system, sans-serif;
        }
        .pq-topbar {
          height: 60px;
          flex-shrink: 0;
          padding: 0 20px;
          background: #22182c;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .pq-top-left, .pq-top-right, .pq-meta {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }
        .pq-brand {
          display: flex;
          align-items: center;
          gap: 8px;
          text-decoration: none;
          color: #fff;
        }
        .pq-mark {
          width: 30px;
          height: 30px;
          border-radius: 9px;
          background: #f2ce9e;
          color: #1b1322;
          font-weight: 800;
          font-size: 0.78rem;
          display: grid;
          place-items: center;
        }
        .pq-brand-txt {
          font-size: 0.78rem;
          letter-spacing: 0.16em;
          font-weight: 700;
        }
        .pq-doc {
          font-size: 0.92rem;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          padding-left: 10px;
          border-left: 1px solid rgba(255, 255, 255, 0.14);
        }
        .pq-code {
          font-family: monospace;
          font-size: 0.74rem;
          background: rgba(255, 255, 255, 0.08);
          color: #f2ce9e;
          padding: 3px 8px;
          border-radius: 6px;
        }
        .pq-enc {
          font-size: 0.72rem;
          color: #a7f3d0;
          background: rgba(16, 185, 129, 0.14);
          padding: 3px 9px;
          border-radius: 999px;
        }
        .pq-timer {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 6px 12px;
          border-radius: 999px;
          font-size: 0.84rem;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          background: rgba(255, 255, 255, 0.09);
          color: #f8f5f0;
        }
        .pq-timer--warn { background: #fef3c7; color: #92400e; }
        .pq-timer--urgent { background: #fee2e2; color: #b91c1c; }
        .pq-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: currentColor;
        }
        .pq-btn {
          height: 36px;
          padding: 0 14px;
          border-radius: 999px;
          border: 0;
          font-size: 0.82rem;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          white-space: nowrap;
        }
        .pq-btn--ghost {
          background: rgba(255, 255, 255, 0.08);
          color: #f8f5f0;
          border: 1px solid rgba(255, 255, 255, 0.14);
        }
        .pq-btn--ghost:hover { background: rgba(255, 255, 255, 0.15); }
        .pq-btn--gold { background: #f2ce9e; color: #1b1322; }
        .pq-btn--gold:hover:not(:disabled) { opacity: 0.92; }
        .pq-btn--leave { background: #b91c1c; color: #fff; }
        .pq-btn--leave:hover { background: #991b1b; }
        .pq-ext-bar {
          background: linear-gradient(90deg, #32213d, #2a1e35);
          border-bottom: 1px solid rgba(242, 206, 158, 0.25);
          padding: 10px 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          font-size: 0.86rem;
          flex-wrap: wrap;
        }
        .pq-toast {
          position: fixed;
          top: 72px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 40;
          background: #122640;
          color: #fff;
          border: 1px solid rgba(242, 206, 158, 0.35);
          padding: 9px 18px;
          border-radius: 999px;
          font-size: 0.84rem;
          font-weight: 600;
          box-shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
        }
        .pq-stage {
          flex: 1;
          min-height: 0;
          padding: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .pq-iframe {
          width: 100%;
          height: 100%;
          border: 0;
          border-radius: 16px;
          background: #0e0a14;
        }
        .pq-center-card {
          max-width: 480px;
          width: 100%;
          background: #22182c;
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 22px;
          padding: 36px 28px;
          text-align: center;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
        }
        .pq-eyebrow {
          font-size: 0.7rem;
          letter-spacing: 0.14em;
          font-weight: 700;
          color: #f2ce9e;
        }
        .pq-center-card h2 { margin: 0; font-size: 1.45rem; font-weight: 500; }
        .pq-center-card p { margin: 0; font-size: 0.9rem; color: #cbbcd4; line-height: 1.55; }
        .pq-card-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 8px; }
        .pq-spin {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          border: 3px solid rgba(242, 206, 158, 0.2);
          border-top-color: #f2ce9e;
          animation: pqSpin 0.75s linear infinite;
        }
        @keyframes pqSpin { to { transform: rotate(360deg); } }
        @media (max-width: 768px) {
          .pq-topbar { padding: 0 12px; }
          .pq-brand-txt, .pq-enc, .pq-code { display: none; }
          .pq-stage { padding: 6px; }
        }
      `}</style>
    </div>
  );
}

export default function CustomerVideoSessionPage() {
  return (
    <Suspense fallback={<div style={{ height: '100dvh', display: 'grid', placeItems: 'center', background: '#17111e', color: '#f2ce9e' }}>Preparing video room…</div>}>
      <CustomerVideoSessionInner />
    </Suspense>
  );
}

'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/shared/Icon';
import { AnimatedCheck, CircleLoader } from '@/components/shared/ui';
import { useAuth } from '@/components/shared/Providers';
import { call } from '@/lib/api';

const TZ = { timeZone: 'Asia/Kolkata' };
const fmtDay = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', ...TZ });
const fmtTime = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', ...TZ });
const dayKey = (d) => new Date(new Date(d).getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const loadRazorpay = () => new Promise((resolve) => {
  if (typeof window !== 'undefined' && window.Razorpay) return resolve(true);
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = () => resolve(true);
  s.onerror = () => resolve(false);
  document.body.appendChild(s);
});

// Month calendar, times for the chosen day, and booking card with auth gate + Meet link.
export default function Booking({ therapist, slots: initialSlots }) {
  const { user } = useAuth();
  const router = useRouter();
  const [slots, setSlots] = useState(initialSlots || []);
  const open = useMemo(() => new Set(slots.map(dayKey)), [slots]);
  const first = slots[0] ? dayKey(slots[0]) : dayKey(new Date());
  const [month, setMonth] = useState(first.slice(0, 7));
  const [day, setDay] = useState(slots[0] ? first : null);
  const [slot, setSlot] = useState(null);
  const [mode, setMode] = useState(null);
  const [f, setF] = useState({ name: user?.name || '', email: user?.email || '', phone: '', notes: user?.prefs?.therapyPreferences || '', clientCategory: user?.prefs?.clientCategory || 'adult' });
  const [state, setState] = useState({ busy: false, error: '', done: null, paidRecovery: null });
  const [eligibility, setEligibility] = useState(null);
  const [eligLoading, setEligLoading] = useState(false);
  const busyRef = useRef(false);
  const doneRef = useRef(null);
  busyRef.current = Boolean(state.busy || state.done);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    if (user?.prefs?.clientCategory || user?.prefs?.therapyPreferences) {
      setF((x) => ({
        ...x,
        clientCategory: user?.prefs?.clientCategory || x.clientCategory,
        notes: x.notes || user?.prefs?.therapyPreferences || '',
      }));
    }
  }, [user?.prefs?.clientCategory, user?.prefs?.therapyPreferences]);

  useEffect(() => {
    if (!user?.id) {
      setEligibility(null);
      return;
    }
    let active = true;
    setEligLoading(true);
    call(`/api/bookings/eligibility?therapistSlug=${encodeURIComponent(therapist.slug)}`)
      .then((d) => { if (active) setEligibility(d); })
      .catch(() => {})
      .finally(() => { if (active) setEligLoading(false); });
    return () => { active = false; };
  }, [user?.id, therapist.slug]);

  useEffect(() => {
    if (state.done && doneRef.current) {
      doneRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [state.done]);

  const refreshSlots = useCallback(async () => {
    // Never overwrite selected slot or show availability warnings while payment/checkout is in progress
    if (busyRef.current) return;
    try {
      const res = await fetch(`/api/sf/therapists/${encodeURIComponent(therapist.slug)}`, { cache: 'no-store' });
      if (!res.ok || busyRef.current) return;
      const data = await res.json();
      if (!Array.isArray(data?.slots) || busyRef.current) return;
      const nextSlots = data.slots;
      setSlots(nextSlots);
      setSlot((prev) => {
        if (prev && !nextSlots.includes(prev)) {
          setState((s) => (s.busy || s.done ? s : { ...s, error: 'Therapist availability was just updated. Please pick another available time.' }));
          return null;
        }
        return prev;
      });
      setDay((prevDay) => {
        const nextOpen = new Set(nextSlots.map(dayKey));
        if (prevDay && nextOpen.has(prevDay)) return prevDay;
        return nextSlots[0] ? dayKey(nextSlots[0]) : null;
      });
    } catch { /* ignore transient network hiccup */ }
  }, [therapist.slug]);

  useEffect(() => {
    const onFocus = () => { if (!document.hidden) refreshSlots(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    const id = setInterval(() => { if (!document.hidden) refreshSlots(); }, 15000);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      clearInterval(id);
    };
  }, [refreshSlots]);

  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  const shift = (d) => { const t = new Date(Date.UTC(y, m - 1 + d, 1)); setMonth(t.toISOString().slice(0, 7)); };
  const daySlots = slots.filter((s) => dayKey(s) === day);

  if (state.done) {
    const bookedAt = state.done.startsAt || state.done.starts_at || state.done;
    const bookingId = state.done.id;
    const meetUrl = state.done.meetingLink;
    const openSession = () => {
      if (bookingId) {
        router.push(`/session/${bookingId}`);
        return;
      }
      if (meetUrl) window.open(meetUrl, '_blank', 'noopener,noreferrer');
    };
    return (
      <div ref={doneRef} className="card stack gap-16 center" style={{ background: 'var(--sage)', border: 'none', padding: 40 }}>
        <AnimatedCheck />
        <h3 className="h3">Your {mode === 'session' ? 'session' : 'free matching call'} is confirmed!</h3>
        <p className="soft">
          {therapist.name} · {fmtDay(bookedAt)} at {fmtTime(bookedAt)} IST
        </p>
        <p className="small soft">Your private video session link has been sent to your email.</p>
        <div className="wrap-row" style={{ justifyContent: 'center', gap: 12 }}>
          {bookingId && (
            <Link href={`/account/sessions/${bookingId}`} className="btn btn-primary">
              View Session Details <Icon name="arrow" />
            </Link>
          )}
          <Link href="/account/orders#sessions" className="btn btn-secondary">
            Go to My Sessions
          </Link>
        </div>
      </div>
    );
  }

  const book = async (e) => {
    e.preventDefault();
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/therapy/${therapist.slug}#book`)}`);
      return;
    }
    setState((s) => ({ ...s, busy: true, error: '', done: null }));
    try {
      // Zero-cost recovery when payment already succeeded but original slot was taken
      if (state.paidRecovery?.bookingId) {
        const rebooked = await call(`/api/bookings/${state.paidRecovery.bookingId}/rebook-paid`, {
          method: 'POST',
          body: { startsAt: slot },
        });
        setState({ busy: false, error: '', done: rebooked.booking, paidRecovery: null });
        return;
      }

      if (mode === 'session') {
        // 1. Reserve slot (pending) via Redis lock + DB unique constraint
        const created = await call('/api/bookings', {
          method: 'POST',
          body: {
            therapistSlug: therapist.slug,
            startsAt: slot,
            type: 'session',
            clientCategory: f.clientCategory || 'adult',
            customerPhone: f.phone || undefined,
          },
        });
        // 2. Create payment order (supports Razorpay testMode sandbox & live keys)
        let order;
        try {
          order = await call('/api/payments/booking/create', {
            method: 'POST',
            body: { bookingId: created.id },
          });
        } catch (orderErr) {
          await call('/api/payments/booking/failed', {
            method: 'POST',
            body: { bookingId: created.id, reason: orderErr.message || 'Payment order creation failed' },
          }).catch(() => {});
          throw orderErr;
        }
        if (order.testMode) {
          const verified = await call('/api/payments/booking/verify', {
            method: 'POST',
            body: {
              bookingId: created.id,
              razorpay_order_id: order.razorpayOrderId,
              testMode: true,
            },
          });
          setState({ busy: false, error: '', done: verified.booking || created });
          return;
        }
        // Load Razorpay Checkout script on demand; release hold if unavailable
        const rzpLoaded = await loadRazorpay();
        if (!rzpLoaded || typeof window === 'undefined' || !window.Razorpay) {
          await call('/api/payments/booking/failed', {
            method: 'POST',
            body: { bookingId: created.id, reason: 'Payment gateway not loaded' },
          }).catch(() => {});
          throw new Error('Payment gateway could not load. Please refresh and try again.');
        }
        await new Promise((resolve, reject) => {
          const rzp = new window.Razorpay({
            key: order.keyId,
            amount: order.amount,
            currency: order.currency || 'INR',
            order_id: order.razorpayOrderId,
            name: 'Paniquill Therapy',
            description: `${therapist.sessionMinutes || 50}-min session with ${therapist.name}`,
            prefill: { name: f.name || user.name, email: f.email || user.email, contact: f.phone || '' },
            handler: async (resp) => {
              try {
                const verified = await call('/api/payments/booking/verify', {
                  method: 'POST',
                  body: { bookingId: created.id, ...resp },
                });
                setState({ busy: false, error: '', done: verified.booking || created });
                resolve();
              } catch (err) { reject(err); }
            },
            modal: {
              ondismiss: async () => {
                await call('/api/payments/booking/failed', {
                  method: 'POST',
                  body: { bookingId: created.id, reason: 'Checkout dismissed' },
                }).catch(() => {});
                reject(new Error('Payment cancelled. Your slot has been released.'));
              },
            },
          });
          rzp.open();
        });
        return;
      }

      // Free 15-minute discovery call
      const r = await call('/api/bookings', {
        method: 'POST',
        body: {
          therapistSlug: therapist.slug,
          startsAt: slot,
          type: 'discovery',
          clientCategory: f.clientCategory || 'adult',
          customerPhone: f.phone || undefined,
        },
      });
      setState({ busy: false, error: '', done: r, paidRecovery: null });
      setTimeout(() => { router.push(`/account/orders?booked=${r.id}#sessions`); }, 1600);
    } catch (err) {
      if (err.code === 'PAID_SLOT_UNAVAILABLE' && err.data?.bookingId) {
        setState({
          busy: false,
          error: err.message,
          done: null,
          paidRecovery: { bookingId: err.data.bookingId, paymentRef: err.data.paymentRef || '' },
        });
        setSlot(null);
      } else {
        setState((s) => ({ ...s, busy: false, error: err.message, done: null }));
      }
    }
  };

  const start = (kind) => {
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/therapy/${therapist.slug}#book`)}`);
      return;
    }
    setF((x) => ({ ...x, name: x.name || user.name || '', email: x.email || user.email || '' }));
    setMode(kind);
    setTimeout(() => document.getElementById('bk-name')?.focus(), 50);
  };

  const isEligible = Boolean(eligibility?.eligibleForFullSession);

  return (
    <div className="booking">
      <div className="stack gap-16">
        <div className="card cal">
          <div className="row between">
            <div><b className="h4">{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><p className="small muted">Times shown in IST</p></div>
            <div className="row gap-8"><button className="cal-nav" onClick={() => shift(-1)} aria-label="Previous month"><Icon name="back" /></button><button className="cal-nav on" onClick={() => shift(1)} aria-label="Next month"><Icon name="arrow" /></button></div>
          </div>
          <div className="cal-grid" role="grid" aria-label="Choose a day">
            {WEEK.map((w, i) => <span key={i} className="cal-head">{w}</span>)}
            {cells.map((c, i) => c ? <button key={c} disabled={!open.has(c)} className={`${open.has(c) ? 'open' : ''} ${c === day ? 'on' : ''}`} onClick={() => { setDay(c); setSlot(null); }} aria-label={fmtDay(c + 'T12:00:00+05:30')}>{Number(c.slice(8))}</button> : <span key={'e' + i} />)}
          </div>
        </div>
        <div className="card stack gap-16">
          {day ? <>
            <b>Available on {fmtDay(day + 'T12:00:00+05:30').replace(',', '')}</b>
            <div className="wrap-row" role="group" aria-label="Choose a time">{daySlots.map((s) => <button key={s} className="pill" aria-pressed={s === slot} onClick={() => setSlot(s)}>{fmtTime(s)}</button>)}</div>
            {eligLoading ? (
              <CircleLoader size={18} inline label="Checking booking eligibility…" />
            ) : isEligible ? (
              <Link href={`/therapy/${therapist.slug}/book`} className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
                Book full session<Icon name="arrow" />
              </Link>
            ) : (
              <div className="stack gap-8">
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ alignSelf: 'flex-start' }}
                  disabled={!slot}
                  onClick={() => start('free')}
                >
                  {user ? 'Book free 15-min call' : 'Log in to book free 15-min call'}
                  <Icon name="arrow" />
                </button>
                <p className="small muted" style={{ margin: 0 }}>
                  New to {therapist.name}? Full sessions unlock automatically after your free 15-minute matching call.
                </p>
              </div>
            )}
          </> : <p className="soft">No open times in the next two weeks. Please check back soon, or <Link className="link" href="/contact">write to us</Link>.</p>}
        </div>
      </div>
      <form onSubmit={book} className="match-card">
        <span className="pill apricot" style={{ alignSelf: 'flex-start' }}>{mode === 'session' ? 'Full session' : 'Free'}</span>
        <h3>{mode === 'session' ? <>Book a <em>full session</em></> : <>15 minute <em>matching call</em></>}</h3>
        <p>{mode === 'session' ? `${therapist.sessionMinutes || 50} minutes by video with ${therapist.name}. Your private video link is sent immediately by email.` : `A short, no pressure video chat to see if you and ${therapist.name} feel like a good fit before booking a full session.`}</p>
        {!mode ? <>
          <ul>{['15 minutes, free', 'Private encrypted video room', 'No payment needed', 'Unlocks full sessions once completed'].map((x) => <li key={x}><Icon name="sparkle" />{x}</li>)}</ul>
          <button type="button" className="btn btn-dark" style={{ alignSelf: 'flex-start' }} onClick={() => start('free')}>
            {user ? 'Book matching call' : 'Log in to book call'}
            <Icon name="arrow" />
          </button>
        </> : <>
          <p className="small"><b>{slot ? `${fmtDay(slot)} at ${fmtTime(slot)}` : 'Pick a time on the left first.'}</b></p>
          <div className="grid g2" style={{ gap: 10 }}>
            <input id="bk-name" className="input" aria-label="Your name" placeholder="Your name" required value={f.name} onChange={set('name')} />
            <input className="input" aria-label="Email" type="email" placeholder="Email" required value={f.email} onChange={set('email')} />
          </div>
          <select className="input" aria-label="Client category" value={f.clientCategory || 'adult'} onChange={set('clientCategory')}>
            <option value="adult">Category: Adult</option>
            <option value="student">Category: Student</option>
            <option value="couple">Category: Couple</option>
          </select>
          <input className="input" aria-label="Phone (optional)" placeholder="WhatsApp / Phone (optional)" value={f.phone} onChange={set('phone')} />
          <textarea className="textarea" aria-label="Anything you would like them to know (optional)" placeholder="Anything you would like them to know (optional)" style={{ minHeight: 72 }} value={f.notes} onChange={set('notes')} />
          {state.paidRecovery && (
            <p className="small" role="status" style={{ background: 'rgba(242,206,158,0.16)', padding: '10px 12px', borderRadius: 12, color: 'var(--apricot)' }}>
              Payment received{state.paidRecovery.paymentRef ? ` (${state.paidRecovery.paymentRef})` : ''}. Pick any open time on the left to confirm at ₹0 extra charge.
            </p>
          )}
          {state.error && <p role="alert" style={{ color: 'var(--apricot)' }}>{state.error}</p>}
          <div className="wrap-row" style={{ gap: 16 }}>
            <button className="btn btn-dark" disabled={!slot || state.busy}>
              {state.busy ? 'Booking slot…' : state.paidRecovery ? 'Confirm new slot (₹0)' : 'Confirm this time'}
              <Icon name="arrow" />
            </button>
            <button type="button" className="link" style={{ background: 'none', border: 0, cursor: 'pointer', color: 'var(--plum-text)' }} onClick={() => setMode(null)}>Back</button>
          </div>
        </>}
      </form>
    </div>
  );
}

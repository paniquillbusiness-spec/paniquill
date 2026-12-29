'use client';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import Icon from '@/components/shared/Icon';
import { CircleLoader } from '@/components/shared/ui';
import { useAuth } from '@/components/shared/Providers';
import { call, rupees } from '@/lib/api';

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

const CATEGORY_LABELS = [
  { id: 'adult', label: 'Adult' },
  { id: 'student', label: 'Student' },
  { id: 'couple', label: 'Couple' },
];

function computeLocalPrice(basePaise, category, pricing) {
  const base = Math.max(0, Number(basePaise) || 0);
  if (!base) return { finalPaise: 0, pct: 0 };
  const pct =
    category === 'student'
      ? (pricing?.studentPct ?? -20)
      : category === 'couple'
        ? (pricing?.couplePct ?? 25)
        : (pricing?.adultPct ?? 0);
  return {
    finalPaise: Math.max(100, Math.round((base * (100 + pct)) / 100)),
    pct,
  };
}

function PaidBookingInner({ therapist, slots: initialSlots }) {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const invite = searchParams?.get('invite') || '';

  const [slots, setSlots] = useState(initialSlots || []);
  const open = useMemo(() => new Set(slots.map(dayKey)), [slots]);
  const first = slots[0] ? dayKey(slots[0]) : dayKey(new Date());
  const [month, setMonth] = useState(first.slice(0, 7));
  const [day, setDay] = useState(slots[0] ? first : null);
  const [slot, setSlot] = useState(null);

  const [eligLoading, setEligLoading] = useState(true);
  const [eligibility, setEligibility] = useState(null);
  const [category, setCategory] = useState('adult');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);
  busyRef.current = busy;

  const loginNext = `/therapy/${therapist.slug}/book${invite ? `?invite=${encodeURIComponent(invite)}` : ''}`;

  useEffect(() => {
    if (user?.prefs?.clientCategory) setCategory(user.prefs.clientCategory);
    if (user?.phone && !phone) setPhone(user.phone);
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (user === undefined) return;
    if (user === null) {
      setEligLoading(false);
      return;
    }
    let active = true;
    setEligLoading(true);
    const q = `/api/bookings/eligibility?therapistSlug=${encodeURIComponent(therapist.slug)}${invite ? `&invite=${encodeURIComponent(invite)}` : ''}`;
    call(q)
      .then((d) => { if (active) setEligibility(d); })
      .catch((e) => { if (active) setError(e.message || 'Could not verify booking eligibility.'); })
      .finally(() => { if (active) setEligLoading(false); });
    return () => { active = false; };
  }, [user, therapist.slug, invite]);

  const refreshSlots = useCallback(async () => {
    if (busyRef.current) return;
    try {
      const res = await fetch(`/api/sf/therapists/${encodeURIComponent(therapist.slug)}`, { cache: 'no-store' });
      if (!res.ok || busyRef.current) return;
      const d = await res.json();
      if (Array.isArray(d?.slots)) setSlots(d.slots);
    } catch { /* ignore */ }
  }, [therapist.slug]);

  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) refreshSlots(); }, 15000);
    return () => clearInterval(id);
  }, [refreshSlots]);

  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  const shift = (d) => { const t = new Date(Date.UTC(y, m - 1 + d, 1)); setMonth(t.toISOString().slice(0, 7)); };
  const daySlots = slots.filter((s) => dayKey(s) === day);

  const basePaise = eligibility?.baseFeePaise ?? therapist.checkoutPricePaise ?? 0;
  const pricing = eligibility?.pricing || { adultPct: 0, studentPct: -20, couplePct: 25 };
  const priceInfo = computeLocalPrice(basePaise, category, pricing);
  const initials = (therapist.name || 'PQ').split(/\s+/).filter(Boolean).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
  const durationMins = eligibility?.sessionMinutes || therapist.sessionMinutes || 50;

  async function handlePay(e) {
    e.preventDefault();
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(loginNext)}`);
      return;
    }
    if (!slot) return;
    setBusy(true);
    setError('');
    try {
      const created = await call('/api/bookings', {
        method: 'POST',
        body: {
          therapistSlug: therapist.slug,
          startsAt: slot,
          type: 'session',
          clientCategory: category,
          inviteToken: invite || undefined,
          customerPhone: phone || undefined,
        },
      });
      if (created.status === 'confirmed' || created.amountPaise === 0) {
        router.push(`/account/orders?booked=${created.id}#sessions`);
        return;
      }

      let order;
      try {
        order = await call('/api/payments/booking/create', {
          method: 'POST',
          body: { bookingId: created.id },
        });
      } catch (orderErr) {
        await call('/api/payments/booking/failed', {
          method: 'POST',
          body: { bookingId: created.id, reason: orderErr.message || 'Order creation failed' },
        }).catch(() => {});
        throw orderErr;
      }

      if (order.testMode) {
        await call('/api/payments/booking/verify', {
          method: 'POST',
          body: { bookingId: created.id, razorpay_order_id: order.razorpayOrderId, testMode: true },
        });
        router.push(`/account/orders?booked=${created.id}#sessions`);
        return;
      }

      const rzpLoaded = await loadRazorpay();
      if (!rzpLoaded || !window.Razorpay) {
        await call('/api/payments/booking/failed', {
          method: 'POST',
          body: { bookingId: created.id, reason: 'Payment gateway not loaded' },
        }).catch(() => {});
        throw new Error('Could not load Razorpay checkout. Please refresh and try again.');
      }

      await new Promise((resolve, reject) => {
        const rzp = new window.Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency || 'INR',
          order_id: order.razorpayOrderId,
          name: 'Paniquill Therapy',
          description: `${durationMins}-min ${category} session with ${therapist.name}`,
          prefill: { name: user?.name || '', email: user?.email || '', contact: phone || '' },
          theme: { color: '#24192a' },
          handler: async (resp) => {
            try {
              await call('/api/payments/booking/verify', {
                method: 'POST',
                body: { bookingId: created.id, ...resp },
              });
              router.push(`/account/orders?booked=${created.id}#sessions`);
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
    } catch (err) {
      setError(err.message || 'Could not complete booking.');
      setBusy(false);
    }
  }

  if (user === undefined || eligLoading) {
    return (
      <div className="wrap section" style={{ minHeight: 360, display: 'grid', placeItems: 'center' }}>
        <CircleLoader label="Loading your booking details…" />
      </div>
    );
  }

  if (user === null) {
    return (
      <div className="wrap section">
        <div className="card stack gap-16 center" style={{ maxWidth: 520, margin: '0 auto', padding: 36 }}>
          <p className="eyebrow">Secure session booking</p>
          <h2 className="h2">Sign in to book with {therapist.name}</h2>
          <p className="soft">Use your Paniquill account to select your slot and complete payment securely. You&apos;ll return right back to this page.</p>
          <Link href={`/login?next=${encodeURIComponent(loginNext)}`} className="btn btn-primary">
            Sign in &amp; Continue <Icon name="arrow" />
          </Link>
        </div>
      </div>
    );
  }

  if (!eligibility?.eligibleForFullSession) {
    return (
      <div className="wrap section">
        <div className="card stack gap-16 center" style={{ maxWidth: 560, margin: '0 auto', padding: 36 }}>
          <span className="pill apricot">Step 1 required</span>
          <h2 className="h2">Start with a free 15-minute call first</h2>
          <p className="soft">
            Before booking a full paid session with <strong>{therapist.name}</strong>, please complete a complimentary 15-minute matching call so both of you feel comfortable moving forward.
          </p>
          <div className="wrap-row" style={{ justifyContent: 'center', gap: 12 }}>
            <Link href={`/therapy/${therapist.slug}#book`} className="btn btn-primary">
              Book free 15-min call <Icon name="arrow" />
            </Link>
            <Link href="/therapy" className="btn btn-secondary">Browse therapists</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handlePay} className="booking">
      <div className="stack gap-16">
        <div className="card row gap-16" style={{ padding: 20, alignItems: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, overflow: 'hidden', position: 'relative', flexShrink: 0, background: 'var(--apricot)', display: 'grid', placeItems: 'center' }}>
            {therapist.photo ? (
              <Image src={therapist.photo} alt={therapist.name} fill sizes="64px" style={{ objectFit: 'cover' }} />
            ) : (
              <strong style={{ fontFamily: 'var(--serif)', fontSize: 22 }}>{initials}</strong>
            )}
          </div>
          <div className="stack gap-4">
            <h2 className="h3" style={{ margin: 0 }}>{therapist.name}</h2>
            <p className="small muted" style={{ margin: 0 }}>
              {[therapist.qualification, `${durationMins} min`, therapist.sessionMode].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>

        <div className="card cal">
          <div className="row between">
            <div><b className="h4">{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><p className="small muted">Times shown in IST</p></div>
            <div className="row gap-8">
              <button type="button" className="cal-nav" onClick={() => shift(-1)} aria-label="Previous month"><Icon name="back" /></button>
              <button type="button" className="cal-nav on" onClick={() => shift(1)} aria-label="Next month"><Icon name="arrow" /></button>
            </div>
          </div>
          <div className="cal-grid" role="grid" aria-label="Choose a day">
            {WEEK.map((w, i) => <span key={i} className="cal-head">{w}</span>)}
            {cells.map((c, i) => c ? <button type="button" key={c} disabled={!open.has(c)} className={`${open.has(c) ? 'open' : ''} ${c === day ? 'on' : ''}`} onClick={() => { setDay(c); setSlot(null); }}>{Number(c.slice(8))}</button> : <span key={'e' + i} />)}
          </div>
        </div>

        <div className="card stack gap-12">
          {day ? (
            <>
              <b>Available on {fmtDay(day + 'T12:00:00+05:30').replace(',', '')}</b>
              <div className="wrap-row" role="group" aria-label="Choose a time">
                {daySlots.map((s) => (
                  <button type="button" key={s} className="pill" aria-pressed={s === slot} onClick={() => setSlot(s)}>
                    {fmtTime(s)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="soft">No open times available right now. Please check back shortly.</p>
          )}
        </div>
      </div>

      <aside className="match-card">
        <span className="pill apricot" style={{ alignSelf: 'flex-start' }}>Full Session Checkout</span>
        <h3>Confirm &amp; <em>pay securely</em></h3>

        <div className="stack gap-8">
          <span className="small" style={{ fontWeight: 600 }}>Who is this session for?</span>
          <div className="wrap-row" style={{ gap: 8 }}>
            {CATEGORY_LABELS.map((cat) => {
              const info = computeLocalPrice(basePaise, cat.id, pricing);
              return (
                <button
                  key={cat.id}
                  type="button"
                  className="pill"
                  aria-pressed={category === cat.id}
                  onClick={() => setCategory(cat.id)}
                  style={category === cat.id ? { background: 'var(--apricot)', color: '#1b1322', borderColor: 'var(--apricot)' } : { background: 'rgba(255,255,255,0.08)', color: '#fff', borderColor: 'rgba(255,255,255,0.2)' }}
                >
                  {cat.label}
                  {info.pct !== 0 && ` (${info.pct > 0 ? '+' : ''}${info.pct}%)`}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ background: 'rgba(255,255,255,0.07)', borderRadius: 14, padding: 14, fontSize: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="row between"><span>Selected slot</span><strong>{slot ? `${fmtDay(slot)}, ${fmtTime(slot)}` : 'Pick a slot'}</strong></div>
          <div className="row between"><span>Base fee</span><span>{basePaise > 0 ? rupees(basePaise) : 'Not set'}</span></div>
          {basePaise > 0 && priceInfo.pct !== 0 && (
            <div className="row between"><span>{category.charAt(0).toUpperCase() + category.slice(1)} adjustment</span><span>{priceInfo.pct > 0 ? '+' : ''}{priceInfo.pct}%</span></div>
          )}
          <div className="row between" style={{ borderTop: '1px solid rgba(255,255,255,0.16)', paddingTop: 8, fontSize: 16 }}>
            <strong>Total payable</strong>
            <strong>{basePaise > 0 ? rupees(priceInfo.finalPaise) : '—'}</strong>
          </div>
        </div>

        <input
          className="input"
          aria-label="WhatsApp / Phone (optional)"
          placeholder="WhatsApp / Phone (optional)"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />

        {basePaise <= 0 && (
          <p role="alert" style={{ color: 'var(--apricot)', margin: 0, fontSize: 14 }}>
            This therapist&apos;s session fee is not configured yet. Please contact support@paniquill.com.
          </p>
        )}
        {error && <p role="alert" style={{ color: 'var(--apricot)', margin: 0 }}>{error}</p>}

        <button type="submit" className="btn btn-dark" disabled={!slot || busy || basePaise <= 0}>
          {busy ? 'Opening payment…' : basePaise > 0 ? `Pay ${rupees(priceInfo.finalPaise)} & Book` : 'Fee Not Configured'}
          <Icon name="arrow" />
        </button>
        <p className="small" style={{ opacity: 0.78, margin: 0 }}>
          Redirected to My Sessions right after payment with your private video room link.
        </p>
      </aside>
    </form>
  );
}

export default function PaidBookingPage({ therapist, slots }) {
  return (
    <Suspense fallback={<div className="wrap section" style={{ display: 'grid', placeItems: 'center' }}><CircleLoader label="Loading checkout…" /></div>}>
      <PaidBookingInner therapist={therapist} slots={slots} />
    </Suspense>
  );
}

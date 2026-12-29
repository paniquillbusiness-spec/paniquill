'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import AccountShell, { AccHead } from '@/components/account/AccountShell';
import Icon from '@/components/shared/Icon';
import { CircleLoader } from '@/components/shared/ui';
import { call, rupees } from '@/lib/api';

const fmtIst = (d) =>
  d
    ? new Date(d).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '—';

const istDayKey = (iso) => new Date(new Date(iso).getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
const fmtDayLabel = (d) => new Date(`${d}T12:00:00+05:30`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const fmtTimeOnly = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

function SessionDetailBody() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Inline reschedule state
  const [reschedOpen, setReschedOpen] = useState(false);
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [pickedDay, setPickedDay] = useState('');
  const [pickedSlot, setPickedSlot] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const res = await call(`/api/bookings/${id}/detail`);
      setData(res);
    } catch (e) {
      setError(e.message || 'Could not load session details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function toggleReschedule() {
    if (reschedOpen) { setReschedOpen(false); return; }
    setReschedOpen(true);
    setPickedSlot('');
    setSlots([]);
    const slug = data?.therapist?.slug;
    if (!slug) return;
    setSlotsLoading(true);
    try {
      const d = await call(`/therapists/${slug}`);
      const list = Array.isArray(d?.slots) ? d.slots : [];
      setSlots(list);
      if (list.length) setPickedDay(istDayKey(list[0]));
    } catch (e) {
      setError(e.message || 'Could not load available slots.');
    } finally {
      setSlotsLoading(false);
    }
  }

  async function confirmReschedule() {
    if (!pickedSlot) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await call(`/bookings/${id}/reschedule`, {
        method: 'POST',
        body: { newStartsAt: pickedSlot },
      });
      setReschedOpen(false);
      setNotice(res.message || 'Session rescheduled! Both you and your therapist have been notified.');
      await loadDetail();
    } catch (e) {
      setError(e.message || 'Could not reschedule session.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <CircleLoader label="Loading complete session details…" />;
  if (error && !data) {
    return (
      <div className="card stack gap-12" style={{ padding: 28 }}>
        <p className="err" role="alert">{error}</p>
        <div><Link href="/account/orders#sessions" className="btn btn-secondary btn-sm">← Back to My Sessions</Link></div>
      </div>
    );
  }

  const { booking, therapist, paymentAttempts = [], events = [], canReschedule, sessionCode } = data || {};
  const st = String(booking?.status || '').toLowerCase();
  const tone = st === 'confirmed' || st === 'completed' ? 'sage' : st === 'cancelled' ? 'rose' : 'apricot';
  const initials = (therapist?.name || 'PQ').split(/\s+/).filter(Boolean).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
  const uniqueDays = [...new Set(slots.map(istDayKey))];
  const dayTimes = slots.filter((s) => istDayKey(s) === pickedDay);

  return (
    <div className="stack gap-20">
      <div className="row between" style={{ flexWrap: 'wrap', gap: 12 }}>
        <AccHead title="Session" it={sessionCode || 'details.'} sub="Complete therapy, timing, payment, and audit details." />
        <Link href="/account/orders#sessions" className="btn btn-secondary btn-sm">← Back to Orders &amp; Sessions</Link>
      </div>

      {notice && <div className="card" style={{ padding: 14, background: 'var(--sage)', borderColor: 'transparent' }}>{notice}</div>}
      {error && <div className="card" style={{ padding: 14, background: '#fef2f2', color: '#b91c1c' }}>{error}</div>}

      {/* Actions Banner */}
      <div className="card row between" style={{ padding: 22, flexWrap: 'wrap', gap: 14 }}>
        <div className="row gap-12" style={{ alignItems: 'center' }}>
          <span className={`pill ${tone}`} style={{ textTransform: 'capitalize' }}>
            {st === 'paid_needs_reschedule' ? 'Reschedule Unlocked' : st}
          </span>
          <span className="small muted">{fmtIst(booking?.startsAt)} IST</span>
        </div>
        <div className="wrap-row" style={{ gap: 10 }}>
          {st !== 'cancelled' && st !== 'completed' && (
            <Link href={`/session/${booking.id}`} className="btn btn-primary btn-sm">
              Join video session <Icon name="arrow" />
            </Link>
          )}
          {canReschedule && st !== 'cancelled' && st !== 'completed' && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={toggleReschedule}>
              {reschedOpen ? 'Close slots' : 'Reschedule slot'}
            </button>
          )}
        </div>
      </div>

      {/* Inline Reschedule Panel */}
      {reschedOpen && (
        <div className="card stack gap-12" style={{ padding: 22 }}>
          <b className="small">Choose a new available date &amp; time (IST):</b>
          {slotsLoading ? (
            <CircleLoader size={20} inline label="Loading available slots…" />
          ) : !slots.length ? (
            <p className="small muted">No open slots available right now.</p>
          ) : (
            <>
              <div className="wrap-row" style={{ gap: 8 }}>
                {uniqueDays.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className="pill"
                    aria-pressed={pickedDay === d}
                    onClick={() => { setPickedDay(d); setPickedSlot(''); }}
                  >
                    {fmtDayLabel(d)}
                  </button>
                ))}
              </div>
              {pickedDay && (
                <div className="wrap-row" style={{ gap: 8 }}>
                  {dayTimes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className="pill"
                      aria-pressed={pickedSlot === s}
                      onClick={() => setPickedSlot(s)}
                    >
                      {fmtTimeOnly(s)}
                    </button>
                  ))}
                </div>
              )}
              <div>
                <button type="button" className="btn btn-primary btn-sm" disabled={!pickedSlot || busy} onClick={confirmReschedule}>
                  {busy ? 'Updating…' : 'Confirm new time'}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Details Grid */}
      <div className="grid g2" style={{ gap: 16 }}>
        {/* Therapist Card */}
        <div className="card stack gap-12" style={{ padding: 22 }}>
          <p className="eyebrow" style={{ margin: 0 }}>Therapist details</p>
          <div className="row gap-14" style={{ alignItems: 'center' }}>
            <div style={{ width: 56, height: 56, borderRadius: 14, overflow: 'hidden', position: 'relative', flexShrink: 0, background: 'var(--apricot)', display: 'grid', placeItems: 'center' }}>
              {therapist?.photoUrl ? (
                <Image src={therapist.photoUrl} alt={therapist.name} fill sizes="56px" style={{ objectFit: 'cover' }} />
              ) : (
                <strong style={{ fontFamily: 'var(--serif)', fontSize: 19 }}>{initials}</strong>
              )}
            </div>
            <div>
              <strong style={{ fontSize: 18, fontFamily: 'var(--serif)' }}>{therapist?.name || 'Therapist'}</strong>
              {(therapist?.credentials || therapist?.qualifications) && (
                <div className="small muted">{therapist.credentials || therapist.qualifications}</div>
              )}
            </div>
          </div>
          <div className="small stack gap-4">
            {therapist?.sessionMode && <div><strong>Mode:</strong> {therapist.sessionMode}</div>}
            <div><strong>Duration:</strong> {booking?.type === 'discovery' ? '15 min (Matching Call)' : `${therapist?.sessionMinutes || 50} min`}</div>
            {therapist?.slug && <Link href={`/therapy/${therapist.slug}`} className="link small">View therapist profile <Icon name="arrow" size={14} /></Link>}
          </div>
        </div>

        {/* Timing & Booking Card */}
        <div className="card stack gap-10" style={{ padding: 22 }}>
          <p className="eyebrow" style={{ margin: 0 }}>Slot &amp; timing</p>
          <div className="small stack gap-6">
            <div><strong>Session ID:</strong> <code>{sessionCode}</code></div>
            <div><strong>Start:</strong> {fmtIst(booking?.startsAt)} IST</div>
            <div><strong>End:</strong> {fmtIst(booking?.endsAt)} IST</div>
            <div><strong>Type:</strong> {booking?.type === 'discovery' ? 'Free 15-min Matching Call' : 'Full Paid Session'}</div>
            <div><strong>Client Category:</strong> <span style={{ textTransform: 'capitalize' }}>{booking?.clientCategory || 'adult'}</span></div>
            <div><strong>Reschedules:</strong> {booking?.rescheduleCount || 0}</div>
          </div>
        </div>

        {/* Payment Details */}
        <div className="card stack gap-10" style={{ padding: 22, gridColumn: '1 / -1' }}>
          <p className="eyebrow" style={{ margin: 0 }}>Payment details</p>
          <div className="grid g3 small" style={{ gap: 10 }}>
            <div><strong>Total Amount:</strong> {booking?.amountPaise ? rupees(booking.amountPaise) : 'Free (₹0)'}</div>
            <div><strong>Payment Ref:</strong> <code>{booking?.paymentRef || '—'}</code></div>
            <div><strong>Order Ref:</strong> <code>{booking?.gatewayOrderId || '—'}</code></div>
            <div><strong>Paid At:</strong> {fmtIst(booking?.paidAt)}</div>
            <div><strong>Room Link:</strong> {st !== 'cancelled' && st !== 'completed' ? <Link href={`/session/${booking.id}`} className="link">/session/{String(booking.id).slice(0, 8)}…</Link> : 'Closed'}</div>
          </div>
          {paymentAttempts.length > 0 && (
            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 10, marginTop: 4 }} className="stack gap-6 small">
              <strong>Payment Transactions ({paymentAttempts.length})</strong>
              {paymentAttempts.map((pa) => (
                <div key={pa.id} className="row between" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <span>{String(pa.kind || 'payment').replace(/_/g, ' ')} · <code>{pa.gatewayPaymentId || pa.gatewayOrderId || '—'}</code></span>
                  <span><strong>{rupees(pa.amountPaise)}</strong> ({pa.status})</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Complete Session & Reschedule History */}
        <div className="card stack gap-10" style={{ padding: 22, gridColumn: '1 / -1' }}>
          <p className="eyebrow" style={{ margin: 0 }}>Session &amp; reschedule history</p>
          {events.length === 0 ? (
            <p className="small muted" style={{ margin: 0 }}>Created on {fmtIst(booking?.createdAt)} IST. Any reschedules, room joins, extensions, or updates appear here automatically.</p>
          ) : (
            <ol style={{ listStyle: 'none', margin: 0, padding: '0 0 0 14px', borderLeft: '2px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {events.map((ev) => (
                <li key={ev.id} className="small">
                  <div className="row between" style={{ gap: 8 }}>
                    <strong>{String(ev.eventType || '').replace(/_/g, ' ')}</strong>
                    <span className="muted">{fmtIst(ev.createdAt)} IST</span>
                  </div>
                  <div>{ev.summary}</div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SessionDetailPage() {
  return (
    <AccountShell>
      <SessionDetailBody />
    </AccountShell>
  );
}

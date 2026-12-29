'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { Btn, CircleLoader } from '@/components/shared/ui';
import { useApi } from '@/lib/useApi';
import { call, rupees } from '@/lib/api';
import { AccHead, fmtDate } from './AccountShell';

const STATUS = {
  pending: ['Waiting for payment', 'rose'],
  paid: ['Confirmed', 'apricot'],
  packed: ['Packed', 'apricot'],
  shipped: ['On its way', 'apricot'],
  delivered: ['Delivered', 'sage'],
  failed: ['Payment failed', 'rose'],
  cancelled: ['Cancelled', 'rose'],
  refunded: ['Refunded', 'sage'],
};

const TZ = { timeZone: 'Asia/Kolkata' };
const fmtSlot = (d) =>
  new Date(d).toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    ...TZ,
  });

function OrdersInner() {
  const searchParams = useSearchParams();
  const bookedId = searchParams?.get('booked') || '';
  const { data, loading } = useApi('/my/orders');
  const { data: sessionsData, loading: sessLoading, reload: reloadSessions } = useApi('/bookings/mine');
  const prods = useApi('/products').data?.products || [];
  const img = Object.fromEntries(prods.map((p) => [p.slug, p.image || p.images?.[0]]));
  const orders = data?.orders || [];
  const sessions = Array.isArray(sessionsData) ? sessionsData : sessionsData?.bookings || [];

  // Inline reschedule state
  const [reschedId, setReschedId] = useState(null);
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [pickedDay, setPickedDay] = useState('');
  const [pickedSlot, setPickedSlot] = useState('');
  const [rsBusy, setRsBusy] = useState(false);
  const [joiningId, setJoiningId] = useState('');
  const [rsMsg, setRsMsg] = useState({ id: null, ok: '', err: '' });

  const istDayKey = (iso) => new Date(new Date(iso).getTime() + 5.5 * 3600000).toISOString().slice(0, 10);
  const fmtDayLabel = (d) => new Date(`${d}T12:00:00+05:30`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  const fmtTimeOnly = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

  function handleJoinSession(b) {
    window.location.href = `/session/${b.id}`;
  }

  async function openReschedule(booking) {
    setRsMsg({ id: booking.id, ok: '', err: '' });
    if (reschedId === booking.id) {
      setReschedId(null);
      return;
    }
    setReschedId(booking.id);
    setPickedSlot('');
    setPickedDay('');
    setSlots([]);
    const slug = booking.therapist?.slug;
    if (!slug) {
      setRsMsg({ id: booking.id, ok: '', err: 'Therapist availability is unavailable.' });
      return;
    }
    setSlotsLoading(true);
    try {
      const d = await call(`/therapists/${slug}`);
      const list = Array.isArray(d?.slots) ? d.slots : [];
      setSlots(list);
      if (list.length) setPickedDay(istDayKey(list[0]));
    } catch (e) {
      setRsMsg({ id: booking.id, ok: '', err: e.message || 'Could not load open slots.' });
    } finally {
      setSlotsLoading(false);
    }
  }

  async function confirmReschedule(bookingId) {
    if (!pickedSlot) return;
    setRsBusy(true);
    setRsMsg({ id: bookingId, ok: '', err: '' });
    try {
      const res = await call(`/bookings/${bookingId}/reschedule`, {
        method: 'POST',
        body: { newStartsAt: pickedSlot },
      });
      setReschedId(null);
      setRsMsg({ id: bookingId, ok: res.message || 'Session rescheduled!', err: '' });
      reloadSessions();
    } catch (e) {
      setRsMsg({ id: bookingId, ok: '', err: e.message || 'Could not reschedule session.' });
    } finally {
      setRsBusy(false);
    }
  }

  return (
    <div className="stack gap-24">
      <AccHead title="My" it="orders & sessions." sub="Track orders, join therapy video calls, or reschedule." />
      {bookedId && (
        <div className="card row between" role="status" style={{ padding: '16px 20px', background: 'var(--sage)', borderColor: 'transparent', flexWrap: 'wrap', gap: 12 }}>
          <span><strong>Session booked!</strong> Your booking is confirmed and ready below.</span>
          <Link href={`/account/sessions/${bookedId}`} className="btn btn-primary btn-sm">
            View Complete Details <Icon name="arrow" />
          </Link>
        </div>
      )}
      {loading ? (
        <CircleLoader label="Loading orders…" />
      ) : !orders.length ? (
        <div className="no-orders">
          <img src="/img/cozy/illoQuillBook.png" alt="" width="90" height="90" />
          <h2 className="h2">No orders <em className="it">yet.</em></h2>
          <p className="soft max-560">When you order the journal or a Care in a Box, it will appear here so you can track it.</p>
          <div className="wrap-row" style={{ justifyContent: 'center', gap: 12 }}>
            <Btn href="/shop">Visit the shop</Btn>
            <Btn href="/shop" kind="secondary" arrow={false}>Send a gift</Btn>
          </div>
        </div>
      ) : (
        orders.map((o) => {
          const [label, tone] = STATUS[o.status] || [o.status, 'sage'];
          return (
            <div key={o.id} className="card stack gap-16" style={{ padding: 28 }}>
              <div className="row between" style={{ alignItems: 'flex-start' }}>
                <div>
                  <h2 className="h4" style={{ fontFamily: 'var(--serif)', fontWeight: 500, fontSize: 24 }}>
                    Order #PQ{String(o.number).padStart(4, '0')}
                  </h2>
                  <p className="small muted">Placed {fmtDate(o.created_at)}</p>
                </div>
                <span className={`pill ${tone}`}>{label}</span>
              </div>
              <div className="row gap-12" style={{ paddingBottom: 16, borderBottom: '1px solid var(--line)' }}>
                {o.items.slice(0, 3).map((i) => (
                  <div key={i.slug} className="photo" style={{ width: 66, height: 66, flex: 'none', borderRadius: 12 }}>
                    {img[i.slug] && <Image src={img[i.slug]} alt="" fill sizes="66px" style={{ objectFit: 'cover' }} />}
                  </div>
                ))}
                <span style={{ flex: 1 }}>{o.items.map((i) => i.name).join(', ')}</span>
                <b className="h4" style={{ fontFamily: 'var(--serif)' }}>{rupees(o.total_paise)}</b>
              </div>
              <div className="wrap-row" style={{ gap: 16, alignItems: 'center' }}>
                {o.status === 'delivered' ? (
                  <Btn href={`/shop/${o.items[0]?.slug || ''}`} kind="secondary" arrow={false}>Buy again</Btn>
                ) : (
                  <Btn href={`/order/${o.id}`}>Track order</Btn>
                )}
                <Link href={`/order/${o.id}`} className="link small">View order <Icon name="arrow" size={14} /></Link>
              </div>
            </div>
          );
        })
      )}

      {/* Therapy Sessions Section */}
      <div id="sessions" className="stack gap-16" style={{ marginTop: 16 }}>
        <div className="row between" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 className="h2" style={{ fontSize: 32 }}>My therapy <em className="it">sessions.</em></h2>
            <p className="small soft">Join your video room or reschedule any uncompleted session to an available time of your choice.</p>
          </div>
          <Link href="/therapy" className="btn btn-secondary btn-sm">Book a session</Link>
        </div>

        {sessLoading ? (
          <CircleLoader label="Loading therapy sessions…" />
        ) : !sessions.length ? (
          <div className="card stack gap-12" style={{ padding: 28 }}>
            <p className="soft">No therapy sessions booked yet. Your first 15-minute matching call is complimentary.</p>
            <div><Btn href="/therapy/match" kind="secondary">Find my therapist</Btn></div>
          </div>
        ) : (
          sessions.map((b) => {
            const st = String(b.status || '').toLowerCase();
            const tone = st === 'confirmed' ? 'sage' : st === 'cancelled' ? 'rose' : 'apricot';
            const isOpen = reschedId === b.id;
            return (
              <div key={b.id} className="card stack gap-12" style={{ padding: 24 }}>
                <div className="row between" style={{ flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <Link href={`/account/sessions/${b.id}`} className="h4" style={{ fontFamily: 'var(--serif)', fontWeight: 500, fontSize: 22, textDecoration: 'none', color: 'var(--ink)' }}>
                      {b.therapist?.name || 'Therapy Session'}
                    </Link>
                    <p className="small muted">{fmtSlot(b.startsAt)} IST · {b.type === 'discovery' ? '15 min matching call' : `${b.therapist?.sessionMinutes || 50} min session`}</p>
                  </div>
                  <span className={`pill ${tone}`} style={{ textTransform: 'capitalize' }}>
                    {st === 'paid_needs_reschedule' ? 'Reschedule Unlocked' : st}
                  </span>
                </div>

                {rsMsg.id === b.id && rsMsg.ok && <p className="ok-msg" role="status">{rsMsg.ok}</p>}
                {rsMsg.id === b.id && rsMsg.err && <p className="err" role="alert">{rsMsg.err}</p>}

                <div className="wrap-row" style={{ gap: 12 }}>
                  {st !== 'cancelled' && st !== 'completed' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={joiningId === b.id}
                      onClick={() => handleJoinSession(b)}
                    >
                      {joiningId === b.id ? 'Opening room…' : 'Join video session'} <Icon name="arrow" />
                    </button>
                  )}
                  {b.canReschedule && st !== 'cancelled' && st !== 'completed' && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openReschedule(b)}>
                      {isOpen ? 'Close slots' : 'Reschedule'}
                    </button>
                  )}
                  <Link href={`/account/sessions/${b.id}`} className="link small" style={{ alignSelf: 'center' }}>
                    View full details <Icon name="arrow" size={14} />
                  </Link>
                </div>

                {isOpen && (() => {
                  const uniqueDays = [...new Set(slots.map(istDayKey))];
                  const dayTimes = slots.filter((s) => istDayKey(s) === pickedDay);
                  return (
                    <div className="stack gap-12" style={{ borderTop: '1px solid var(--line)', paddingTop: 14, marginTop: 4 }}>
                      <span className="small">Choose your preferred date &amp; time (IST):</span>
                      {slotsLoading ? (
                        <CircleLoader size={20} inline label="Loading available slots…" />
                      ) : !slots.length ? (
                        <p className="small muted">No open slots available right now. Please check back soon or contact support.</p>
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
                        </>
                      )}
                      <div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={!pickedSlot || rsBusy}
                          onClick={() => confirmReschedule(b.id)}
                        >
                          {rsBusy ? 'Updating…' : 'Confirm new time'}
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function Orders() {
  return (
    <Suspense fallback={<CircleLoader label="Loading orders & sessions…" />}>
      <OrdersInner />
    </Suspense>
  );
}

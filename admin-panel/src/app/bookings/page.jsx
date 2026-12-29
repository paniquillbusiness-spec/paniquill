'use client';
import { useState, useEffect, useMemo } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';

const STATUS_TABS = ['ALL', 'CONFIRMED', 'COMPLETED', 'PENDING', 'CANCELLED'];

function fmtIst(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function rupees(paise) {
  return '₹' + ((paise || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export default function AdminBookingsPage() {
  const { token } = useAdminAuth();
  const [activeTab, setActiveTab] = useState('ALL');
  const [searchQ, setSearchQ] = useState('');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Complete booking detail modal + Reschedule picker
  const [selected, setSelected] = useState(null);
  const [newLink, setNewLink] = useState('');
  const [editingLink, setEditingLink] = useState(false);
  const [reschedOpen, setReschedOpen] = useState(false);
  const [availDays, setAvailDays] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [pickedSlot, setPickedSlot] = useState('');
  const [customDate, setCustomDate] = useState('');
  const [customTime, setCustomTime] = useState('');
  const [isCustomSlot, setIsCustomSlot] = useState(false);
  const [busy, setBusy] = useState(false);
  const [historyEvents, setHistoryEvents] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 4000);
    return () => clearTimeout(t);
  }, [message]);

  useEffect(() => {
    if (token) fetchBookings();
  }, [activeTab, token]);

  async function fetchBookings() {
    try {
      setLoading(true);
      setError('');
      const url = activeTab === 'ALL' ? '/api/bookings?limit=200' : `/api/bookings?status=${activeTab}&limit=200`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load bookings'));
      const data = await res.json();
      const list = data.items || [];
      setBookings(list);
      if (selected) {
        const fresh = list.find((x) => x.id === selected.id);
        if (fresh) setSelected(fresh);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const visibleBookings = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return bookings;
    return bookings.filter((b) =>
      `${b.sessionCode || ''} ${b.id} ${b.user?.name || ''} ${b.user?.email || ''} ${b.therapist?.name || ''} ${b.paymentRef || ''} ${b.payoutUtr || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [bookings, searchQ]);

  async function openDetail(b) {
    setSelected(b);
    setNewLink(b.meetingLink || '');
    setEditingLink(false);
    setReschedOpen(false);
    setAvailDays([]);
    setPickedSlot('');
    setHistoryEvents([]);
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/bookings/${b.id}/history`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setHistoryEvents(Array.isArray(data.events) ? data.events : []);
      }
    } catch { /* ignore */ } finally {
      setHistoryLoading(false);
    }
  }

  async function openReschedulePicker(b) {
    if (reschedOpen) { setReschedOpen(false); return; }
    setReschedOpen(true);
    setPickedSlot('');
    setCustomDate(new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10));
    setCustomTime('');
    setIsCustomSlot(false);
    setLoadingSlots(true);
    setError('');
    try {
      const slug = b.therapist?.slug;
      if (!slug) throw new Error('Therapist slug not available for this booking.');
      const res = await fetch(`/api/therapists/${encodeURIComponent(slug)}/slots?type=${b.type === 'discovery' ? 'discovery' : 'session'}`);
      if (!res.ok) throw new Error('Could not load therapist available slots.');
      const data = await res.json();
      setAvailDays(Array.isArray(data.days) ? data.days : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingSlots(false);
    }
  }

  async function handleConfirmReschedule() {
    if (!selected || !pickedSlot) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/bookings/${selected.id}/reschedule`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ newStartsAt: pickedSlot, customTime: isCustomSlot }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not reschedule session'));
      const data = await res.json();
      setMessage(data.message || 'Session rescheduled and notifications sent!');
      setReschedOpen(false);
      setPickedSlot('');
      await fetchBookings();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateLink(e) {
    e.preventDefault();
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/bookings/${selected.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ meetingLink: newLink.trim() }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to update video link'));
      setMessage('Session video link updated.');
      setEditingLink(false);
      await fetchBookings();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkCompleted(b) {
    if (!confirm(`Mark ${b.sessionCode} as COMPLETED?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/bookings/${b.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: 'completed' }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to update status'));
      setMessage(`Session ${b.sessionCode} marked as completed.`);
      await fetchBookings();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleChangeStatus(b, nextStatus, label) {
    if (!confirm(`Change ${b.sessionCode} status to "${label}"?`)) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/bookings/${b.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to update booking status'));
      setMessage(`Booking ${b.sessionCode} updated to ${label}.`);
      await fetchBookings();
      openDetail({ ...b, status: nextStatus });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel(b) {
    if (!confirm(`Cancel booking ${b.sessionCode} for ${b.user?.name || 'Customer'}?`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/bookings/${b.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason: 'Cancelled by Admin' }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to cancel booking'));
      setMessage(`Booking ${b.sessionCode} cancelled.`);
      await fetchBookings();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-page stack">
      <div className="adm-head">
        <div>
          <h2>Therapy Bookings &amp; Sessions</h2>
          <p className="muted">
            Search any booking by Session ID, client, or therapist. Click a row to view complete payment, timing, attendance, and payout details.
          </p>
        </div>
      </div>

      {message && <div className="alert-ok" role="status">{message}</div>}
      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}

      {/* Tabs + Search Bar */}
      <div className="bk-toolbar">
        <div className="adm-nav" style={{ margin: 0 }}>
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              className={`btn btn--sm ${activeTab === tab ? '' : 'btn--ghost'}`}
              style={{ borderRadius: 999, minHeight: 36 }}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
        <input
          type="search"
          data-no-dirty="true"
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          placeholder="Search Session ID (PQ-SES-…), client, therapist, payment ref…"
          className="bk-search"
        />
      </div>

      {/* Clean Compact Table */}
      <div className="card card--white" style={{ padding: 18 }}>
        <div className="table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Session ID</th>
                <th>Scheduled (IST)</th>
                <th>Client</th>
                <th>Therapist</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="center muted">Loading bookings…</td></tr>
              ) : visibleBookings.length === 0 ? (
                <tr><td colSpan={6} className="center muted">No bookings match your search.</td></tr>
              ) : (
                visibleBookings.map((b) => {
                  const st = String(b.status || '').toLowerCase();
                  return (
                    <tr key={b.id} className="bk-row" onClick={() => openDetail(b)}>
                      <td>
                        <strong style={{ fontFamily: 'monospace', color: 'var(--terracotta)' }}>
                          {b.sessionCode || `PQ-SES-${String(b.id).slice(0, 6).toUpperCase()}`}
                        </strong>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{fmtIst(b.startsAt)}</td>
                      <td><strong>{b.user?.name || 'Client'}</strong></td>
                      <td>{b.therapist?.name || 'Therapist'}</td>
                      <td>
                        <span className={`pill pill--${st}`}>{st.replace(/_/g, ' ')}</span>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="btn btn--sm btn--ghost" onClick={() => openDetail(b)}>
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Complete Booking Detail Modal */}
      {selected && (
        <div className="modal-bg" onClick={() => !busy && setSelected(null)}>
          <div className="card card--white stack modal-detail" onClick={(e) => e.stopPropagation()}>
            <div className="md-head">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontFamily: 'monospace' }}>{selected.sessionCode}</h3>
                  <span className={`pill pill--${String(selected.status || '').toLowerCase()}`}>
                    {String(selected.status || '').replace(/_/g, ' ')}
                  </span>
                  <span className="pill">{selected.type === 'discovery' ? 'Discovery (15m)' : 'Paid Session (50m)'}</span>
                </div>
                <p className="muted small" style={{ margin: '4px 0 0', fontFamily: 'monospace' }}>
                  Booking UUID: {selected.id}
                </p>
              </div>
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setSelected(null)}>✕ Close</button>
            </div>

            <div className="md-grid">
              <div className="md-box">
                <span className="md-eyebrow">PARTICIPANTS</span>
                <div><strong>Client:</strong> {selected.user?.name || 'Client'}</div>
                <div className="muted small">{selected.user?.email || '—'}{selected.customerPhone ? ` · ${selected.customerPhone}` : ''}</div>
                <div style={{ marginTop: 8 }}><strong>Therapist:</strong> {selected.therapist?.name || '—'}</div>
                <div className="muted small">{selected.therapist?.credentials || ''}</div>
              </div>

              <div className="md-box">
                <span className="md-eyebrow">SCHEDULE &amp; TIMING (IST)</span>
                <div><strong>Start:</strong> {fmtIst(selected.startsAt)}</div>
                <div><strong>End:</strong> {fmtIst(selected.endsAt)}</div>
                <div><strong>Therapist Joined:</strong> {fmtIst(selected.therapistJoinedAt)}</div>
                <div><strong>Customer Joined:</strong> {fmtIst(selected.customerJoinedAt)}</div>
                <div><strong>Session Ended:</strong> {fmtIst(selected.sessionEndedAt)}</div>
                <div>
                  <strong>Actual Duration:</strong>{' '}
                  {selected.actualDurationMins != null ? `${selected.actualDurationMins} min` : 'Not logged yet'}
                </div>
              </div>

              <div className="md-box">
                <span className="md-eyebrow">PAYMENT &amp; ATTENDANCE</span>
                <div><strong>Session Fee:</strong> {selected.amountPaise ? rupees(selected.amountPaise) : 'Free (₹0)'}</div>
                <div><strong>Payment Ref:</strong> <code>{selected.paymentRef || '—'}</code></div>
                <div><strong>Gateway Order:</strong> <code>{selected.gatewayOrderId || '—'}</code></div>
                <div><strong>Paid At:</strong> {fmtIst(selected.paidAt)}</div>
                <div><strong>Attendance:</strong> {String(selected.attendanceStatus || 'PENDING').replace(/_/g, ' ')}</div>
                {selected.resolutionType && selected.resolutionType !== 'NONE' && (
                  <div><strong>No-Show Resolution:</strong> {selected.resolutionType.replace(/_/g, ' ')} {selected.resolutionNote ? `(${selected.resolutionNote})` : ''}</div>
                )}
              </div>

              <div className="md-box">
                <span className="md-eyebrow">THERAPIST PAYOUT</span>
                <div><strong>Status:</strong> {selected.payoutStatus ? (selected.payoutStatus === 'RELEASED' ? 'PAID (Released)' : selected.payoutStatus.replace(/_/g, ' ')) : '—'}</div>
                <div><strong>Payout Cycle:</strong> {selected.payoutCycle || '—'}</div>
                <div><strong>Net Therapist Payout:</strong> {selected.payoutNetPaise != null ? rupees(selected.payoutNetPaise) : '—'}</div>
                <div><strong>Scheduled Release:</strong> {fmtIst(selected.scheduledReleaseAt)}</div>
                <div><strong>Released At:</strong> {fmtIst(selected.releasedAt)}</div>
                <div><strong>UTR / Ref:</strong> <code>{selected.payoutUtr || '—'}</code></div>
              </div>
            </div>

            {/* Video Link Section */}
            <div className="md-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <span className="md-eyebrow">VIDEO SESSION ROOM</span>
                  <div className="small" style={{ wordBreak: 'break-all' }}>{selected.meetingLink || 'Not generated yet'}</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {selected.meetingLink && (
                    <a href={selected.meetingLink} target="_blank" rel="noopener noreferrer" className="btn btn--sm btn--ghost">Open Room ↗</a>
                  )}
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => setEditingLink((v) => !v)}>
                    {editingLink ? 'Hide editor' : 'Edit link'}
                  </button>
                </div>
              </div>
              {editingLink && (
                <form onSubmit={handleUpdateLink} style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  <input
                    type="url"
                    required
                    value={newLink}
                    onChange={(e) => setNewLink(e.target.value)}
                    placeholder="https://paniquill.daily.co/..."
                    style={{ flex: 1, minWidth: 220 }}
                  />
                  <button type="submit" className="btn btn--sm" disabled={busy}>{busy ? 'Saving…' : 'Save link'}</button>
                </form>
              )}
            </div>

            {/* Reschedule Slot Picker (hidden for completed/cancelled sessions) */}
            {reschedOpen && !['completed', 'cancelled', 'expired'].includes(String(selected.status || '').toLowerCase()) && (
              <div className="md-box" style={{ borderColor: 'var(--plum)' }}>
                <span className="md-eyebrow">RESCHEDULE — AVAILABLE FUTURE SLOTS ({selected.therapist?.name})</span>
                {loadingSlots ? (
                  <p className="muted small" style={{ margin: '4px 0' }}>Loading live therapist slots…</p>
                ) : availDays.length === 0 ? (
                  <p className="muted small" style={{ margin: '4px 0' }}>No upcoming available slots found for this therapist.</p>
                ) : (
                  <div className="stack" style={{ gap: 10, maxHeight: 220, overflowY: 'auto', marginTop: 4 }}>
                    {availDays.slice(0, 10).map((d) => (
                      <div key={d.date}>
                        <div className="small" style={{ fontWeight: 600, marginBottom: 4 }}>{d.date}</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {(d.times || []).map((t) => {
                            const active = pickedSlot === t.startsAt;
                            return (
                              <button
                                key={t.startsAt}
                                type="button"
                                className={`btn btn--sm ${active && !isCustomSlot ? '' : 'btn--ghost'}`}
                                style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                                onClick={() => { setPickedSlot(t.startsAt); setIsCustomSlot(false); }}
                              >
                                {t.time} IST
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span className="small" style={{ fontWeight: 600 }}>Or enter a custom date &amp; time (IST):</span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="date"
                      min={new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10)}
                      value={customDate}
                      onChange={(e) => setCustomDate(e.target.value)}
                      style={{ maxWidth: 160 }}
                    />
                    <input
                      type="time"
                      value={customTime}
                      onChange={(e) => setCustomTime(e.target.value)}
                      style={{ maxWidth: 130 }}
                    />
                    <button
                      type="button"
                      className="btn btn--sm btn--ghost"
                      disabled={!customDate || !customTime}
                      onClick={() => {
                        setPickedSlot(new Date(`${customDate}T${customTime}:00+05:30`).toISOString());
                        setIsCustomSlot(true);
                      }}
                    >
                      Use custom time
                    </button>
                  </div>
                  {isCustomSlot && pickedSlot && (
                    <span className="small" style={{ color: '#1d6e42', fontWeight: 600 }}>
                      Selected custom time: {fmtIst(pickedSlot)} IST
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => setReschedOpen(false)}>Cancel</button>
                  <button type="button" className="btn btn--sm" disabled={!pickedSlot || busy} onClick={handleConfirmReschedule}>
                    {busy ? 'Rescheduling…' : 'Confirm Reschedule & Notify'}
                  </button>
                </div>
              </div>
            )}

            {/* Complete Session & Reschedule Audit History */}
            <div className="md-box">
              <span className="md-eyebrow">COMPLETE SESSION &amp; RESCHEDULE HISTORY</span>
              {historyLoading ? (
                <p className="muted small" style={{ margin: '4px 0' }}>Loading audit timeline…</p>
              ) : historyEvents.length === 0 ? (
                <p className="muted small" style={{ margin: '4px 0' }}>
                  No timeline events logged yet (created {fmtIst(selected.createdAt)}). New reschedules, joins, extensions, and completions appear here automatically.
                </p>
              ) : (
                <ol className="hist-list">
                  {historyEvents.map((ev) => (
                    <li key={ev.id} className="hist-item">
                      <div className="hist-top">
                        <strong>{String(ev.eventType || '').replace(/_/g, ' ')}</strong>
                        <span className="muted" style={{ fontSize: '0.74rem' }}>{fmtIst(ev.createdAt)}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem' }}>{ev.summary}</div>
                      {ev.actorName && (
                        <div className="muted" style={{ fontSize: '0.72rem' }}>
                          By {ev.actorName} ({ev.actorRole || 'SYSTEM'})
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* Quick Status Actions */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
              {String(selected.status || '').toLowerCase() === 'completed' && selected.payoutStatus !== 'RELEASED' && (
                <>
                  <button
                    type="button"
                    className="btn btn--sm btn--ghost"
                    disabled={busy}
                    onClick={() => handleChangeStatus(selected, 'confirmed', 'Confirmed')}
                  >
                    Reopen as Confirmed
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm"
                    disabled={busy}
                    onClick={() => handleChangeStatus(selected, 'paid_needs_reschedule', 'Reschedule Unlocked')}
                  >
                    Reopen &amp; Allow Reschedule
                  </button>
                </>
              )}
              {!['completed', 'cancelled', 'expired'].includes(String(selected.status || '').toLowerCase()) && (
                <button type="button" className="btn btn--sm btn--ghost" disabled={busy} onClick={() => openReschedulePicker(selected)}>
                  {reschedOpen ? 'Hide Slots' : 'Reschedule Slot'}
                </button>
              )}
              {String(selected.status || '').toLowerCase() === 'confirmed' && (
                <button type="button" className="btn btn--sm" disabled={busy} onClick={() => handleMarkCompleted(selected)}>
                  Mark Completed
                </button>
              )}
              {!['cancelled', 'completed'].includes(String(selected.status || '').toLowerCase()) && (
                <button type="button" className="btn btn--sm btn--danger" disabled={busy} onClick={() => handleCancel(selected)}>
                  Cancel Booking
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .bk-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
        .bk-search { min-width: 280px; flex: 0 1 380px; padding: 9px 12px; border-radius: 12px; border: 1px solid var(--border); background: var(--paper); font-size: 0.85rem; }
        .bk-row { cursor: pointer; transition: background 0.12s; }
        .bk-row:hover { background: var(--canvas); }
        .pill { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 0.72rem; font-weight: 600; background: var(--sand); color: var(--ink); text-transform: capitalize; }
        .pill--confirmed, .pill--completed { background: var(--sage); }
        .pill--pending, .pill--paid_needs_reschedule { background: var(--apricot); }
        .pill--cancelled, .pill--expired { background: var(--rose); color: var(--terracotta); }
        .modal-bg { position: fixed; inset: 0; background: rgba(36,23,43,0.52); backdrop-filter: blur(4px); display: grid; place-items: center; z-index: 1200; padding: 20px; overflow-y: auto; }
        .modal-detail { max-width: 760px; width: 100%; padding: 26px; border-radius: 22px; max-height: 90vh; overflow-y: auto; }
        .md-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; border-bottom: 1px solid var(--border); padding-bottom: 12px; }
        .md-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .md-box { background: var(--canvas); border: 1px solid var(--border); border-radius: 14px; padding: 14px 16px; font-size: 0.85rem; display: flex; flex-direction: column; gap: 5px; }
        .md-eyebrow { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.1em; color: var(--terracotta); margin-bottom: 2px; }
        .hist-list { list-style: none; margin: 6px 0 0; padding: 0 0 0 14px; border-left: 2px solid var(--border); display: flex; flex-direction: column; gap: 10px; max-height: 220px; overflow-y: auto; }
        .hist-item { position: relative; padding-left: 8px; }
        .hist-item::before { content: ''; position: absolute; left: -19px; top: 6px; width: 8px; height: 8px; border-radius: 50%; background: var(--plum); }
        .hist-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 0.78rem; color: var(--ink); }
        @media (max-width: 720px) {
          .md-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}

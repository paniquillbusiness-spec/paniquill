'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTherapistAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import ContainerLoader from '../../components/ContainerLoader';

const TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past' },
  { id: 'discovery', label: 'Discovery calls' },
  { id: 'cancelled', label: 'Cancelled' },
];

function formatSlot(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export default function TherapistSessionsPage() {
  const { token, therapist } = useTherapistAuth();
  const [tab, setTab] = useState('upcoming');
  const [searchQ, setSearchQ] = useState('');
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState('');
  const [completingId, setCompletingId] = useState('');
  const [unlockingId, setUnlockingId] = useState('');
  const [invitingId, setInvitingId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function handleShareBookingLink(booking) {
    setInvitingId(booking.id);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/therapist/invite-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          clientEmail: booking.user?.email || '',
          clientName: booking.user?.name || 'there',
          sendEmail: Boolean(booking.user?.email),
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not generate booking link'));
      const data = await res.json();
      navigator.clipboard?.writeText(data.bookingUrl).catch(() => {});
      setNotice(
        data.emailSent
          ? `Paid booking link copied & emailed to ${booking.user?.email}.`
          : `Paid booking link copied to clipboard: ${data.bookingUrl}`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setInvitingId('');
    }
  }

  async function handleReopenCompleted(booking, nextStatus = 'paid_needs_reschedule') {
    setUnlockingId(booking.id);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/bookings/${booking.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not reopen completed session'));
      const sessCode = booking.sessionCode || `PQ-SES-${String(booking.id || '').replace(/-/g, '').slice(0, 6).toUpperCase()}`;
      setNotice(`Session ${sessCode} reopened (${nextStatus === 'paid_needs_reschedule' ? 'Reschedule Unlocked' : 'Confirmed'}).`);
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? { ...b, status: nextStatus } : b)));
    } catch (err) {
      setError(err.message);
    } finally {
      setUnlockingId('');
    }
  }

  async function handleAllowReschedule(booking) {
    setUnlockingId(booking.id);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/therapist/bookings/${booking.id}/allow-reschedule`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not unlock reschedule'));
      const data = await res.json();
      setNotice(`Reschedule unlocked for ${data.sessionCode}. The client has been emailed to pick a new time.`);
      setBookings((prev) => prev.map((b) => (b.id === booking.id ? { ...b, status: 'paid_needs_reschedule' } : b)));
    } catch (err) {
      setError(err.message);
    } finally {
      setUnlockingId('');
    }
  }

  async function handleCompleteSession(booking, customerNoShow = false) {
    setCompletingId(booking.id);
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/therapist/bookings/${booking.id}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ customerNoShow }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not complete session'));
      const data = await res.json();
      setNotice(`Session ${data.sessionCode} marked complete (${data.actualDurationMins} min · ${data.attendanceStatus.replace(/_/g, ' ')}).`);
      setTab('past');
    } catch (err) {
      setError(err.message);
    } finally {
      setCompletingId('');
    }
  }

  function handleJoinAsHost(booking) {
    window.location.href = `/sessions/${booking.id}`;
  }

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setError('');
    const scope = tab === 'past' ? 'past' : 'all';
    fetch(`/api/therapist/bookings?scope=${scope}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load sessions'));
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        const now = Date.now();
        const filtered = list.filter((b) => {
          const st = String(b.status || '').toLowerCase();
          if (tab === 'cancelled') return st === 'cancelled';
          if (tab === 'discovery') return b.type === 'discovery' && st !== 'cancelled';
          if (tab === 'past') return new Date(b.startsAt).getTime() <= now || st === 'completed';
          return new Date(b.startsAt).getTime() > now && st !== 'cancelled';
        });
        setBookings(filtered);
      })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, tab]);

  return (
    <div className="sess-wrap">
      <div>
        <h1 className="page-title">Sessions</h1>
        <p className="page-sub">Booked sessions and discovery calls</p>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}
      {notice && <div className="alert-ok" role="status">{notice}</div>}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div className="tab-row">
          {TABS.map((t) => (
            <button key={t.id} type="button" className={`chip ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          data-no-dirty="true"
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          placeholder="Search Session ID (PQ-SES-…) or client…"
          style={{ padding: '8px 12px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--paper)', fontSize: '0.84rem', minWidth: 250 }}
        />
      </div>

      <div className="card sess-card">
        <h3 className="card-heading">{TABS.find((t) => t.id === tab)?.label}</h3>
        {loading ? (
          <ContainerLoader label="Loading sessions…" />
        ) : bookings.length === 0 ? (
          <p className="muted">No sessions in this tab.</p>
        ) : (
          <div className="sess-list">
            {bookings.filter((b) => {
              const q = searchQ.trim().toLowerCase();
              if (!q) return true;
              return `${b.sessionCode || ''} ${b.id} ${b.user?.name || ''} ${b.user?.email || ''}`.toLowerCase().includes(q);
            }).map((b) => {
              const isDisc = b.type === 'discovery';
              const sessCode = b.sessionCode || `PQ-SES-${String(b.id || '').replace(/-/g, '').slice(0, 6).toUpperCase()}`;
              const st = String(b.status || '').toLowerCase();
              return (
                <div key={b.id} className="sess-row">
                  <div className="sess-left">
                    <div>
                      <span className="sess-date">{formatSlot(b.startsAt)}</span>
                      <div style={{ fontFamily: 'monospace', fontSize: '0.76rem', color: 'var(--terracotta)', fontWeight: 700, marginTop: 2 }}>
                        {sessCode}
                      </div>
                    </div>
                    <div>
                      <strong className="client">{b.user?.name || 'Client'}</strong>
                      <div className="meta">
                        {isDisc ? 'Free discovery call, 15 min' : 'Paid session, 50 min'}
                        {b.actualDurationMins != null ? ` · Actual: ${b.actualDurationMins} min` : ''}
                        {b.attendanceStatus && b.attendanceStatus !== 'PENDING' ? ` · ${b.attendanceStatus.replace(/_/g, ' ')}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="sess-right">
                    <span className={`pill ${isDisc ? 'pill--disc' : 'pill--paid'}`}>
                      {st === 'paid_needs_reschedule' ? 'Reschedule Unlocked' : isDisc ? 'Discovery' : b.status}
                    </span>
                    {b.user?.id && (
                      <Link href={`/clients?id=${b.user.id}&booking=${b.id}`} className="btn btn--sm btn--ghost">
                        Notes &amp; history
                      </Link>
                    )}
                    {st !== 'cancelled' && (
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost"
                        disabled={invitingId === b.id}
                        onClick={() => handleShareBookingLink(b)}
                      >
                        {invitingId === b.id ? 'Creating link…' : 'Share Booking Link'}
                      </button>
                    )}
                    {st === 'completed' && (
                      <button
                        type="button"
                        className="btn btn--sm btn--ghost"
                        disabled={unlockingId === b.id}
                        onClick={() => handleReopenCompleted(b, 'paid_needs_reschedule')}
                      >
                        {unlockingId === b.id ? 'Updating…' : 'Reopen & Allow Reschedule'}
                      </button>
                    )}
                    {st !== 'cancelled' && st !== 'completed' && (
                      <>
                        <button
                          type="button"
                          className="btn btn--sm join-btn"
                          disabled={joiningId === b.id}
                          onClick={() => handleJoinAsHost(b)}
                        >
                          {joiningId === b.id ? 'Opening…' : 'Start call (Host)'}
                        </button>
                        {st !== 'paid_needs_reschedule' && (
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            disabled={unlockingId === b.id}
                            onClick={() => handleAllowReschedule(b)}
                          >
                            {unlockingId === b.id ? 'Unlocking…' : 'Allow Reschedule'}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn--sm btn--ghost"
                          disabled={completingId === b.id}
                          onClick={() => handleCompleteSession(b, false)}
                        >
                          {completingId === b.id ? 'Saving…' : 'End & Complete'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="card sess-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h3 className="card-heading" style={{ marginBottom: 4 }}>Encrypted clinical notes &amp; client history</h3>
            <p className="muted" style={{ margin: 0, fontSize: '0.88rem' }}>
              Record private session notes, progress ratings, and follow-up goals per client. Client Journal Hub &amp; AI chats remain private to the client.
            </p>
          </div>
          <Link href="/clients" className="btn btn--sm">Open Clients &amp; notes →</Link>
        </div>
      </div>

      <style jsx>{`
        .sess-wrap { display: flex; flex-direction: column; gap: 20px; }
        .page-title { font-family: var(--font-head); font-size: clamp(1.85rem, 2.6vw, 2.3rem); font-weight: 500; margin: 0; color: var(--ink); line-height: 1.1; }
        .page-sub { color: var(--muted); font-size: 0.88rem; margin: 5px 0 0; }
        .alert-error { background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid var(--danger); color: var(--danger); padding: 12px 16px; border-radius: 12px; font-size: 0.84rem; }
        .tab-row { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 2px; }
        .chip { padding: 7px 16px; border-radius: 999px; border: 1px solid var(--border); background: var(--paper); color: var(--ink); font-size: 0.82rem; font-weight: 500; cursor: pointer; white-space: nowrap; transition: background 0.14s, color 0.14s; }
        .chip:hover { background: var(--sand); }
        .chip.active { background: var(--plum); color: var(--ivory); border-color: var(--plum); }
        .sess-card { background: var(--paper); border: 1px solid var(--border); border-radius: 22px; padding: 22px 24px; }
        .card-heading { font-family: var(--font-head); font-size: 1.35rem; font-weight: 500; margin: 0 0 14px; color: var(--ink); }
        .sess-list { display: flex; flex-direction: column; gap: 12px; }
        .sess-row { display: flex; justify-content: space-between; align-items: center; gap: 16px; background: var(--sand); padding: 16px 20px; border-radius: 16px; }
        .sess-left { display: flex; align-items: center; gap: 20px; }
        .sess-date { font-family: var(--font-head); font-size: 1.08rem; font-weight: 700; color: var(--ink); min-width: 155px; }
        .client { color: var(--ink); font-size: 0.94rem; }
        .meta { color: var(--muted); font-size: 0.82rem; }
        .sess-right { display: flex; align-items: center; gap: 10px; }
        .pill { padding: 4px 12px; border-radius: 999px; font-size: 0.74rem; font-weight: 600; text-transform: capitalize; }
        .pill--paid { background: var(--sage); color: var(--ink); }
        .pill--disc { background: var(--apricot); color: var(--ink); }
        @media (max-width: 767px) {
          .sess-row { flex-direction: column; align-items: stretch; background: var(--paper); border: 1px solid var(--border); }
          .sess-left { flex-direction: column; align-items: flex-start; gap: 6px; }
          .sess-right { flex-direction: column; align-items: stretch; }
          .join-btn { width: 100%; justify-content: center; }
        }
      `}</style>
    </div>
  );
}

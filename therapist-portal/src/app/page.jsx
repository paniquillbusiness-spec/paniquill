'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTherapistAuth } from '../lib/auth';
import { parseApiError } from '../lib/apiError';
import ContainerLoader from '../components/ContainerLoader';

function formatIstTime(iso) {
  return new Date(iso).toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export default function TherapistTodayPage() {
  const { token, therapist } = useTherapistAuth();
  const [summary, setSummary] = useState(null);
  const [todayBookings, setTodayBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) return;
    fetchDashboard();
  }, [token]);

  async function fetchDashboard() {
    try {
      setLoading(true);
      setError('');
      const [sumRes, bookRes] = await Promise.all([
        fetch('/api/therapist/summary', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/therapist/bookings?scope=today', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (!sumRes.ok) throw new Error(await parseApiError(sumRes, 'Failed to load therapist summary'));
      if (!bookRes.ok) throw new Error(await parseApiError(bookRes, 'Failed to load today’s sessions'));
      const [sumData, bookData] = await Promise.all([sumRes.json(), bookRes.json()]);
      setSummary(sumData);
      setTodayBookings(Array.isArray(bookData) ? bookData : []);
    } catch (err) {
      setError(err.message || 'Could not reach Paniquill API.');
    } finally {
      setLoading(false);
    }
  }

  async function handleMarkCompleted(b) {
    try {
      setError('');
      const res = await fetch(`/api/therapist/bookings/${b.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: 'completed' }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to mark session completed'));
      setMessage('Session marked as completed.');
      await fetchDashboard();
    } catch (err) {
      setError(err.message);
    }
  }

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const displayName = therapist?.name || summary?.therapist?.name || 'Therapist';
  const todayLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const nextSession = todayBookings.find((b) => new Date(b.startsAt) >= new Date()) || todayBookings[0];

  async function handleJoinAsHost(booking) {
    setJoiningId(booking.id);
    setError('');
    try {
      const res = await fetch(`/api/therapist/bookings/${booking.id}/join`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not open session room'));
      const data = await res.json();
      if (data?.joinUrl) window.open(data.joinUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err.message);
    } finally {
      setJoiningId('');
    }
  }

  return (
    <div className="today-wrap">
      <div className="page-head">
        <div>
          <h1 className="page-title">{greet}, <em>{displayName}.</em></h1>
          <p className="page-sub">{todayLabel} · Your clinical schedule at a glance.</p>
        </div>
        <div className="head-actions">
          <Link href="/sessions" className="btn btn--sm btn--ghost">All sessions</Link>
          <Link href="/availability" className="btn btn--sm">Edit availability →</Link>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn--sm btn--ghost" onClick={fetchDashboard}>Retry</button>
        </div>
      )}
      {message && <div className="alert-ok">{message}</div>}

      {/* 3 Figma Toned KPI Cards (Apricot, Sage, Rose) */}
      <div className="kpi-grid">
        <div className="kpi-card tone-apricot">
          <span className="kpi-label">Sessions today</span>
          <div className="kpi-value">{loading ? <ContainerLoader compact label="" /> : (summary?.sessionsToday ?? 0)}</div>
          <span className="kpi-meta">Confirmed for today (IST)</span>
        </div>

        <Link href="/sessions" className="kpi-card tone-sage">
          <span className="kpi-label">Upcoming sessions</span>
          <div className="kpi-value">{loading ? <ContainerLoader compact label="" /> : (summary?.upcomingSessions ?? 0)}</div>
          <span className="kpi-meta">Completed this month: {summary?.completedThisMonth ?? 0}</span>
        </Link>

        <Link href="/payouts" className="kpi-card tone-rose">
          <span className="kpi-label">Next session</span>
          <div className="kpi-value">
            {loading ? <ContainerLoader compact label="" /> : (nextSession ? `${formatIstTime(nextSession.startsAt)} IST` : 'None')}
          </div>
          <span className="kpi-meta">
            Est. net month: ₹{((summary?.netMonthPaise || 0) / 100).toLocaleString('en-IN')}
          </span>
        </Link>
      </div>

      {/* Main 2-column grid: Today's Sessions + Dark Plum Calendar & Privacy Card */}
      <div className="mid-grid">
        <div className="card sessions-card">
          <div className="card-head-row">
            <h3 className="card-heading">Today&apos;s sessions</h3>
            <Link href="/sessions" className="link-btn">View schedule →</Link>
          </div>

          {loading ? (
            <ContainerLoader label="Loading today’s schedule…" />
          ) : todayBookings.length === 0 ? (
            <div className="empty-box">
              <strong>No sessions scheduled for today</strong>
              <p className="muted">Booked discovery calls and 50-minute therapy sessions will appear here automatically.</p>
            </div>
          ) : (
            <div className="session-list">
              {todayBookings.map((b) => {
                const isDiscovery = b.type === 'discovery';
                const link = b.meetingLink || therapist?.meetingLink || '';
                async function handleJoinAsHost(booking) {
    setJoiningId(booking.id);
    setError('');
    try {
      const res = await fetch(`/api/therapist/bookings/${booking.id}/join`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not open session room'));
      const data = await res.json();
      if (data?.joinUrl) window.open(data.joinUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err.message);
    } finally {
      setJoiningId('');
    }
  }

  return (
                  <div key={b.id} className="session-row">
                    <div className="session-left">
                      <span className="session-time">{formatIstTime(b.startsAt)} IST</span>
                      <div className="session-info">
                        <strong className="client-name">{b.user?.name || 'Client'}</strong>
                        <span className="session-meta">
                          {isDiscovery ? 'Free discovery call · 15 min' : 'Paid session · 50 min'}
                        </span>
                      </div>
                    </div>

                    <div className="session-right">
                      <span className={`pill ${isDiscovery ? 'pill--discovery' : 'pill--paid'}`}>
                        {isDiscovery ? 'Discovery' : b.status}
                      </span>
                      <button
                        type="button"
                        className="btn btn--sm join-btn"
                        disabled={joiningId === b.id}
                        onClick={() => handleJoinAsHost(b)}
                      >
                        {joiningId === b.id ? 'Opening…' : 'Start call (Host) ↗'}
                      </button>
                      {String(b.status || '').toLowerCase() !== 'completed' && (
                        <button type="button" className="btn btn--sm btn--ghost" onClick={() => handleMarkCompleted(b)}>
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="privacy-note">
            Therapists see the client name, time, and session type only. Journal, mood, and chat data stay private to the client.
          </p>
        </div>

        <div className="plum-card">
          <span className="plum-eyebrow">CALENDAR &amp; MEET</span>
          <h3 className="plum-heading">Video sessions</h3>
          <div className="plum-rows">
            <div className="plum-row">
              <span><i style={{ background: therapist?.googleCalendarId ? 'var(--sage)' : 'var(--apricot)' }} />Google Calendar</span>
              <b>{therapist?.googleCalendarId ? 'Linked' : 'Default'}</b>
            </div>
            <div className="plum-row">
              <span><i style={{ background: therapist?.meetingLink ? 'var(--sage)' : 'var(--rose)' }} />Fallback Meet Link</span>
              <b>{therapist?.meetingLink ? 'Configured' : 'Auto-generated'}</b>
            </div>
            <div className="plum-row">
              <span><i style={{ background: 'var(--apricot)' }} />Discovery Calls</span>
              <b>{therapist?.discoveryEnabled ? 'Enabled' : 'Paused'}</b>
            </div>
          </div>
          <Link href="/profile" className="plum-cta">Manage calendar &amp; Meet link →</Link>
          <p className="plum-note">Booked slots check Google Calendar FreeBusy automatically when connected.</p>
        </div>
      </div>

      <style jsx>{`
        .today-wrap { display: flex; flex-direction: column; gap: 22px; }
        .page-head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 14px; }
        .page-title { font-family: var(--font-head); font-size: clamp(1.9rem, 2.8vw, 2.4rem); font-weight: 500; margin: 0; color: var(--ink); line-height: 1.1; }
        .page-title em { color: var(--terracotta); font-style: italic; }
        .page-sub { color: var(--muted); font-size: 0.88rem; margin: 5px 0 0; }
        .head-actions { display: flex; gap: 10px; align-items: center; }

        .kpi-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
        .kpi-grid :global(.kpi-card) {
          display: flex; flex-direction: column; gap: 6px; padding: 20px 22px;
          border-radius: 22px; text-decoration: none; transition: transform 0.16s ease;
        }
        .kpi-grid :global(.kpi-card:hover) { transform: translateY(-2px); }
        .kpi-grid :global(.tone-apricot) { background: var(--apricot); color: var(--ink); }
        .kpi-grid :global(.tone-sage) { background: var(--sage); color: var(--ink); }
        .kpi-grid :global(.tone-rose) { background: var(--rose); color: var(--ink); }
        .kpi-grid :global(.kpi-label) { font-size: 0.72rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.78; color: var(--ink); }
        .kpi-grid :global(.kpi-value) { font-family: var(--font-head); font-size: 2.1rem; font-weight: 600; color: var(--ink); line-height: 1.1; }
        .kpi-grid :global(.kpi-meta) { font-size: 0.78rem; color: var(--ink-soft); }

        .mid-grid { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 20px; align-items: stretch; }
        .sessions-card { background: var(--paper); border: 1px solid var(--border); border-radius: 22px; padding: 24px; display: flex; flex-direction: column; gap: 14px; }
        .card-head-row { display: flex; justify-content: space-between; align-items: center; }
        .card-heading { font-family: var(--font-head); font-size: 1.4rem; font-weight: 500; margin: 0; color: var(--ink); }
        .card-head-row :global(.link-btn) { font-size: 0.82rem; font-weight: 600; color: var(--terracotta); }

        .empty-box { background: var(--sand); border-radius: 16px; padding: 22px; text-align: center; }
        .empty-box strong { display: block; color: var(--ink); font-size: 0.94rem; margin-bottom: 4px; }
        .empty-box p { margin: 0; font-size: 0.84rem; }

        .session-list { display: flex; flex-direction: column; gap: 12px; }
        .session-row {
          display: flex; align-items: center; justify-content: space-between; gap: 16px;
          background: var(--sand); border-radius: 16px; padding: 16px 18px;
        }
        .session-left { display: flex; align-items: center; gap: 18px; }
        .session-time { font-family: var(--font-head); font-size: 1.15rem; font-weight: 700; color: var(--ink); min-width: 84px; }
        .session-info { display: flex; flex-direction: column; gap: 2px; }
        .client-name { font-size: 0.94rem; color: var(--ink); }
        .session-meta { font-size: 0.8rem; color: var(--muted); }
        .session-right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .pill { padding: 4px 12px; border-radius: 999px; font-size: 0.74rem; font-weight: 600; text-transform: capitalize; }
        .pill--paid { background: var(--sage); color: var(--ink); }
        .pill--discovery { background: var(--apricot); color: var(--ink); }
        .privacy-note { margin: auto 0 0; font-size: 0.78rem; color: var(--muted); padding-top: 8px; }

        .plum-card {
          background: var(--plum); color: var(--plum-text); border-radius: 22px; padding: 24px 26px;
          display: flex; flex-direction: column; gap: 14px;
        }
        .plum-eyebrow { font-size: 0.7rem; font-weight: 600; letter-spacing: 0.14em; color: var(--apricot); }
        .plum-heading { font-family: var(--font-head); font-size: 1.75rem; font-weight: 500; color: var(--ivory); margin: 0; }
        .plum-rows { display: flex; flex-direction: column; gap: 11px; margin-top: 4px; }
        .plum-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.86rem; }
        .plum-row span { display: inline-flex; align-items: center; gap: 8px; }
        .plum-row i { width: 8px; height: 8px; border-radius: 99px; display: inline-block; }
        .plum-row b { color: var(--ivory); font-weight: 600; }
        .plum-card :global(.plum-cta) {
          display: inline-flex; align-items: center; justify-content: center;
          background: var(--apricot); color: var(--plum); font-weight: 600; font-size: 0.84rem;
          padding: 10px 16px; border-radius: 999px; margin-top: 6px; text-decoration: none;
        }
        .plum-note { font-size: 0.76rem; opacity: 0.72; margin: auto 0 0; }

        @media (max-width: 1023px) {
          .kpi-grid { grid-template-columns: 1fr; }
          .mid-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 767px) {
          .session-row { flex-direction: column; align-items: stretch; }
          .session-left { flex-direction: column; align-items: flex-start; gap: 4px; }
        }
      `}</style>
    </div>
  );
}

'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTherapistAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import ContainerLoader from '../../components/ContainerLoader';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const DEFAULT_SLOTS = ['10:00', '11:00', '12:00', '16:00', '17:00'];
const ALL_HOURS = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];

export default function TherapistAvailabilityPage() {
  const { token, therapist, refreshProfile } = useTherapistAuth();
  const [week, setWeek] = useState({});
  const [loading, setLoading] = useState(true);
  const [discovery, setDiscovery] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    if (therapist) setDiscovery(Boolean(therapist.discoveryEnabled));
    setLoading(true);
    fetch('/api/therapist/availability', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load availability'));
        return res.json();
      })
      .then((rows) => {
        const map = {};
        (Array.isArray(rows) ? rows : []).forEach((r) => { map[r.weekday] = r.times || []; });
        setWeek(map);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token, therapist]);

  const toggleDay = (dayIdx) => {
    setWeek((prev) => ({
      ...prev,
      [dayIdx]: (prev[dayIdx] && prev[dayIdx].length > 0) ? [] : [...DEFAULT_SLOTS],
    }));
  };

  const toggleSlot = (dayIdx, slot) => {
    setWeek((prev) => {
      const cur = prev[dayIdx] || [];
      const next = cur.includes(slot) ? cur.filter((t) => t !== slot) : [...cur, slot].sort();
      return { ...prev, [dayIdx]: next };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const schedule = ORDER.map((weekday) => ({ weekday, times: week[weekday] || [] }));
      const [avRes, profRes] = await Promise.all([
        fetch('/api/therapist/availability', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ days: schedule }),
        }),
        fetch('/api/therapist/me', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ discoveryEnabled: discovery }),
        }),
      ]);
      if (!avRes.ok) throw new Error(await parseApiError(avRes, 'Failed to save weekly availability'));
      if (!profRes.ok) throw new Error(await parseApiError(profRes, 'Failed to save discovery call setting'));
      setMessage('Availability saved successfully.');
      refreshProfile?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="av-wrap">
      <div>
        <h1 className="page-title">Availability</h1>
        <p className="page-sub">Times clients can book (IST)</p>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}
      {message && <div className="alert-ok">{message}</div>}

      <div className="card av-card">
        <h3 className="card-heading">Weekly availability (IST)</h3>
        {loading ? (
          <ContainerLoader label="Loading weekly availability…" />
        ) : (
        <div className="day-rows">
          {ORDER.map((dayIdx) => {
            const slots = week[dayIdx] || [];
            const enabled = slots.length > 0;
            return (
              <div key={dayIdx} className="day-row">
                <div className="day-left">
                  <strong className="day-name">{DAYS[dayIdx]}</strong>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    className={`toggle ${enabled ? 'on' : ''}`}
                    onClick={() => toggleDay(dayIdx)}
                  >
                    <span className="knob" />
                  </button>
                </div>

                <div className="slot-row">
                  {enabled ? (
                    ALL_HOURS.map((h) => {
                      const active = slots.includes(h);
                      return (
                        <button
                          key={h}
                          type="button"
                          className={`slot-pill ${active ? 'active' : ''}`}
                          onClick={() => toggleSlot(dayIdx, h)}
                        >
                          {h}
                        </button>
                      );
                    })
                  ) : (
                    <span className="muted" style={{ fontSize: '0.88rem' }}>Unavailable</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        )}
      </div>

      <div className="card av-card">
        <h3 className="card-heading" style={{ marginBottom: 8 }}>Discovery calls</h3>
        <label className="disc-toggle">
          <input type="checkbox" checked={discovery} onChange={(e) => setDiscovery(e.target.checked)} />
          <span><strong>Offer free 15-minute discovery calls</strong></span>
        </label>
        <p className="muted" style={{ margin: '6px 0 0', fontSize: '0.85rem' }}>
          Clients can book one free call per therapist. Free cancellation up to 24 hours before.
        </p>
      </div>

      <div className="actions">
        <button type="button" className="btn btn--sm" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save availability'}
        </button>
        <Link href="/days-off" className="btn btn--sm btn--ghost">Add day off</Link>
      </div>

      <style jsx>{`
        .av-wrap { display: flex; flex-direction: column; gap: 20px; }
        .page-title { font-family: var(--font-head); font-size: clamp(1.85rem, 2.6vw, 2.3rem); font-weight: 500; margin: 0; color: var(--ink); line-height: 1.1; }
        .page-sub { color: var(--muted); font-size: 0.88rem; margin: 5px 0 0; }
        .alert-error { background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid var(--danger); color: var(--danger); padding: 12px 16px; border-radius: 12px; font-size: 0.84rem; }
        .alert-ok { background: #ecfdf5; border: 1px solid #bbf7d0; border-left: 4px solid var(--ok); color: var(--ok); padding: 12px 16px; border-radius: 12px; font-size: 0.84rem; }
        .av-card { background: var(--paper); border: 1px solid var(--border); border-radius: 22px; padding: 22px 24px; }
        .card-heading { font-family: var(--font-head); font-size: 1.35rem; font-weight: 500; margin: 0 0 16px; color: var(--ink); }
        .day-rows { display: flex; flex-direction: column; gap: 14px; }
        .day-row { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; }
        .day-left { display: flex; align-items: center; gap: 14px; min-width: 110px; }
        .day-name { width: 38px; color: var(--ink); font-size: 0.92rem; }
        .toggle { width: 44px; height: 24px; border-radius: 999px; border: 0; background: #dfd3c8; position: relative; cursor: pointer; transition: background 0.15s; }
        .toggle.on { background: var(--plum); }
        .knob { width: 18px; height: 18px; border-radius: 50%; background: #fff; position: absolute; top: 3px; left: 3px; transition: transform 0.15s; }
        .toggle.on .knob { transform: translateX(20px); }
        .slot-row { display: flex; gap: 8px; flex-wrap: wrap; flex: 1; }
        .slot-pill {
          padding: 6px 13px; border-radius: 999px; border: 1px solid var(--border);
          background: var(--paper); color: var(--muted); font-size: 0.82rem; font-weight: 500; cursor: pointer;
        }
        .slot-pill.active { background: var(--apricot); border-color: var(--apricot); color: var(--plum); font-weight: 600; }
        .disc-toggle { display: flex; align-items: center; gap: 10px; cursor: pointer; color: var(--ink); }
        .actions { display: flex; gap: 12px; flex-wrap: wrap; }
      `}</style>
    </div>
  );
}

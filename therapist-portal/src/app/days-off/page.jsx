'use client';
import { useState, useEffect } from 'react';
import { useTherapistAuth } from '../../lib/auth';
import ContainerLoader from '../../components/ContainerLoader';

export default function TherapistDaysOffPage() {
  const { token } = useTherapistAuth();
  const [daysOff, setDaysOff] = useState([]);
  const [newDate, setNewDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDaysOff();
  }, [token]);

  async function fetchDaysOff() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/therapist/days-off', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setDaysOff(data || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd(e) {
    e.preventDefault();
    if (!newDate) return;
    try {
      const res = await fetch('/api/therapist/days-off', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ date: newDate }),
      });
      if (!res.ok) throw new Error('Failed to record day off');
      setNewDate('');
      setMessage(`Day off on ${newDate} recorded.`);
      await fetchDaysOff();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRemove(id) {
    try {
      const res = await fetch(`/api/therapist/days-off/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to remove day off');
      await fetchDaysOff();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="therapist-days-off stack--lg">
      <div className="page-head">
        <div>
          <h1 className="page-title">Days off</h1>
          <p className="page-sub">Block out holidays or leave dates so clients cannot book those days.</p>
        </div>
      </div>

      {message && <div className="alert-ok">{message}</div>}
      {error && <div className="alert-error" role="alert">{error}</div>}

      <div className="card off-card" style={{ maxWidth: 680 }}>
        <h3 className="card-heading">Schedule time off</h3>

        <form onSubmit={handleAdd} className="off-form">
          <label className="field" style={{ margin: 0, flex: 1 }}>
            <span>Select leave date</span>
            <input
              type="date"
              required
              value={newDate}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setNewDate(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn--sm">
            + Block date
          </button>
        </form>

        <h4 className="sub-heading">Upcoming blocked dates</h4>
        {loading ? (
          <ContainerLoader label="Loading scheduled leaves…" />
        ) : daysOff.length === 0 ? (
          <p className="muted small">No upcoming days off scheduled. All weekly recurring slots remain bookable.</p>
        ) : (
          <div className="table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Day</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {daysOff.map((o) => {
                  const d = new Date(o.date + 'T00:00:00');
                  return (
                    <tr key={o.id}>
                      <td>
                        <strong>{o.date}</strong>
                      </td>
                      <td>
                        <span className="muted">
                          {d.toLocaleDateString('en-IN', { weekday: 'long' })}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn--sm btn--danger"
                          style={{ minHeight: 32, padding: '4px 12px', fontSize: '0.8rem' }}
                          onClick={() => handleRemove(o.id)}
                        >
                          Unblock
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <style jsx>{`
        .therapist-days-off { display: flex; flex-direction: column; gap: 20px; }
        .page-title { font-family: var(--font-head); font-size: clamp(1.85rem, 2.6vw, 2.3rem); font-weight: 500; margin: 0; color: var(--ink); line-height: 1.1; }
        .page-sub { color: var(--muted); font-size: 0.88rem; margin: 5px 0 0; }
        .off-card { background: var(--paper); border: 1px solid var(--border); border-radius: 22px; padding: 24px; display: flex; flex-direction: column; gap: 16px; }
        .card-heading { font-family: var(--font-head); font-size: 1.35rem; font-weight: 500; margin: 0; color: var(--ink); }
        .sub-heading { font-family: var(--font-body); font-size: 0.86rem; font-weight: 600; color: var(--ink); margin: 8px 0 0; }
        .off-form { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
        .alert-error { background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid var(--danger); color: var(--danger); padding: 12px 16px; border-radius: 12px; font-size: 0.84rem; }
        .alert-ok { background: #ecfdf5; border: 1px solid #bbf7d0; border-left: 4px solid var(--ok); color: var(--ok); padding: 12px 16px; border-radius: 12px; font-size: 0.84rem; }
      `}</style>
    </div>
  );
}


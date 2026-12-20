'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

export default function AdminMarketingPage() {
  const { token } = useAdminAuth();
  const [tab, setTab] = useState('subscribers');
  const [subscribers, setSubscribers] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      fetch('/api/newsletter/admin/all?limit=200', { headers: { Authorization: `Bearer ${token}` } }),
      fetch('/api/marketing/report', { headers: { Authorization: `Bearer ${token}` } }),
    ])
      .then(async ([subRes, repRes]) => {
        if (!active) return;
        if (subRes.ok) {
          const sd = await subRes.json();
          setSubscribers(sd.items || []);
        }
        if (repRes.ok) {
          setReport(await repRes.json());
        } else if (!subRes.ok) {
          throw new Error(await parseApiError(subRes, 'Failed to load marketing data'));
        }
      })
      .catch((e) => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  const byChannel = Array.isArray(report?.byChannel)
    ? report.byChannel
    : Array.isArray(report?.channels)
      ? report.channels
      : [];

  return (
    <div className="stack stack--lg">
      <div className="adm-head">
        <div>
          <h1 style={{ fontSize: 'clamp(1.7rem, 2.5vw, 2.1rem)', margin: 0 }}>Marketing &amp; Newsletter</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>Manage newsletter subscribers and review campaign attribution.</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className={`chip ${tab === 'subscribers' ? 'active' : ''}`} onClick={() => setTab('subscribers')}>Subscribers ({subscribers.length})</button>
          <button type="button" className={`chip ${tab === 'attribution' ? 'active' : ''}`} onClick={() => setTab('attribution')}>Attribution</button>
        </div>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}

      {tab === 'subscribers' ? (
        <DataTable
          title="Newsletter subscribers"
          rows={subscribers}
          loading={loading}
          exportFilename="paniquill-newsletter-subscribers"
          searchPlaceholder="Search subscriber email…"
          filters={[{ key: 'status', label: 'Status', options: ['confirmed', 'pending', 'unsubscribed'] }]}
          columns={[
            { key: 'email', label: 'Email', render: (s) => <strong>{s.email}</strong> },
            {
              key: 'status',
              label: 'Status',
              render: (s) => (
                <span className={`badge ${s.status === 'confirmed' ? 'badge--ok' : s.status === 'pending' ? 'badge--warn' : 'badge--err'}`}>
                  {s.status}
                </span>
              ),
            },
            { key: 'createdAt', label: 'Subscribed', accessor: (s) => new Date(s.createdAt).toLocaleDateString('en-IN') },
            { key: 'confirmedAt', label: 'Confirmed', accessor: (s) => (s.confirmedAt ? new Date(s.confirmedAt).toLocaleDateString('en-IN') : '—') },
          ]}
        />
      ) : (
        <div className="stack">
          <div className="grid grid--3">
            <div className="card">
              <span className="muted small">Total Touches</span>
              <h2 style={{ margin: '4px 0 0' }}>{report?.total ?? report?.totals?.touches ?? 0}</h2>
            </div>
            <div className="card">
              <span className="muted small">Conversions</span>
              <h2 style={{ margin: '4px 0 0' }}>{report?.conversions ?? report?.totals?.conversions ?? 0}</h2>
            </div>
            <div className="card">
              <span className="muted small">Subscribers</span>
              <h2 style={{ margin: '4px 0 0' }}>{subscribers.length}</h2>
            </div>
          </div>
          <DataTable
            title="Channel attribution"
            rows={byChannel}
            loading={loading}
            exportFilename="paniquill-marketing-attribution"
            searchPlaceholder="Search channel or source…"
            columns={[
              { key: 'source', label: 'Source / Channel', accessor: (r) => r.source || r.channel || 'direct' },
              { key: 'medium', label: 'Medium', accessor: (r) => r.medium || '—' },
              { key: 'campaign', label: 'Campaign', accessor: (r) => r.campaign || '—' },
              { key: 'count', label: 'Touches', accessor: (r) => r.count ?? r.touches ?? 0 },
              { key: 'conversions', label: 'Conversions', accessor: (r) => r.conversions ?? 0 },
            ]}
          />
        </div>
      )}
    </div>
  );
}

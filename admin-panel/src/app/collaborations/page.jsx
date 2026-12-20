'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

export default function AdminCollaborationsPage() {
  const { token } = useAdminAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [statusVal, setStatusVal] = useState('new');
  const [notesVal, setNotesVal] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (token) loadAll();
  }, [token]);

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/collaborations/admin', { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load collaborations'));
      const data = await res.json();
      setItems(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function openItem(c) {
    setSelected(c);
    setStatusVal(c.status || 'new');
    setNotesVal(c.adminNotes || '');
    setMsg('');
  }

  async function saveUpdate(e) {
    e.preventDefault();
    if (!selected) return;
    try {
      const res = await fetch(`/api/collaborations/admin/${selected.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: statusVal, adminNotes: notesVal }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to update collaboration'));
      setMsg('Collaboration status saved.');
      setSelected(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-page">
      <div className="adm-head">
        <div>
          <h2>Collaborations &amp; Partnerships</h2>
          <p className="muted">Dedicated intake for therapists, wellness creators, corporate wellness, and brand partners (separate from Support tickets).</p>
        </div>
      </div>

      {msg && <div className="alert-ok" style={{ marginBottom: 14 }}>{msg}</div>}
      {error && <div className="alert-error" role="alert" style={{ marginBottom: 14 }}><span>{error}</span></div>}

      {selected && (
        <form onSubmit={saveUpdate} className="card card--white stack" style={{ marginBottom: 20, padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>{selected.fullName} — {selected.collabType}</h3>
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => setSelected(null)}>Close</button>
          </div>
          <div className="grid grid--3" style={{ fontSize: '0.85rem' }}>
            <div><strong>Email:</strong> <a href={`mailto:${selected.email}`}>{selected.email}</a></div>
            <div><strong>Phone:</strong> <a href={`tel:${selected.phone}`}>{selected.phone}</a></div>
            <div><strong>City / Org:</strong> {[selected.city, selected.organization].filter(Boolean).join(' · ') || '—'}</div>
          </div>
          <div style={{ background: 'var(--canvas)', padding: 14, borderRadius: 10, border: '1px solid var(--border)', whiteSpace: 'pre-wrap' }}>
            {selected.proposal}
          </div>
          <div className="grid grid--2">
            <label className="field">
              <span>Status</span>
              <select value={statusVal} onChange={(e) => setStatusVal(e.target.value)}>
                <option value="new">New</option>
                <option value="reviewing">Reviewing</option>
                <option value="contacted">Contacted</option>
                <option value="approved">Approved / Partnered</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <label className="field">
              <span>Internal Notes</span>
              <input value={notesVal} onChange={(e) => setNotesVal(e.target.value)} placeholder="Follow-up notes…" />
            </label>
          </div>
          <button type="submit" className="btn btn--sm" style={{ alignSelf: 'flex-start' }}>Save Update</button>
        </form>
      )}

      <DataTable
        title="Collaboration Proposals"
        rows={items}
        loading={loading}
        exportFilename="paniquill-collaborations"
        searchPlaceholder="Search name, email, organization, type…"
        emptyText="No collaboration proposals yet."
        filters={[
          { key: 'status', label: 'Status', options: ['new', 'reviewing', 'contacted', 'approved', 'archived'] },
          { key: 'collabType', label: 'Type', options: ['Licensed Therapist', 'Content / Wellness Creator', 'Corporate Wellness Partner', 'Brand / Gifting', 'Research / Institution', 'Other'] },
        ]}
        columns={[
          { key: 'fullName', label: 'Applicant', render: (c) => <div><strong>{c.fullName}</strong><div className="muted small">{c.email} · {c.phone}</div></div> },
          { key: 'collabType', label: 'Type', render: (c) => <span className="tag">{c.collabType}</span> },
          { key: 'organization', label: 'Organization', accessor: (c) => c.organization || '—' },
          { key: 'status', label: 'Status', render: (c) => <span className="badge badge--ok">{c.status}</span> },
          { key: 'createdAt', label: 'Received', accessor: (c) => new Date(c.createdAt).toLocaleDateString('en-IN') },
          {
            key: 'open', label: '', sortable: false, exportable: false,
            render: (c) => <button type="button" className="btn btn--sm btn--ghost" onClick={() => openItem(c)}>View</button>,
          },
        ]}
      />
    </div>
  );
}

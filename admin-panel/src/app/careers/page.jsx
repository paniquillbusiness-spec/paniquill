'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

export default function AdminCareersPage() {
  const { token, isOwner } = useAdminAuth();
  const [tab, setTab] = useState('applications');
  const [roles, setRoles] = useState([]);
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState('');
  const [team, setTeam] = useState('');
  const [location, setLocation] = useState('Remote, India');
  const [type, setType] = useState('Full-time');
  const [description, setDescription] = useState('');

  const load = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [rRes, aRes] = await Promise.all([
        fetch('/api/careers'),
        fetch('/api/careers/admin/applications?limit=100', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (rRes.ok) {
        const rd = await rRes.json();
        setRoles(Array.isArray(rd) ? rd : []);
      }
      if (!aRes.ok) throw new Error(await parseApiError(aRes, 'Failed to load job applications'));
      const ad = await aRes.json();
      setApps(ad.items || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [token]);

  const createRole = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const res = await fetch('/api/careers/admin/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title, team, location, type, description, active: true }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not create role'));
      setMsg(`Created open role: ${title}`);
      setTitle(''); setTeam(''); setDescription(''); setShowAdd(false);
      await load();
    } catch (e) { setError(e.message); }
  };

  const deleteRole = async (role) => {
    if (!window.confirm(`Delete role "${role.title}"?`)) return;
    try {
      const res = await fetch(`/api/careers/admin/roles/${role.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not delete role'));
      await load();
    } catch (e) { setError(e.message); }
  };

  const toggleHandled = async (app) => {
    try {
      const res = await fetch(`/api/careers/admin/applications/${app.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ handled: !app.handled }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not update application'));
      await load();
    } catch (e) { setError(e.message); }
  };

  return (
    <div className="stack stack--lg">
      <div className="adm-head">
        <div>
          <h1 style={{ fontSize: 'clamp(1.7rem, 2.5vw, 2.1rem)', margin: 0 }}>Careers</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>Review job applications and manage open roles.</p>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`chip ${tab === 'applications' ? 'active' : ''}`} onClick={() => setTab('applications')}>Applications ({apps.length})</button>
          <button type="button" className={`chip ${tab === 'roles' ? 'active' : ''}`} onClick={() => setTab('roles')}>Open roles ({roles.length})</button>
          {isOwner && tab === 'roles' && (
            <button type="button" className="btn btn--sm" onClick={() => setShowAdd((v) => !v)}>{showAdd ? 'Cancel' : 'Add role'}</button>
          )}
        </div>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}
      {msg && <div className="alert-ok">{msg}</div>}

      {tab === 'roles' && showAdd && isOwner && (
        <form onSubmit={createRole} className="card stack">
          <h3 style={{ margin: 0 }}>Post Open Role</h3>
          <div className="form-grid">
            <label className="field"><span>Title</span><input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Content Designer" /></label>
            <label className="field"><span>Team</span><input value={team} onChange={(e) => setTeam(e.target.value)} placeholder="Editorial" /></label>
            <label className="field"><span>Location</span><input value={location} onChange={(e) => setLocation(e.target.value)} /></label>
            <label className="field"><span>Type</span><input value={type} onChange={(e) => setType(e.target.value)} /></label>
            <label className="field full"><span>Description</span><textarea value={description} onChange={(e) => setDescription(e.target.value)} /></label>
          </div>
          <div><button type="submit" className="btn btn--sm">Publish role</button></div>
        </form>
      )}

      {tab === 'applications' ? (
        <DataTable
          title="Applications"
          rows={apps}
          loading={loading}
          exportFilename="paniquill-job-applications"
          searchPlaceholder="Search candidate name, email, or role…"
          filters={[{ key: 'handled', label: 'Status', accessor: (a) => (a.handled ? 'Reviewed' : 'New'), options: ['New', 'Reviewed'] }]}
          columns={[
            { key: 'name', label: 'Candidate', render: (a) => <div><strong>{a.name}</strong><div className="muted small">{a.email}</div></div> },
            { key: 'roleTitle', label: 'Role' },
            { key: 'link', label: 'Portfolio / Resume', render: (a) => a.link ? <a href={a.link} target="_blank" rel="noopener noreferrer" className="link-btn">Open link ↗</a> : '—' },
            { key: 'note', label: 'Note', accessor: (a) => a.note || '—' },
            { key: 'handled', label: 'Status', accessor: (a) => (a.handled ? 'Reviewed' : 'New'), render: (a) => <span className={`badge ${a.handled ? 'badge--ok' : 'badge--warn'}`}>{a.handled ? 'Reviewed' : 'New'}</span> },
            { key: 'action', label: '', sortable: false, exportable: false, render: (a) => <button type="button" className="btn btn--sm btn--ghost" onClick={() => toggleHandled(a)}>{a.handled ? 'Reopen' : 'Mark reviewed'}</button> },
          ]}
        />
      ) : (
        <DataTable
          title="Open roles"
          rows={roles}
          loading={loading}
          exportFilename="paniquill-job-roles"
          searchPlaceholder="Search role title or team…"
          columns={[
            { key: 'title', label: 'Role', render: (r) => <strong>{r.title}</strong> },
            { key: 'team', label: 'Team' },
            { key: 'location', label: 'Location' },
            { key: 'type', label: 'Type' },
            { key: 'active', label: 'Status', accessor: (r) => (r.active ? 'Active' : 'Closed'), render: (r) => <span className={`badge ${r.active ? 'badge--ok' : 'badge--err'}`}>{r.active ? 'Active' : 'Closed'}</span> },
            ...(isOwner ? [{ key: 'action', label: '', sortable: false, exportable: false, render: (r) => <button type="button" className="btn btn--sm btn--danger" onClick={() => deleteRole(r)}>Delete</button> }] : []),
          ]}
        />
      )}
    </div>
  );
}

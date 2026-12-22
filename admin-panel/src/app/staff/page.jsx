'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';
import PasswordInput from '../../components/PasswordInput';

export default function AdminStaffPage() {
  const { token, user: currentUser } = useAdminAuth();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  // Create operator form (stored in isolated `admin_users` table)
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('STAFF');
  const [staffRole, setStaffRole] = useState('OPS_FULFILMENT');
  const [permMatrix, setPermMatrix] = useState({});
  const [busy, setBusy] = useState(false);

  const loadStaff = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const [res, pmRes] = await Promise.all([
        fetch('/api/admin/staff', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/admin/permissions', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load admin operators'));
      const data = await res.json();
      setStaff(Array.isArray(data) ? data : []);
      if (pmRes.ok) {
        const pm = await pmRes.json();
        setPermMatrix(pm.roles || {});
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, [token]);

  const createOperator = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name, email, password, role, staffRole }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to create operator'));
      setMsg(`Created admin operator ${email} in isolated admin_users table.`);
      setShowAdd(false);
      setName(''); setEmail(''); setPassword('');
      await loadStaff();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (op) => {
    setError('');
    try {
      const res = await fetch(`/api/admin/staff/${op.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ active: !op.active }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not update operator'));
      setMsg(`${op.email} is now ${!op.active ? 'ACTIVE' : 'DEACTIVATED (sessions revoked)'}.`);
      await loadStaff();
    } catch (err) {
      setError(err.message);
    }
  };

  const resetOperatorPassword = async (op) => {
    const nextPwd = window.prompt(`Enter a new strong password for ${op.email} (8+ chars, upper, lower, number, symbol):`);
    if (!nextPwd) return;
    setError('');
    setMsg('');
    try {
      const res = await fetch(`/api/admin/staff/${op.id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ password: nextPwd }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not reset password'));
      const data = await res.json();
      setMsg(data.message || `Password updated for ${op.email}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="stack stack--lg">
      <div className="adm-head">
        <div>
          <h1 style={{ fontSize: 'clamp(1.75rem, 2.6vw, 2.2rem)', margin: 0 }}>Staff &amp; roles</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>
            Stored in the isolated <code>admin_users</code> table — completely separate from customer accounts.
          </p>
        </div>
        <button type="button" className="btn btn--sm" onClick={() => setShowAdd((v) => !v)}>
          {showAdd ? 'Cancel' : 'Add operator'}
        </button>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}
      {msg && <div className="alert-ok">{msg}</div>}

      {showAdd && (
        <form onSubmit={createOperator} className="card stack">
          <h3 style={{ margin: 0 }}>Create Admin / Staff Operator</h3>
          <div className="form-grid">
            <label className="field"><span>Full name</span><input required value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="field"><span>Email</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="field"><span>Password (min 8 chars)</span><PasswordInput required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            <label className="field">
              <span>Role</span>
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="STAFF">STAFF</option>
                <option value="ADMIN">ADMIN</option>
                <option value="OWNER">OWNER</option>
              </select>
            </label>
            <label className="field">
              <span>Permission scope (STAFF role)</span>
              <select value={staffRole} onChange={(e) => setStaffRole(e.target.value)}>
                <option value="OPS_FULFILMENT">OPS_FULFILMENT (Orders, Returns, Inventory)</option>
                <option value="SUPPORT_AGENT">SUPPORT_AGENT (Tickets, CRM, Orders Read, Bookings)</option>
                <option value="CONTENT_EDITOR">CONTENT_EDITOR (Blog, Products, Prompts, Reviews)</option>
                <option value="FINANCE">FINANCE (Orders Read, Refunds, Payouts, Coupons)</option>
                <option value="MARKETING">MARKETING (CRM, Coupons, Campaigns, Newsletter)</option>
              </select>
            </label>
          </div>
          <div>
            <button type="submit" className="btn btn--sm" disabled={busy}>{busy ? 'Creating…' : 'Create operator'}</button>
          </div>
        </form>
      )}

      <DataTable
        title="Admin operators"
        rows={staff}
        loading={loading}
        exportFilename="paniquill-admin-staff"
        searchPlaceholder="Search operator name or email…"
        filters={[
          { key: 'role', label: 'Roles', options: ['OWNER', 'ADMIN', 'STAFF'] },
          { key: 'active', label: 'Status', accessor: (s) => (s.active ? 'Active' : 'Disabled'), options: ['Active', 'Disabled'] },
        ]}
        columns={[
          { key: 'name', label: 'Operator', accessor: (s) => `${s.name} (${s.email})`, render: (s) => <div><strong>{s.name}</strong><div className="muted small">{s.email}</div></div> },
          { key: 'role', label: 'Role', render: (s) => <span className="tag">{s.role}</span> },
          { key: 'staffRole', label: 'Scope', accessor: (s) => s.staffRole || '—' },
          { key: 'active', label: 'Status', accessor: (s) => (s.active ? 'Active' : 'Disabled'), render: (s) => <span className={`badge ${s.active ? 'badge--ok' : 'badge--err'}`}>{s.active ? 'Active' : 'Disabled'}</span> },
          { key: 'lastLoginAt', label: 'Last login', accessor: (s) => (s.lastLoginAt ? new Date(s.lastLoginAt).toLocaleString('en-IN') : 'Never') },
          {
            key: 'action',
            label: '',
            sortable: false,
            exportable: false,
            render: (s) => (
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => resetOperatorPassword(s)}>
                  Reset Password
                </button>
                {s.id !== currentUser?.id ? (
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => toggleActive(s)}>
                    {s.active ? 'Deactivate' : 'Activate'}
                  </button>
                ) : (
                  <span className="muted small">You</span>
                )}
              </div>
            ),
          },
        ]}
      />

      {Object.keys(permMatrix).length > 0 && (
        <div className="card stack">
          <div>
            <h3 style={{ margin: 0 }}>Role Permission Matrix</h3>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              Live scopes enforced by Express RBAC middleware and AdminShell route guards. <code>OWNER</code> and <code>ADMIN</code> always have full access.
            </p>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Staff Role</th>
                  <th>Granted Permissions</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(permMatrix).map(([r, perms]) => (
                  <tr key={r}>
                    <td><span className="tag">{r}</span></td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {perms.map((p) => (
                          <span key={p} className="badge badge--info">{p}</span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

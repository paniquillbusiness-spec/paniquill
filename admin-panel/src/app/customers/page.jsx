'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

export default function AdminCustomersPage() {
  const { token } = useAdminAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setError('');
    fetch('/api/admin/users?limit=200', { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load users'));
        return res.json();
      })
      .then((data) => { if (active) setUsers(data.items || []); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  const getPlanStatus = (u) => {
    const now = Date.now();
    if (u.planActiveUntil && new Date(u.planActiveUntil).getTime() > now) return 'Active';
    if (u.trialEndsAt && new Date(u.trialEndsAt).getTime() > now) return 'Trial';
    return 'Expired';
  };

  return (
    <div className="stack stack--lg">
      <div>
        <h1 style={{ fontSize: 'clamp(1.75rem, 2.6vw, 2.2rem)', margin: 0 }}>Users &amp; plans</h1>
        <p className="muted" style={{ margin: '4px 0 0' }}>
          Customer accounts &amp; plan status only. Private journal and chat data are never shown. (Admin operators are managed separately under Staff &amp; roles.)
        </p>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}

      <DataTable
        title="Users"
        rows={users}
        loading={loading}
        exportFilename="paniquill-users"
        searchPlaceholder="Search name or email…"
        emptyText="No customer accounts found."
        filters={[
          { key: 'planStatus', label: 'Plan Status', accessor: (u) => getPlanStatus(u), options: ['Active', 'Trial', 'Expired'] },
          { key: 'role', label: 'Account Type', accessor: (u) => String(u.role || 'USER').toUpperCase(), options: ['USER', 'THERAPIST'] },
        ]}
        columns={[
          { key: 'name', label: 'User', accessor: (u) => `${u.name || '—'} (${u.email})`, render: (u) => <div><strong>{u.name || '—'}</strong><div className="muted small">{u.email}</div></div> },
          { key: 'createdAt', label: 'Joined', sortValue: (u) => new Date(u.createdAt).getTime(), accessor: (u) => new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) },
          { key: 'role', label: 'Type', accessor: (u) => String(u.role || 'USER').toUpperCase() },
          {
            key: 'planStatus',
            label: 'Status',
            accessor: (u) => getPlanStatus(u),
            render: (u) => {
              const st = getPlanStatus(u);
              const cls = st === 'Active' ? 'badge--ok' : st === 'Trial' ? 'badge--warn' : 'badge--err';
              return <span className={`badge ${cls}`}>{st}</span>;
            },
          },
        ]}
      />
    </div>
  );
}

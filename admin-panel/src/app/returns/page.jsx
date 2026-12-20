'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

export default function AdminReturnsPage() {
  const { token } = useAdminAuth();
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadReturns = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/returns?limit=100', { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load return requests'));
      const data = await res.json();
      setReturns(data.items || []);
    } catch (err) {
      setError(err.message);
      setReturns([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReturns();
  }, [token]);

  const updateRma = async (rmaId, payload) => {
    setBusyId(rmaId);
    setMsg('');
    setError('');
    try {
      const res = await fetch(`/api/returns/${rmaId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Return update failed'));
      const data = await res.json();
      setMsg(`Updated ${data.rmaNumber} → ${data.status.toUpperCase()}`);
      loadReturns();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="stack stack--lg">
      <div>
        <h1 style={{ fontSize: 'clamp(1.75rem, 2.6vw, 2.2rem)', margin: 0 }}>Returns &amp; RMAs</h1>
        <p className="muted" style={{ margin: '4px 0 0' }}>Approve returns, schedule reverse pickups, restock inventory, and export RMA reports.</p>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}
      {msg && <div className="alert-ok">{msg}</div>}

      <DataTable
        title="Return requests"
        rows={returns}
        loading={loading}
        exportFilename="paniquill-returns"
        searchPlaceholder="Search RMA #, customer, reason…"
        emptyText="No return requests found."
        filters={[
          { key: 'status', label: 'Statuses', options: ['requested', 'approved', 'pickup_scheduled', 'received', 'refunded', 'rejected'] },
          { key: 'resolution', label: 'Resolutions', options: ['refund', 'exchange', 'store_credit'] },
        ]}
        columns={[
          { key: 'rmaNumber', label: 'RMA #', render: (r) => <strong>{r.rmaNumber}</strong> },
          { key: 'orderId', label: 'Order', accessor: (r) => `#${r.orderId.slice(0, 8).toUpperCase()}` },
          { key: 'customer', label: 'Customer', accessor: (r) => r.user?.name || r.order?.address?.name || 'Customer' },
          { key: 'reason', label: 'Reason', accessor: (r) => `${r.reason} (${r.resolution})` },
          { key: 'status', label: 'Status', render: (r) => <span className="tag">{r.status.toUpperCase()}</span> },
          { key: 'restocked', label: 'Restocked', accessor: (r) => (r.restocked ? 'Yes' : 'No') },
          {
            key: 'actions',
            label: '',
            sortable: false,
            exportable: false,
            render: (r) => (
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {r.status === 'requested' && (
                  <>
                    <button type="button" className="btn btn--sm" disabled={busyId === r.id} onClick={() => updateRma(r.id, { status: 'approved' })}>Approve</button>
                    <button type="button" className="btn btn--sm btn--danger" disabled={busyId === r.id} onClick={() => updateRma(r.id, { status: 'rejected' })}>Reject</button>
                  </>
                )}
                {['approved', 'pickup_scheduled'].includes(r.status) && (
                  <button type="button" className="btn btn--sm btn--ghost" disabled={busyId === r.id} onClick={() => updateRma(r.id, { status: 'received', restock: true })}>
                    Received &amp; restock
                  </button>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

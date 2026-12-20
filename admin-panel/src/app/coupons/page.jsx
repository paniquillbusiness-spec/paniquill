'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

export default function AdminCouponsPage() {
  const { token, hasPermission } = useAdminAuth();
  const canWrite = hasPermission(['coupons:write']);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [busy, setBusy] = useState(false);

  const [code, setCode] = useState('');
  const [type, setType] = useState('percent');
  const [value, setValue] = useState('10');
  const [maxUses, setMaxUses] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  const load = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/coupons', { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load coupons'));
      const data = await res.json();
      setItems(data.items || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [token]);

  const createCoupon = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const rawVal = Number(value);
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          type,
          value: type === 'flat' ? Math.round(rawVal * 100) : Math.round(rawVal),
          maxUses: maxUses ? Number(maxUses) : null,
          expiresAt: expiresAt || null,
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not create coupon'));
      setMsg(`Created coupon ${code.trim().toUpperCase()}.`);
      setCode(''); setValue('10'); setMaxUses(''); setExpiresAt('');
      setShowAdd(false);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (c) => {
    setError('');
    try {
      const res = await fetch(`/api/admin/coupons/${c.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ active: !c.active }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not update coupon'));
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  const removeCoupon = async (c) => {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    setError('');
    try {
      const res = await fetch(`/api/admin/coupons/${c.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not delete coupon'));
      setMsg(`Deleted coupon ${c.code}.`);
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="stack stack--lg">
      <div className="adm-head">
        <div>
          <h1 style={{ fontSize: 'clamp(1.7rem, 2.5vw, 2.1rem)', margin: 0 }}>Coupons &amp; Discounts</h1>
          <p className="muted" style={{ margin: '4px 0 0' }}>Create and manage promo codes for shop orders.</p>
        </div>
        {canWrite && (
          <button type="button" className="btn btn--sm" onClick={() => setShowAdd((v) => !v)}>
            {showAdd ? 'Cancel' : 'New coupon'}
          </button>
        )}
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}
      {msg && <div className="alert-ok">{msg}</div>}

      {showAdd && canWrite && (
        <form onSubmit={createCoupon} className="card stack">
          <h3 style={{ margin: 0 }}>Create Promo Code</h3>
          <div className="form-grid">
            <label className="field"><span>Code</span><input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CALM10" /></label>
            <label className="field">
              <span>Discount type</span>
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="percent">Percentage (%)</option>
                <option value="flat">Flat amount (₹)</option>
              </select>
            </label>
            <label className="field"><span>{type === 'percent' ? 'Percent off (1–100)' : 'Amount off (₹)'}</span><input type="number" required min="1" max={type === 'percent' ? 100 : 100000} value={value} onChange={(e) => setValue(e.target.value)} /></label>
            <label className="field"><span>Max uses (optional)</span><input type="number" min="1" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="Unlimited" /></label>
            <label className="field"><span>Expires at (optional)</span><input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></label>
          </div>
          <div>
            <button type="submit" className="btn btn--sm" disabled={busy}>{busy ? 'Saving…' : 'Create coupon'}</button>
          </div>
        </form>
      )}

      <DataTable
        title="Promo codes"
        rows={items}
        loading={loading}
        exportFilename="paniquill-coupons"
        searchPlaceholder="Search coupon code…"
        filters={[
          { key: 'active', label: 'Status', accessor: (c) => (c.active ? 'Active' : 'Disabled'), options: ['Active', 'Disabled'] },
        ]}
        columns={[
          { key: 'code', label: 'Code', render: (c) => <strong style={{ letterSpacing: '0.04em' }}>{c.code}</strong> },
          {
            key: 'discount',
            label: 'Discount',
            accessor: (c) => (c.percentOff > 0 ? `${c.percentOff}% off` : `₹${Math.round((c.amountOffPaise || 0) / 100)} off`),
          },
          { key: 'usage', label: 'Usage', accessor: (c) => `${c.used || 0}${c.maxUses ? ` / ${c.maxUses}` : ''}` },
          { key: 'expiresAt', label: 'Expires', accessor: (c) => (c.expiresAt ? new Date(c.expiresAt).toLocaleDateString('en-IN') : 'Never') },
          {
            key: 'active',
            label: 'Status',
            accessor: (c) => (c.active ? 'Active' : 'Disabled'),
            render: (c) => <span className={`badge ${c.active ? 'badge--ok' : 'badge--err'}`}>{c.active ? 'Active' : 'Disabled'}</span>,
          },
          ...(canWrite ? [{
            key: 'actions',
            label: '',
            sortable: false,
            exportable: false,
            render: (c) => (
              <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => toggleActive(c)}>{c.active ? 'Disable' : 'Enable'}</button>
                <button type="button" className="btn btn--sm btn--danger" onClick={() => removeCoupon(c)}>Delete</button>
              </div>
            ),
          }] : []),
        ]}
      />
    </div>
  );
}

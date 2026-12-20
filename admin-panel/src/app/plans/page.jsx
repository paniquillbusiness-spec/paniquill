'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

const BLANK_PLAN = {
  name: '',
  slug: '',
  badge: '',
  description: '',
  priceRupees: '',
  mrpRupees: '',
  periodDays: '30',
  featuresText: 'Unlimited Anxiety Meter\nDaily Guided Reflections\nMood Mirror & Monthly PDF Reports\n24/7 AI Companion',
  sortOrder: '0',
  active: true,
};

export default function AdminPlansPage() {
  const { token } = useAdminAuth();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(BLANK_PLAN);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (token) loadPlans();
  }, [token]);

  async function loadPlans() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/plans/admin', { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load membership plans'));
      const data = await res.json();
      setPlans(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function openCreate() {
    setEditing('new');
    setForm(BLANK_PLAN);
    setError('');
    setMsg('');
  }

  function openEdit(p) {
    setEditing(p.id);
    setForm({
      name: p.name || '',
      slug: p.slug || '',
      badge: p.badge || '',
      description: p.description || '',
      priceRupees: p.pricePaise != null ? String(p.pricePaise / 100) : '',
      mrpRupees: p.mrpPaise ? String(p.mrpPaise / 100) : '',
      periodDays: String(p.periodDays || 30),
      featuresText: Array.isArray(p.features) ? p.features.join('\n') : '',
      sortOrder: String(p.sortOrder ?? 0),
      active: Boolean(p.active),
    });
    setError('');
    setMsg('');
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      badge: form.badge.trim() || null,
      description: form.description.trim(),
      pricePaise: Math.round((parseFloat(form.priceRupees) || 0) * 100),
      mrpPaise: Math.round((parseFloat(form.mrpRupees) || 0) * 100),
      periodDays: parseInt(form.periodDays, 10) || 30,
      features: form.featuresText.split('\n').map((s) => s.trim()).filter(Boolean),
      sortOrder: parseInt(form.sortOrder, 10) || 0,
      active: form.active,
    };
    try {
      const isNew = editing === 'new';
      const res = await fetch(isNew ? '/api/plans' : `/api/plans/${editing}`, {
        method: isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not save plan'));
      setMsg(isNew ? 'Membership plan created!' : 'Membership plan updated!');
      setEditing(null);
      await loadPlans();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p) {
    if (!confirm(`Delete membership plan "${p.name}"?`)) return;
    try {
      const res = await fetch(`/api/plans/${p.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not delete plan'));
      setMsg(`Deleted "${p.name}".`);
      await loadPlans();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-page">
      <div className="adm-head">
        <div>
          <h2>Membership Plans</h2>
          <p className="muted">Database-driven subscription plans synced directly to the website checkout &amp; 7-day free trial upgrades.</p>
        </div>
        {!editing && (
          <button type="button" className="btn btn--sm" onClick={openCreate}>+ Add Plan</button>
        )}
      </div>

      {msg && <div className="alert-ok" style={{ marginBottom: 14 }}>{msg}</div>}
      {error && <div className="alert-error" role="alert" style={{ marginBottom: 14 }}><span>{error}</span></div>}

      {editing ? (
        <form onSubmit={handleSave} className="card card--white stack" style={{ maxWidth: 780, padding: 26, margin: '0 auto 40px' }}>
          <button type="button" className="back" onClick={() => setEditing(null)}>← Back to plans</button>
          <h3>{editing === 'new' ? 'Create Membership Plan' : 'Edit Membership Plan'}</h3>
          <div className="grid grid--3">
            <label className="field"><span>Plan Name *</span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Monthly Calm Pass" /></label>
            <label className="field"><span>Badge (optional)</span><input value={form.badge} onChange={(e) => setForm({ ...form, badge: e.target.value })} placeholder="Most Popular" /></label>
            <label className="field"><span>Duration (days) *</span><input required type="number" min="1" value={form.periodDays} onChange={(e) => setForm({ ...form, periodDays: e.target.value })} /></label>
          </div>
          <div className="grid grid--3">
            <label className="field"><span>Selling Price (₹) *</span><input required type="number" step="0.01" min="0" value={form.priceRupees} onChange={(e) => setForm({ ...form, priceRupees: e.target.value })} /></label>
            <label className="field"><span>MRP (₹)</span><input type="number" step="0.01" min="0" value={form.mrpRupees} onChange={(e) => setForm({ ...form, mrpRupees: e.target.value })} /></label>
            <label className="field"><span>Display Order</span><input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></label>
          </div>
          <label className="field"><span>Short Description</span><input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Full access to Paniquill Hub tools & monthly progress reports" /></label>
          <label className="field"><span>Included Features (one per line)</span><textarea rows={4} value={form.featuresText} onChange={(e) => setForm({ ...form, featuresText: e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /><span>Active &amp; purchasable by customers</span></label>
          <div className="row" style={{ gap: 10 }}>
            <button type="submit" className="btn" disabled={saving}>{saving ? 'Saving…' : 'Save Plan'}</button>
            <button type="button" className="btn btn--ghost" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <DataTable
          title="Subscription Plans"
          rows={plans}
          loading={loading}
          exportFilename="paniquill-membership-plans"
          searchPlaceholder="Search plan name or description…"
          emptyText='No plans yet. Click "+ Add Plan" to create one.'
          columns={[
            { key: 'name', label: 'Plan', render: (p) => <div><strong>{p.name}</strong>{p.badge && <span className="tag" style={{ marginLeft: 8 }}>{p.badge}</span>}<div className="muted small">{p.description}</div></div> },
            { key: 'periodDays', label: 'Validity', accessor: (p) => `${p.periodDays} days` },
            { key: 'pricePaise', label: 'Price', sortValue: (p) => p.pricePaise, render: (p) => <strong>₹{(p.pricePaise / 100).toFixed(2)}</strong> },
            { key: 'active', label: 'Status', accessor: (p) => (p.active ? 'Active' : 'Draft'), render: (p) => <span className={`badge ${p.active ? 'badge--ok' : 'badge--err'}`}>{p.active ? 'Active' : 'Draft'}</span> },
            {
              key: 'actions', label: 'Actions', sortable: false, exportable: false,
              render: (p) => (
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="btn btn--sm btn--ghost" onClick={() => openEdit(p)}>Edit</button>
                  <button type="button" className="btn btn--sm btn--danger" onClick={() => handleDelete(p)}>Delete</button>
                </div>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}

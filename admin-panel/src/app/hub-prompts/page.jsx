'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';

const CATEGORIES = ['ALL', 'Mindfulness', 'Self-compassion', 'Acceptance', 'Gratitude'];

export default function AdminHubPromptsPage() {
  const { token } = useAdminAuth();
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [prompts, setPrompts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);

  // Edit / Add modal
  const [editingItem, setEditingItem] = useState(null);
  const [formCategory, setFormCategory] = useState('Mindfulness');
  const [formText, setFormText] = useState('');
  const [formStatus, setFormStatus] = useState('approved');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchPrompts();
  }, [selectedCat, token]);

  async function fetchPrompts() {
    try {
      setLoading(true);
      setError(null);
      let url = '/api/hub/admin/prompts';
      if (selectedCat !== 'ALL') url += `?category=${selectedCat}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load prompts');
      const data = await res.json();
      setPrompts(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleOpenCreate() {
    setEditingItem('new');
    setFormCategory(selectedCat === 'ALL' ? 'Mindfulness' : selectedCat);
    setFormText('');
    setFormStatus('approved');
  }

  function handleOpenEdit(p) {
    setEditingItem(p.id);
    setFormCategory(p.category);
    setFormText(p.text);
    setFormStatus(p.status || 'approved');
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const isNew = editingItem === 'new';
    const url = isNew ? '/api/hub/admin/prompts' : `/api/hub/admin/prompts/${editingItem}`;
    const method = isNew ? 'POST' : 'PATCH';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          category: formCategory,
          text: formText.trim(),
          status: formStatus,
        }),
      });

      if (!res.ok) throw new Error('Failed to save prompt');
      setMessage(isNew ? 'Prompt added!' : 'Prompt updated!');
      setEditingItem(null);
      await fetchPrompts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleApproveAll() {
    if (!confirm('Approve all pending draft prompts?')) return;
    try {
      const res = await fetch('/api/hub/admin/prompts/approve-all', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ category: selectedCat === 'ALL' ? undefined : selectedCat }),
      });
      if (!res.ok) throw new Error('Failed to approve prompts');
      setMessage('All draft prompts approved.');
      await fetchPrompts();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this prompt?')) return;
    try {
      const res = await fetch(`/api/hub/admin/prompts/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to delete prompt');
      setMessage('Prompt deleted.');
      await fetchPrompts();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-page">
      <div className="adm-head">
        <div>
          <h2>Journal Hub Daily Reflection Prompts</h2>
          <p className="muted">
            Curate and schedule daily reflection questions served to subscribers in the Anxiety & Mindful Journaling Hub.
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn btn--sm btn--ghost" onClick={handleApproveAll}>
            ✓ Approve All Drafts
          </button>
          <button type="button" className="btn btn--sm" onClick={handleOpenCreate}>
            + Add Prompt
          </button>
        </div>
      </div>

      {message && <div className="notice" style={{ marginBottom: 16 }}>{message}</div>}
      {error && <div className="notice notice--warn" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Category Pills */}
      <div className="adm-nav">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`btn btn--sm ${selectedCat === cat ? '' : 'btn--ghost'}`}
            style={{ borderRadius: 999, minHeight: 36 }}
            onClick={() => setSelectedCat(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Modal */}
      {editingItem && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'grid', placeItems: 'center', zIndex: 1000, padding: 20 }}>
          <div className="card card--white stack" style={{ maxWidth: 540, width: '100%', padding: 28 }}>
            <h3>{editingItem === 'new' ? 'Create Reflection Prompt' : 'Edit Reflection Prompt'}</h3>

            <form onSubmit={handleSave} className="stack">
              <label className="field">
                <span>Theme / Category</span>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
                >
                  <option value="Mindfulness">Mindfulness</option>
                  <option value="Self-compassion">Self-compassion</option>
                  <option value="Acceptance">Acceptance</option>
                  <option value="Gratitude">Gratitude</option>
                </select>
              </label>

              <label className="field">
                <span>Prompt Text *</span>
                <textarea
                  rows={4}
                  required
                  value={formText}
                  onChange={(e) => setFormText(e.target.value)}
                  placeholder="e.g. What is one small moment today that gave you a feeling of calm?"
                />
              </label>

              <label className="field">
                <span>Publication Status</span>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #cbd5e1' }}
                >
                  <option value="approved">Approved & Active</option>
                  <option value="draft">Draft Review</option>
                  <option value="archived">Archived</option>
                </select>
              </label>

              <div className="row" style={{ marginTop: 12 }}>
                <button type="submit" className="btn btn--sm" disabled={saving}>
                  {saving ? 'Saving…' : 'Save Prompt'}
                </button>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost"
                  onClick={() => setEditingItem(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th style={{ width: 160 }}>Category</th>
              <th>Prompt Question</th>
              <th style={{ width: 120 }}>Status</th>
              <th style={{ width: 140 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="4" className="center muted">Loading prompts catalog…</td>
              </tr>
            ) : prompts.length === 0 ? (
              <tr>
                <td colSpan="4" className="center muted">
                  No prompts found in category: {selectedCat}. Click "+ Add Prompt" to create one.
                </td>
              </tr>
            ) : (
              prompts.map((p) => {
                const isApproved = p.status === 'approved';
                return (
                  <tr key={p.id}>
                    <td>
                      <span className="adm-pill">
                        {p.category}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontSize: '0.95rem' }}>{p.text}</span>
                    </td>
                    <td>
                      <span
                        style={{
                          padding: '3px 8px',
                          borderRadius: 999,
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          textTransform: 'capitalize',
                          background: isApproved ? '#dcfce7' : '#fef3c7',
                          color: isApproved ? '#166534' : '#92400e',
                        }}
                      >
                        {p.status || 'draft'}
                      </span>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn--sm btn--ghost"
                          style={{ minHeight: 28, padding: '2px 8px', fontSize: '0.8rem' }}
                          onClick={() => handleOpenEdit(p)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn--sm btn--danger"
                          style={{ minHeight: 28, padding: '2px 8px', fontSize: '0.8rem' }}
                          onClick={() => handleDelete(p.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}


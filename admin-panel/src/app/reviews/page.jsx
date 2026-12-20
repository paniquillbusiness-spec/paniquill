'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';

const STATUS_FILTERS = ['ALL', 'pending', 'approved', 'rejected'];

export default function AdminReviewsPage() {
  const { token } = useAdminAuth();
  const [filter, setFilter] = useState('ALL');
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    fetchReviews();
  }, [filter, token]);

  async function fetchReviews() {
    try {
      setLoading(true);
      setError(null);
      const url = filter === 'ALL' ? '/api/reviews/admin/all' : `/api/reviews/admin/all?status=${filter}`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load reviews');
      const data = await res.json();
      setReviews(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSetStatus(reviewId, status) {
    try {
      const res = await fetch(`/api/reviews/${reviewId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      setMessage(`Review marked as ${status}`);
      await fetchReviews();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(reviewId) {
    if (!confirm('Are you sure you want to permanently delete this review?')) return;
    try {
      const res = await fetch(`/api/reviews/${reviewId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to delete review');
      setMessage('Review deleted.');
      await fetchReviews();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-page">
      <div className="adm-head">
        <div>
          <h2>Product Reviews Moderation</h2>
          <p className="muted">
            Moderate verified customer testimonials, star ratings and feedback before publication.
          </p>
        </div>
      </div>

      {message && <div className="notice" style={{ marginBottom: 16 }}>{message}</div>}
      {error && <div className="notice notice--warn" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Tabs */}
      <div className="adm-nav">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            type="button"
            className={`btn btn--sm ${filter === s ? '' : 'btn--ghost'}`}
            style={{ borderRadius: 999, minHeight: 36, textTransform: 'capitalize' }}
            onClick={() => setFilter(s)}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Customer</th>
              <th>Rating</th>
              <th>Review Text</th>
              <th>Date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" className="center muted">Loading reviews…</td>
              </tr>
            ) : reviews.length === 0 ? (
              <tr>
                <td colSpan="7" className="center muted">No reviews found in this view.</td>
              </tr>
            ) : (
              reviews.map((r) => {
                const isApproved = r.status === 'approved';
                const isRejected = r.status === 'rejected';
                return (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.product?.name || 'Paniquill Store'}</strong>
                    </td>
                    <td>
                      <strong>{r.name || r.displayName || 'Customer'}</strong>
                    </td>
                    <td>
                      <span style={{ color: '#f59e0b', fontSize: '1.1rem' }}>
                        {'★'.repeat(r.rating) + '☆'.repeat(5 - r.rating)}
                      </span>
                    </td>
                    <td style={{ maxWidth: 360 }}>
                      <p style={{ margin: 0, fontSize: '0.9rem' }}>"{r.text}"</p>
                    </td>
                    <td>
                      <span className="muted small">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td>
                      <span
                        style={{
                          padding: '3px 8px',
                          borderRadius: 999,
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          textTransform: 'capitalize',
                          background: isApproved ? '#dcfce7' : isRejected ? '#fee2e2' : '#fef3c7',
                          color: isApproved ? '#166534' : isRejected ? '#dc2626' : '#92400e',
                        }}
                      >
                        {r.status || 'Pending'}
                      </span>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        {!isApproved && (
                          <button
                            type="button"
                            className="btn btn--sm"
                            style={{ minHeight: 28, padding: '2px 8px', fontSize: '0.8rem', background: '#059669', borderColor: '#059669' }}
                            onClick={() => handleSetStatus(r.id, 'approved')}
                          >
                            Approve
                          </button>
                        )}
                        {!isRejected && (
                          <button
                            type="button"
                            className="btn btn--sm btn--ghost"
                            style={{ minHeight: 28, padding: '2px 8px', fontSize: '0.8rem' }}
                            onClick={() => handleSetStatus(r.id, 'rejected')}
                          >
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn--sm btn--danger"
                          style={{ minHeight: 28, padding: '2px 8px', fontSize: '0.8rem' }}
                          onClick={() => handleDelete(r.id)}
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


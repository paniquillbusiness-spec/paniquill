'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';

export default function AdminInquiriesPage() {
  const { token } = useAdminAuth();
  const [activeTab, setActiveTab] = useState('contact'); // 'contact' | 'careers'
  const [messages, setMessages] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (activeTab === 'contact') {
      fetchMessages();
    } else {
      fetchApplications();
    }
  }, [activeTab, token]);

  async function fetchMessages() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/contact', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load contact messages');
      const data = await res.json();
      setMessages(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function fetchApplications() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/careers/admin/applications', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load applications');
      const data = await res.json();
      setApplications(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleMessageHandled(msg) {
    try {
      const res = await fetch(`/api/contact/${msg.id}/read`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ handled: !msg.handled }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      await fetchMessages();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteMessage(id) {
    if (!confirm('Delete this message?')) return;
    try {
      const res = await fetch(`/api/contact/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to delete message');
      setNotice('Message deleted.');
      await fetchMessages();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleToggleAppHandled(app) {
    try {
      const res = await fetch(`/api/careers/admin/applications/${app.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ handled: !app.handled }),
      });
      if (!res.ok) throw new Error('Failed to update application');
      await fetchApplications();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-page">
      <div className="adm-head">
        <div>
          <h2>Communications & Enquiries</h2>
          <p className="muted">Review contact inquiries, customer support questions and incoming career applications.</p>
        </div>
      </div>

      {notice && <div className="notice" style={{ marginBottom: 16 }}>{notice}</div>}
      {error && <div className="notice notice--warn" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Tabs */}
      <div className="adm-nav">
        <button
          type="button"
          className={`btn btn--sm ${activeTab === 'contact' ? '' : 'btn--ghost'}`}
          style={{ borderRadius: 999, minHeight: 36 }}
          onClick={() => setActiveTab('contact')}
        >
          ✉️ Customer Enquiries ({messages.length})
        </button>
        <button
          type="button"
          className={`btn btn--sm ${activeTab === 'careers' ? '' : 'btn--ghost'}`}
          style={{ borderRadius: 999, minHeight: 36 }}
          onClick={() => setActiveTab('careers')}
        >
          💼 Career Applications ({applications.length})
        </button>
      </div>

      {/* Contact Messages Table */}
      {activeTab === 'contact' ? (
        <div className="table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Sender</th>
                <th>Topic</th>
                <th>Message Content</th>
                <th>Received Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="center muted">Loading messages…</td>
                </tr>
              ) : messages.length === 0 ? (
                <tr>
                  <td colSpan="6" className="center muted">No contact messages received yet.</td>
                </tr>
              ) : (
                messages.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <strong>{m.name}</strong>
                      <br />
                      <small className="muted">{m.email}</small>
                      {m.phone && <><br /><small className="muted">📞 {m.phone}</small></>}
                    </td>
                    <td>
                      <span className="adm-pill" style={{ textTransform: 'capitalize' }}>
                        {m.topic || 'General'}
                      </span>
                    </td>
                    <td style={{ maxWidth: 400 }}>
                      <p style={{ margin: 0, fontSize: '0.9rem', whiteSpace: 'pre-wrap' }}>{m.message}</p>
                    </td>
                    <td>
                      <span className="muted small">
                        {new Date(m.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleToggleMessageHandled(m)}
                        style={{
                          padding: '3px 8px',
                          borderRadius: 999,
                          border: 0,
                          cursor: 'pointer',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          background: m.handled ? '#dcfce7' : '#fee2e2',
                          color: m.handled ? '#166534' : '#dc2626',
                        }}
                      >
                        {m.handled ? '✓ Responded' : '● Needs Reply'}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn--sm btn--danger"
                        style={{ minHeight: 28, padding: '2px 8px', fontSize: '0.8rem' }}
                        onClick={() => handleDeleteMessage(m.id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* Careers Applications Table */
        <div className="table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Applicant</th>
                <th>Position</th>
                <th>Resume / Link</th>
                <th>Cover Note</th>
                <th>Applied On</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className="center muted">Loading applications…</td>
                </tr>
              ) : applications.length === 0 ? (
                <tr>
                  <td colSpan="6" className="center muted">No job applications submitted yet.</td>
                </tr>
              ) : (
                applications.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <strong>{a.name}</strong>
                      <br />
                      <small className="muted">{a.email}</small>
                    </td>
                    <td>
                      <strong>{a.roleTitle}</strong>
                    </td>
                    <td>
                      {a.link ? (
                        <a
                          href={a.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn--sm btn--ghost"
                          style={{ minHeight: 28, padding: '2px 8px', fontSize: '0.8rem' }}
                        >
                          📄 View Portfolio/CV
                        </a>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td style={{ maxWidth: 360 }}>
                      <p style={{ margin: 0, fontSize: '0.88rem' }}>{a.note}</p>
                    </td>
                    <td>
                      <span className="muted small">
                        {new Date(a.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleToggleAppHandled(a)}
                        style={{
                          padding: '3px 8px',
                          borderRadius: 999,
                          border: 0,
                          cursor: 'pointer',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          background: a.handled ? '#dcfce7' : '#fef3c7',
                          color: a.handled ? '#166534' : '#92400e',
                        }}
                      >
                        {a.handled ? '✓ Reviewed' : '● New'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}


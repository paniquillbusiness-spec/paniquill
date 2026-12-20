'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';

export default function AdminAuditPage() {
  const { token } = useAdminAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchLogs();
  }, [token]);

  async function fetchLogs() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/admin/audit?limit=100', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load audit logs');
      const data = await res.json();
      setLogs(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin-page">
      <div className="adm-head">
        <div>
          <h2>Security & Staff Action Audit Log</h2>
          <p className="muted">
            Immutable log recording administrative access, inventory updates, refunds and user permission modifications.
          </p>
        </div>
        <button type="button" className="btn btn--sm btn--ghost" onClick={fetchLogs}>
          ↻ Refresh Logs
        </button>
      </div>

      {error && <div className="notice notice--warn" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Staff Member</th>
              <th>Account Tier</th>
              <th>Action / Method</th>
              <th>Endpoint / Resource</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6" className="center muted">Loading security audit records…</td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan="6" className="center muted">No audit log records recorded yet.</td>
              </tr>
            ) : (
              logs.map((log) => {
                const date = new Date(log.at);
                const isDelete = log.method === 'DELETE';
                const isPatch = log.method === 'PATCH' || log.method === 'PUT';
                return (
                  <tr key={log.id}>
                    <td>
                      <strong>
                        {date.toLocaleDateString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </strong>{' '}
                      <small className="muted">
                        {date.toLocaleTimeString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </small>
                    </td>
                    <td>
                      <strong>{log.actorEmail || 'System'}</strong>
                    </td>
                    <td>
                      <span className="adm-pill">{log.actorRole || 'ADMIN'}</span>
                    </td>
                    <td>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 4,
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          background: isDelete ? '#fee2e2' : isPatch ? '#fef3c7' : '#e0f2fe',
                          color: isDelete ? '#dc2626' : isPatch ? '#92400e' : '#0369a1',
                        }}
                      >
                        {log.method}
                      </span>
                    </td>
                    <td>
                      <code style={{ fontSize: '0.85rem' }}>{log.path}</code>
                    </td>
                    <td>
                      <span style={{ color: log.status < 400 ? '#166534' : '#dc2626', fontWeight: 600 }}>
                        {log.status}
                      </span>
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


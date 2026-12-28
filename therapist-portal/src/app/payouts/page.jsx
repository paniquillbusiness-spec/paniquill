'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTherapistAuth } from '../../lib/auth';
import ContainerLoader from '../../components/ContainerLoader';

export default function TherapistPayoutsPage() {
  const { token } = useTherapistAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchPayouts();
  }, [token]);

  async function fetchPayouts() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/therapist/payouts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to load payout history');
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const payouts = data?.payouts || [];
  const sessionPayouts = data?.sessionPayouts || [];
  const bank = data?.therapist || {};
  const cycleLabel = (bank.payoutCycle === 'DAILY' || bank.payoutCycle === 'SESSION')
    ? 'Daily (Next day 10am IST after approval)'
    : bank.payoutCycle === 'WEEKLY'
      ? 'Weekly (Every Monday 10am IST)'
      : 'Monthly (1st of month 10am IST)';

  return (
    <div className="therapist-payouts stack--lg">
      <div className="page-head">
        <div>
          <h1 className="page-title">Payouts</h1>
          <p className="page-sub">
            Completed session earnings, platform commission, and monthly NEFT bank settlements.
          </p>
        </div>
      </div>

      {error && <div className="alert-error" role="alert">{error}</div>}

      {/* Bank Account Info Card */}
      <div className="card pay-card" style={{ maxWidth: 720 }}>
        <div className="card-head-row">
          <h3 className="card-heading">Settlement bank account</h3>
          <Link href="/profile" className="btn btn--sm btn--ghost">
            Edit bank info
          </Link>
        </div>

        <div className="bank-grid">
          <div>
            <span className="muted small">Bank name</span>
            <strong>{bank.bankName || 'Not configured'}</strong>
          </div>
          <div>
            <span className="muted small">Account number</span>
            <strong>{bank.bankAccountNo ? '••••' + bank.bankAccountNo.slice(-4) : '—'}</strong>
          </div>
          <div>
            <span className="muted small">IFSC code</span>
            <strong>{bank.bankIfsc || '—'}</strong>
          </div>
          <div>
            <span className="muted small">PAN number</span>
            <strong>{bank.panNumber || '—'}</strong>
          </div>
          <div>
            <span className="muted small">Payout cycle</span>
            <strong>{cycleLabel}</strong>
          </div>
        </div>
      </div>

      {/* Session-Wise Payouts Table */}
      <div className="card pay-card">
        <h3 className="card-heading">Session-wise payouts</h3>
        <p className="muted small" style={{ margin: '0 0 8px' }}>
          Each paid session shows its Session ID, recorded duration, approval status, and release reference.
        </p>
        <div className="table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Session ID</th>
                <th>Client &amp; Date</th>
                <th>Duration</th>
                <th>Net Payout</th>
                <th>Status</th>
                <th>Release / UTR</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6"><ContainerLoader compact label="Loading session payouts…" /></td></tr>
              ) : sessionPayouts.length === 0 ? (
                <tr><td colSpan="6" className="center muted">No session-wise payouts yet.</td></tr>
              ) : (
                sessionPayouts.map((sp) => (
                  <tr key={sp.id}>
                    <td><strong style={{ fontFamily: 'monospace' }}>{sp.sessionCode}</strong></td>
                    <td>
                      <div>{sp.customerName || 'Client'}</div>
                      <small className="muted">{sp.startsAt ? new Date(sp.startsAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</small>
                    </td>
                    <td>{sp.actualDurationMins != null ? `${sp.actualDurationMins} min` : '—'}</td>
                    <td><strong>₹{((sp.netPaise || 0) / 100).toLocaleString('en-IN')}</strong></td>
                    <td><span className={`pill ${sp.status === 'RELEASED' ? 'pill--paid' : 'pill--warn'}`}>{String(sp.status || '').replace(/_/g, ' ')}</span></td>
                    <td>
                      {sp.utr ? <code>{sp.utr}</code> : sp.scheduledReleaseAt ? <small className="muted">Scheduled {new Date(sp.scheduledReleaseAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</small> : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payouts Table */}
      <div className="card pay-card">
        <h3 className="card-heading">Monthly settlement records</h3>
        <p className="muted small" style={{ margin: '0 0 8px' }}>
          As per clinician agreement, therapist fees are settled at each month-end via direct bank transfer.
        </p>

        <div className="table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Sessions</th>
                <th>Gross</th>
                <th>Commission</th>
                <th>Net payable</th>
                <th>Status</th>
                <th>Settlement</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7"><ContainerLoader compact label="Loading payout records…" /></td>
                </tr>
              ) : payouts.length === 0 ? (
                <tr>
                  <td colSpan="7" className="center muted">
                    No completed sessions yet for this period. Completed sessions appear here automatically.
                  </td>
                </tr>
              ) : (
                payouts.map((p) => {
                  const isPaid = p.status === 'PAID';
                  return (
                    <tr key={p.month}>
                      <td><strong>{p.month}</strong></td>
                      <td><strong>{p.completedSessions}</strong> sessions</td>
                      <td>₹{(p.grossPaise / 100).toLocaleString('en-IN')}</td>
                      <td>
                        <span className="pill pill--warn">{p.commissionPct}%</span>
                        <br />
                        <small className="muted">-₹{(p.commissionPaise / 100).toLocaleString('en-IN')}</small>
                      </td>
                      <td><strong style={{ fontSize: '1rem', color: 'var(--ink)' }}>₹{(p.netPaise / 100).toLocaleString('en-IN')}</strong></td>
                      <td>
                        <span className={`pill ${isPaid ? 'pill--paid' : 'pill--warn'}`}>
                          {isPaid ? 'Settled' : 'Month-end'}
                        </span>
                      </td>
                      <td>
                        {isPaid ? (
                          <div>
                            <span className="small">Settled {p.settlement?.settledAt?.slice(0, 10)}</span>
                            {p.settlement?.utr && (
                              <><br /><small className="muted">UTR: <code>{p.settlement.utr}</code></small></>
                            )}
                          </div>
                        ) : (
                          <span className="muted small">Pending month-end closing</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      <style jsx>{`
        .therapist-payouts { display: flex; flex-direction: column; gap: 20px; }
        .page-title { font-family: var(--font-head); font-size: clamp(1.85rem, 2.6vw, 2.3rem); font-weight: 500; margin: 0; color: var(--ink); line-height: 1.1; }
        .page-sub { color: var(--muted); font-size: 0.88rem; margin: 5px 0 0; }
        .pay-card { background: var(--paper); border: 1px solid var(--border); border-radius: 22px; padding: 24px; display: flex; flex-direction: column; gap: 14px; }
        .card-head-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
        .card-heading { font-family: var(--font-head); font-size: 1.35rem; font-weight: 500; margin: 0; color: var(--ink); }
        .bank-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
        .bank-grid div { display: flex; flex-direction: column; gap: 3px; background: var(--sand); padding: 12px 14px; border-radius: 14px; }
        .bank-grid strong { color: var(--ink); font-size: 0.9rem; }
        .pill { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 0.74rem; font-weight: 600; }
        .pill--paid { background: var(--sage); color: var(--ink); }
        .pill--warn { background: var(--apricot); color: var(--ink); }
        .alert-error { background: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid var(--danger); color: var(--danger); padding: 12px 16px; border-radius: 12px; font-size: 0.84rem; }
        @media (max-width: 900px) { .bank-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 560px) { .bank-grid { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
}


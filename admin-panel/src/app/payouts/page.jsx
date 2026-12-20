'use client';
import { useState, useEffect, useMemo } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';

const CYCLE_LABELS = {
  DAILY: 'Daily (Next Day 10am IST)',
  WEEKLY: 'Weekly (Mon 10am IST)',
  MONTHLY: 'Monthly (1st 10am IST)',
};

const RESOLUTIONS = [
  { id: 'FREE_RESCHEDULE', label: 'Courtesy Reschedule (₹0)', desc: 'Customer gets 1 free rebooking; therapist payout held until completed.' },
  { id: 'PARTIAL_REFUND_50', label: '50% Refund + 50% Wait Fee', desc: 'Refund 50% to customer; pay therapist 50% wait-time fee.' },
  { id: 'NO_REFUND_PAY_THERAPIST', label: 'No Refund — Pay Therapist Full', desc: 'Customer missed past 1-hr window; therapist receives full net payout.' },
  { id: 'FULL_REFUND_THERAPIST_NOSHOW', label: '100% Refund (Therapist No-Show / Tech)', desc: 'Full refund to customer; ₹0 payout to therapist.' },
];

function fmtIst(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function rupees(paise) {
  return '₹' + ((paise || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export default function AdminPayoutsPage() {
  const { token } = useAdminAuth();
  const [view, setView] = useState('sessions'); // 'sessions' | 'monthly'
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  // Session-wise state
  const [sessions, setSessions] = useState([]);
  const [therapists, setTherapists] = useState([]);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [filterTherapist, setFilterTherapist] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchQ, setSearchQ] = useState('');

  // Monthly state
  const [monthlyPayouts, setMonthlyPayouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Modals
  const [detailSession, setDetailSession] = useState(null);
  const [settlingItem, setSettlingItem] = useState(null);
  const [releasingSession, setReleasingSession] = useState(null);
  const [resolvingSession, setResolvingSession] = useState(null);
  const [utrNumber, setUtrNumber] = useState('');
  const [settleNotes, setSettleNotes] = useState('');
  const [resolutionChoice, setResolutionChoice] = useState('FREE_RESCHEDULE');
  const [resolutionNote, setResolutionNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 4500);
    return () => clearTimeout(t);
  }, [message]);

  async function loadAll() {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);
      if (filterTherapist !== 'ALL') qs.set('therapistId', filterTherapist);
      if (filterStatus !== 'ALL') qs.set('status', filterStatus);

      const [sessRes, monRes] = await Promise.all([
        fetch(`/api/admin/payouts/sessions?${qs.toString()}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/admin/payouts?month=${selectedMonth}`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (!sessRes.ok) throw new Error(await parseApiError(sessRes, 'Failed to load session payouts'));
      const sessData = await sessRes.json();
      setSessions(sessData.items || []);
      setTherapists(sessData.therapists || []);
      if (monRes.ok) {
        const monData = await monRes.json();
        setMonthlyPayouts(monData.report || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token) loadAll();
  }, [token, selectedMonth, fromDate, toDate, filterTherapist, filterStatus]);

  const visibleSessions = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) =>
      `${s.sessionId} ${s.bookingId} ${s.therapistName} ${s.customerName} ${s.customerEmail} ${s.paymentRef || ''} ${s.utr || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [sessions, searchQ]);

  async function handleCycleChange(therapistId, payoutCycle) {
    setError('');
    try {
      const res = await fetch(`/api/admin/therapists/${therapistId}/payout-cycle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ payoutCycle }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to update payout cycle'));
      setMessage(`Updated payout cycle to ${CYCLE_LABELS[payoutCycle]}`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleApprove(item) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/payouts/sessions/${item.bookingId}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to approve payout'));
      const data = await res.json();
      setMessage(
        data.autoReleased
          ? `Approved & auto-released ${item.sessionId} (Per-Session cycle).`
          : `Approved ${item.sessionId} — scheduled auto-release on ${fmtIst(data.scheduledReleaseAt)} IST (${data.cycle}).`
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleReleaseSubmit(e) {
    e.preventDefault();
    if (!releasingSession) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/payouts/sessions/${releasingSession.bookingId}/release`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ utr: utrNumber.trim(), notes: settleNotes.trim() || undefined }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to release payout'));
      setMessage(`Released ${releasingSession.sessionId} with UTR ${utrNumber.trim()}`);
      setReleasingSession(null);
      setUtrNumber('');
      setSettleNotes('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleResolveSubmit(e) {
    e.preventDefault();
    if (!resolvingSession) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/bookings/${resolvingSession.bookingId}/resolve-noshow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ resolution: resolutionChoice, note: resolutionNote.trim() }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to apply no-show resolution'));
      setMessage(`Resolution applied to ${resolvingSession.sessionId}`);
      setResolvingSession(null);
      setResolutionNote('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleExportCsv() {
    try {
      const qs = new URLSearchParams();
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);
      if (filterTherapist !== 'ALL') qs.set('therapistId', filterTherapist);
      if (filterStatus !== 'ALL') qs.set('status', filterStatus);
      const res = await fetch(`/api/admin/payouts/export?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to export audit report');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `paniquill-payout-audit-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  function applyLast7Days() {
    const end = new Date();
    const start = new Date(Date.now() - 7 * 86400000);
    setFromDate(start.toISOString().slice(0, 10));
    setToDate(end.toISOString().slice(0, 10));
  }

  async function handleMonthlySettle(e) {
    e.preventDefault();
    if (!settlingItem) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin/payouts/settle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          therapistId: settlingItem.therapistId,
          month: selectedMonth,
          utr: utrNumber.trim() || undefined,
          notes: settleNotes.trim() || undefined,
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to record settlement'));
      setMessage(`Monthly settlement recorded for ${settlingItem.therapistName}`);
      setSettlingItem(null);
      setUtrNumber('');
      setSettleNotes('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const unpaidSessions = visibleSessions.filter((r) => r.payoutStatus !== 'RELEASED' && r.payoutStatus !== 'CANCELLED');
  const paidSessions = visibleSessions.filter((r) => r.payoutStatus === 'RELEASED');
  const totalGross = visibleSessions.reduce((s, r) => s + (r.grossPaise || 0), 0);
  const totalCommission = visibleSessions.reduce((s, r) => s + (r.commissionPaise || 0), 0);
  const pendingNet = unpaidSessions.reduce((s, r) => s + (r.netPaise || 0), 0);
  const alreadyPaidNet = paidSessions.reduce((s, r) => s + (r.netPaise || 0), 0);
  const pendingApprovalCount = visibleSessions.filter((r) => r.payoutStatus === 'PENDING_APPROVAL').length;

  return (
    <div className="admin-page stack">
      <div className="adm-head">
        <div>
          <h2>Therapist Payouts &amp; Weekly Audit</h2>
          <p className="muted">
            Configure per-therapist payout cycles (Per Session, Weekly, Monthly), verify session attendance &amp; duration, resolve no-shows, approve auto-releases, and export complete audit CSVs.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className={`btn btn--sm ${view === 'sessions' ? '' : 'btn--ghost'}`} onClick={() => setView('sessions')}>
            Session-Wise &amp; Audit
          </button>
          <button type="button" className={`btn btn--sm ${view === 'monthly' ? '' : 'btn--ghost'}`} onClick={() => setView('monthly')}>
            Monthly Summary
          </button>
          <button type="button" className="btn btn--sm btn--ghost" onClick={handleExportCsv}>
            ↓ Export Audit CSV
          </button>
        </div>
      </div>

      {message && <div className="alert-ok" role="status">{message}</div>}
      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}

      {/* KPI Cards */}
      <div className="grid grid--4">
        <div className="card card--white stack" style={{ padding: 18 }}>
          <span className="muted small">Paid Sessions</span>
          <strong style={{ fontSize: '1.7rem', color: 'var(--ink)' }}>{visibleSessions.length}</strong>
          <span className="small muted">{pendingApprovalCount} awaiting approval</span>
        </div>
        <div className="card card--white stack" style={{ padding: 18 }}>
          <span className="muted small">Gross Session Revenue</span>
          <strong style={{ fontSize: '1.7rem', color: 'var(--ink)' }}>{rupees(totalGross)}</strong>
          <span className="small muted">Client payments</span>
        </div>
        <div className="card card--white stack" style={{ padding: 18 }}>
          <span className="muted small">Paniquill Commission</span>
          <strong style={{ fontSize: '1.7rem', color: '#1f5c35' }}>{rupees(totalCommission)}</strong>
          <span className="small muted">Platform fee</span>
        </div>
        <div className="card card--white stack" style={{ padding: 18 }}>
          <span className="muted small">Unpaid Net Payable</span>
          <strong style={{ fontSize: '1.7rem', color: 'var(--terracotta)' }}>{rupees(pendingNet)}</strong>
          <span className="small muted">Already paid: {rupees(alreadyPaidNet)} ({paidSessions.length})</span>
        </div>
      </div>

      {/* Per-Therapist Payout Cycle Preferences */}
      <div className="card card--white stack" style={{ padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h4 style={{ margin: 0 }}>Per-Therapist Payout Cycle</h4>
            <p className="muted small" style={{ margin: '2px 0 0' }}>
              Set each therapist&apos;s requested payout schedule. After Admin approval, payouts auto-release on their schedule.
            </p>
          </div>
        </div>
        <div className="cycle-grid">
          {therapists.map((t) => (
            <div key={t.id} className="cycle-card">
              <div>
                <strong>{t.name}</strong>
                <div className="muted small">{t.commissionPct ?? 20}% commission</div>
              </div>
              <select
                data-no-dirty="true"
                value={t.payoutCycle === 'SESSION' ? 'DAILY' : (t.payoutCycle || 'MONTHLY')}
                onChange={(e) => handleCycleChange(t.id, e.target.value)}
              >
                <option value="DAILY">Daily (Next Day 10am)</option>
                <option value="WEEKLY">Weekly (Mon 10am)</option>
                <option value="MONTHLY">Monthly (1st 10am)</option>
              </select>
            </div>
          ))}
        </div>
      </div>

      {view === 'sessions' ? (
        <div className="card card--white stack" style={{ padding: 20 }}>
          {/* Filters */}
          <div className="filter-bar">
            <input
              type="search"
              data-no-dirty="true"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search Session ID (PQ-SES-…), client, therapist, UTR…"
              style={{ flex: '1 1 240px' }}
            />
            <input type="date" data-no-dirty="true" value={fromDate} onChange={(e) => setFromDate(e.target.value)} title="From date" />
            <input type="date" data-no-dirty="true" value={toDate} onChange={(e) => setToDate(e.target.value)} title="To date" />
            <button type="button" className="btn btn--sm btn--ghost" onClick={applyLast7Days}>Last 7 Days</button>
            <select data-no-dirty="true" value={filterTherapist} onChange={(e) => setFilterTherapist(e.target.value)}>
              <option value="ALL">All Therapists</option>
              {therapists.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <select data-no-dirty="true" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="ALL">All Statuses</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="APPROVED">Approved (Scheduled)</option>
              <option value="RELEASED">Released</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Session ID</th>
                  <th>Therapist</th>
                  <th>Customer</th>
                  <th>Net Payout</th>
                  <th>Payout Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="center muted">Loading session payouts…</td></tr>
                ) : visibleSessions.length === 0 ? (
                  <tr><td colSpan={6} className="center muted">No paid sessions match this filter.</td></tr>
                ) : (
                  visibleSessions.map((s) => (
                    <tr key={s.bookingId} style={{ cursor: 'pointer' }} onClick={() => setDetailSession(s)}>
                      <td>
                        <strong style={{ fontFamily: 'monospace', color: 'var(--terracotta)' }}>{s.sessionId}</strong>
                        <div className="muted small">{fmtIst(s.startsAt)}</div>
                      </td>
                      <td>
                        <strong>{s.therapistName}</strong>
                        <div><span className="pill">{s.payoutCycle === 'SESSION' ? 'DAILY' : s.payoutCycle}</span></div>
                      </td>
                      <td>{s.customerName || 'Client'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}><strong>{rupees(s.netPaise)}</strong></td>
                      <td>
                        <span className={`pill pill--${String(s.payoutStatus || '').toLowerCase()}`}>
                          {s.payoutStatus === 'RELEASED' ? 'PAID' : String(s.payoutStatus || 'PENDING_APPROVAL').replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn--sm btn--ghost" onClick={() => setDetailSession(s)}>
                            Details
                          </button>
                          {s.payoutStatus === 'PENDING_APPROVAL' && (
                            <button type="button" className="btn btn--sm" disabled={busy} onClick={() => handleApprove(s)}>
                              Approve
                            </button>
                          )}
                          {s.payoutStatus !== 'RELEASED' && s.payoutStatus !== 'CANCELLED' && (
                            <button
                              type="button"
                              className="btn btn--sm btn--ghost"
                              onClick={() => { setReleasingSession(s); setUtrNumber(''); setSettleNotes(''); }}
                            >
                              Mark Paid
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card card--white stack" style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <h4 style={{ margin: 0 }}>Monthly Settlement Summary</h4>
            <input type="month" data-no-dirty="true" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} />
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Therapist</th>
                  <th>Completed</th>
                  <th>Gross</th>
                  <th>Commission</th>
                  <th>Net Payable</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {monthlyPayouts.length === 0 ? (
                  <tr><td colSpan={7} className="center muted">No monthly payout rows for {selectedMonth}.</td></tr>
                ) : (
                  monthlyPayouts.map((p) => (
                    <tr key={p.therapistId}>
                      <td><strong>{p.therapistName}</strong></td>
                      <td>{p.completedCount}</td>
                      <td>{rupees(p.grossCompletedPaise)}</td>
                      <td>{rupees(p.commissionPaise)} ({p.commissionPct}%)</td>
                      <td><strong>{rupees(p.netPaise)}</strong></td>
                      <td><span className="pill">{p.status}</span></td>
                      <td>
                        {p.status !== 'PAID' && p.netPaise > 0 && (
                          <button type="button" className="btn btn--sm" onClick={() => { setSettlingItem(p); setUtrNumber(''); setSettleNotes(''); }}>
                            Mark Settled
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Complete Session Payout Detail Modal */}
      {detailSession && (
        <div className="modal-bg" onClick={() => setDetailSession(null)}>
          <div className="card card--white stack modal-box" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <h3 style={{ margin: 0, fontFamily: 'monospace' }}>{detailSession.sessionId}</h3>
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setDetailSession(null)}>✕ Close</button>
            </div>
            <div className="bank-box">
              <div><strong>Booking UUID:</strong> <code>{detailSession.bookingId}</code></div>
              <div><strong>Client:</strong> {detailSession.customerName || 'Client'} ({detailSession.customerEmail || '—'})</div>
              <div><strong>Therapist:</strong> {detailSession.therapistName} ({detailSession.therapistEmail || '—'})</div>
              <div><strong>Scheduled:</strong> {fmtIst(detailSession.startsAt)} – {fmtIst(detailSession.endsAt)} IST</div>
              <div><strong>Therapist Joined:</strong> {fmtIst(detailSession.therapistJoinedAt)} · <strong>Customer Joined:</strong> {fmtIst(detailSession.customerJoinedAt)}</div>
              <div><strong>Actual Duration:</strong> {detailSession.actualDurationMins != null ? `${detailSession.actualDurationMins} min` : 'Not logged'} · <strong>Attendance:</strong> {String(detailSession.attendanceStatus || 'PENDING').replace(/_/g, ' ')}</div>
              <div><strong>Payment Ref:</strong> <code>{detailSession.paymentRef || '—'}</code> · <strong>Gross:</strong> {rupees(detailSession.grossPaise)} · <strong>Commission ({detailSession.commissionPct}%):</strong> {rupees(detailSession.commissionPaise)} · <strong>Net:</strong> <strong>{rupees(detailSession.netPaise)}</strong></div>
              <div><strong>Payout Status:</strong> {detailSession.payoutStatus === 'RELEASED' ? 'PAID (Excluded from future bills)' : detailSession.payoutStatus} · <strong>Cycle:</strong> {detailSession.payoutCycle === 'SESSION' ? 'DAILY' : detailSession.payoutCycle}</div>
              <div><strong>Scheduled Release:</strong> {fmtIst(detailSession.scheduledReleaseAt)} · <strong>Released At:</strong> {fmtIst(detailSession.releasedAt)} · <strong>UTR:</strong> <code>{detailSession.utr || '—'}</code></div>
              <div><strong>Bank:</strong> {detailSession.bankName || '—'} · <strong>A/C:</strong> {detailSession.bankAccountNo || '—'} · <strong>IFSC:</strong> {detailSession.bankIfsc || '—'} · <strong>PAN:</strong> {detailSession.panNumber || '—'}</div>
              {detailSession.resolutionType && detailSession.resolutionType !== 'NONE' && (
                <div><strong>No-Show Resolution:</strong> {detailSession.resolutionType.replace(/_/g, ' ')} {detailSession.resolutionNote ? `— ${detailSession.resolutionNote}` : ''}</div>
              )}
            </div>
            {detailSession.payoutStatus !== 'RELEASED' && detailSession.payoutStatus !== 'CANCELLED' && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                {detailSession.payoutStatus === 'PENDING_APPROVAL' && (
                  <button type="button" className="btn btn--sm" disabled={busy} onClick={() => { const s = detailSession; setDetailSession(null); handleApprove(s); }}>
                    Approve (Schedule Auto-Release)
                  </button>
                )}
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => { const s = detailSession; setDetailSession(null); setReleasingSession(s); setUtrNumber(''); setSettleNotes(''); }}>
                  Mark Paid (UTR)
                </button>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => { const s = detailSession; setDetailSession(null); setResolvingSession(s); setResolutionChoice('FREE_RESCHEDULE'); setResolutionNote(''); }}>
                  No-Show Resolution
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Release Now UTR Modal */}
      {releasingSession && (
        <div className="modal-bg" onClick={() => !busy && setReleasingSession(null)}>
          <form onSubmit={handleReleaseSubmit} className="card card--white stack modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Release Payout · {releasingSession.sessionId}</h3>
            <p className="muted small" style={{ margin: 0 }}>
              {releasingSession.therapistName} · Net Payable: <strong>{rupees(releasingSession.netPaise)}</strong>
            </p>
            <div className="bank-box">
              <div><strong>Bank:</strong> {releasingSession.bankName || '—'} · <strong>IFSC:</strong> {releasingSession.bankIfsc || '—'}</div>
              <div><strong>Account:</strong> {releasingSession.bankAccountNo || '—'} · <strong>PAN:</strong> {releasingSession.panNumber || '—'}</div>
            </div>
            <label className="field">
              <span>Bank Transfer UTR / Reference *</span>
              <input type="text" required value={utrNumber} onChange={(e) => setUtrNumber(e.target.value)} placeholder="e.g. IMPS4352198001" />
            </label>
            <label className="field">
              <span>Audit Notes (optional)</span>
              <input type="text" value={settleNotes} onChange={(e) => setSettleNotes(e.target.value)} placeholder="Transferred via HDFC IMPS" />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setReleasingSession(null)}>Cancel</button>
              <button type="submit" className="btn btn--sm" disabled={busy}>{busy ? 'Releasing…' : 'Confirm Release'}</button>
            </div>
          </form>
        </div>
      )}

      {/* No-Show Resolution Modal */}
      {resolvingSession && (
        <div className="modal-bg" onClick={() => !busy && setResolvingSession(null)}>
          <form onSubmit={handleResolveSubmit} className="card card--white stack modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>No-Show / Dispute Resolution · {resolvingSession.sessionId}</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Client: <strong>{resolvingSession.customerName}</strong> · Therapist: <strong>{resolvingSession.therapistName}</strong>
            </p>
            <div className="stack" style={{ gap: 8 }}>
              {RESOLUTIONS.map((r) => (
                <label key={r.id} className="res-opt">
                  <input type="radio" name="res" value={r.id} checked={resolutionChoice === r.id} onChange={() => setResolutionChoice(r.id)} />
                  <div>
                    <strong>{r.label}</strong>
                    <div className="muted small">{r.desc}</div>
                  </div>
                </label>
              ))}
            </div>
            <label className="field">
              <span>Resolution Note (for audit log)</span>
              <input type="text" value={resolutionNote} onChange={(e) => setResolutionNote(e.target.value)} placeholder="e.g. First-time courtesy reschedule granted" />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setResolvingSession(null)}>Cancel</button>
              <button type="submit" className="btn btn--sm" disabled={busy}>{busy ? 'Applying…' : 'Apply Resolution'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Monthly Settlement Modal */}
      {settlingItem && (
        <div className="modal-bg" onClick={() => !busy && setSettlingItem(null)}>
          <form onSubmit={handleMonthlySettle} className="card card--white stack modal-box" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0 }}>Settle Month: {settlingItem.therapistName}</h3>
            <p className="muted small" style={{ margin: 0 }}>{selectedMonth} · Net Payable: <strong>{rupees(settlingItem.netPaise)}</strong></p>
            <label className="field">
              <span>Bank Transfer UTR *</span>
              <input type="text" required value={utrNumber} onChange={(e) => setUtrNumber(e.target.value)} />
            </label>
            <label className="field">
              <span>Notes</span>
              <input type="text" value={settleNotes} onChange={(e) => setSettleNotes(e.target.value)} />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setSettlingItem(null)}>Cancel</button>
              <button type="submit" className="btn btn--sm" disabled={busy}>{busy ? 'Saving…' : 'Confirm Settlement'}</button>
            </div>
          </form>
        </div>
      )}

      <style jsx>{`
        .cycle-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 10px; }
        .cycle-card { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 14px; background: var(--canvas); }
        .cycle-card select { padding: 6px 10px; border-radius: 10px; border: 1px solid var(--border); background: #fff; font-size: 0.82rem; }
        .filter-bar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
        .filter-bar input, .filter-bar select { padding: 8px 10px; border-radius: 10px; border: 1px solid var(--border); font-size: 0.82rem; background: var(--canvas); }
        .pill { display: inline-block; padding: 3px 9px; border-radius: 999px; font-size: 0.72rem; font-weight: 600; background: var(--sand); color: var(--ink); text-transform: capitalize; }
        .pill--released, .pill--completed { background: var(--sage); }
        .pill--approved { background: #dfe7f1; }
        .pill--pending_approval, .pill--on_hold { background: var(--apricot); }
        .pill--customer_no_show, .pill--therapist_no_show, .pill--cancelled { background: var(--rose); color: var(--terracotta); }
        .modal-bg { position: fixed; inset: 0; background: rgba(36,23,43,0.52); backdrop-filter: blur(4px); display: grid; place-items: center; z-index: 1200; padding: 20px; }
        .modal-box { max-width: 520px; width: 100%; padding: 26px; border-radius: 20px; }
        .bank-box { background: var(--canvas); border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; font-size: 0.82rem; display: flex; flex-direction: column; gap: 4px; }
        .res-opt { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border: 1px solid var(--border); border-radius: 12px; cursor: pointer; background: var(--canvas); }
      `}</style>
    </div>
  );
}

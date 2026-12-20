'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAdminAuth } from '../lib/auth';
import { parseApiError } from '../lib/apiError';

function rupees(paise) {
  return '₹' + ((paise || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function AdminDashboardPage() {
  const { token, user } = useAdminAuth();
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([
      fetch('/api/admin/stats', { headers: { Authorization: `Bearer ${token}` } }),
      fetch('/api/orders?limit=6', { headers: { Authorization: `Bearer ${token}` } }),
    ])
      .then(async ([stRes, ordRes]) => {
        if (!active) return;
        if (!stRes.ok) throw new Error(await parseApiError(stRes, 'Failed to load dashboard stats'));
        const st = await stRes.json();
        setStats(st);
        if (ordRes.ok) {
          const ords = await ordRes.json();
          setRecentOrders(ords.items || []);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not reach Paniquill API.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [token]);

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (user?.name || 'Admin').split(' ')[0];
  const todayLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  const last7 = Array.isArray(stats?.ordersLast7Days) && stats.ordersLast7Days.length === 7
    ? stats.ordersLast7Days
    : WEEKDAYS.map((label) => ({ date: label, label, count: 0 }));
  const maxDay = Math.max(1, ...last7.map((d) => d.count));
  const peakCount = Math.max(...last7.map((d) => d.count));

  return (
    <div className="dash-wrap">
      <div className="page-head">
        <div>
          <h1 className="page-title">{greet}, <em>{firstName}.</em></h1>
          <p className="page-sub">{todayLabel} · Here is how Paniquill is doing.</p>
        </div>
        <div className="head-actions">
          <Link href="/inquiries" className="btn btn--sm btn--ghost">Messages</Link>
          <Link href="/products" className="btn btn--sm">New product →</Link>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}

      {/* 4 Figma Toned KPI Cards (Apricot, Sage, Rose, Paper) */}
      <div className="kpi-grid">
        <div className="kpi-card tone-apricot">
          <span className="kpi-label">Revenue</span>
          <div className="kpi-value">{loading ? '—' : rupees((stats?.revenuePaise || 0) - (stats?.refundedPaise || 0))}</div>
          <span className="kpi-meta">Refunded: {rupees(stats?.refundedPaise || 0)}</span>
        </div>

        <Link href="/orders" className="kpi-card tone-sage">
          <span className="kpi-label">Orders</span>
          <div className="kpi-value">{loading ? '—' : (stats?.totalOrders ?? 0)}</div>
          <span className="kpi-meta">{stats?.pendingOrders ?? 0} to pack · {stats?.todayOrders ?? 0} today</span>
        </Link>

        <Link href="/customers" className="kpi-card tone-rose">
          <span className="kpi-label">Registered users</span>
          <div className="kpi-value">{loading ? '—' : (stats?.totalUsers ?? 0)}</div>
          <span className="kpi-meta">Open returns: {stats?.openReturns ?? 0}</span>
        </Link>

        <Link href="/bookings" className="kpi-card tone-paper">
          <span className="kpi-label">Therapy bookings</span>
          <div className="kpi-value">{loading ? '—' : (stats?.totalBookings ?? 0)}</div>
          <span className="kpi-meta">{stats?.activeTherapists ?? 0} active therapists</span>
        </Link>
      </div>

      {/* Middle 2-col row: Orders Bar Chart + Dark Plum System Card */}
      <div className="mid-grid">
        <div className="card chart-card">
          <div className="card-head-row">
            <h3 className="card-heading" style={{ margin: 0 }}>Orders, last 7 days</h3>
            <Link href="/orders" className="link-btn">See orders →</Link>
          </div>
          <div className="bar-chart" aria-label="Orders over last 7 days">
            {last7.map((d) => {
              const c = d.count;
              const pct = c > 0 ? Math.max(22, Math.round((c / maxDay) * 100)) : 10;
              const isPeak = c > 0 && c === peakCount;
              return (
                <div key={d.date} className="bar-col">
                  <span className="bar-count">{c > 0 ? c : ''}</span>
                  <div className="bar-track">
                    <div className={`bar-fill ${isPeak ? 'peak' : ''}`} style={{ height: `${pct}%` }} title={`${d.date}: ${c} order(s)`} />
                  </div>
                  <span className="bar-label">{d.label}</span>
                </div>
              );
            })}
          </div>
          <p className="privacy-note">Counts and plan status only. Private journal and chat content is never visible here.</p>
        </div>

        <div className="plum-card">
          <span className="plum-eyebrow">SYSTEM &amp; PRIVACY</span>
          <h3 className="plum-heading">{stats?.totalUsers ?? 0} members</h3>
          <div className="plum-rows">
            <div className="plum-row">
              <span><i style={{ background: 'var(--sage)' }} />PostgreSQL</span>
              <b>{stats?.system?.db || 'connected'}</b>
            </div>
            <div className="plum-row">
              <span><i style={{ background: 'var(--apricot)' }} />Redis Cache</span>
              <b>{stats?.system?.redis || 'connected'}</b>
            </div>
            <div className="plum-row">
              <span><i style={{ background: 'var(--rose)' }} />Active Therapists</span>
              <b>{stats?.activeTherapists ?? 0}</b>
            </div>
          </div>
          <p className="plum-note">Isolated admin_users authentication with RBAC and audit trail active.</p>
        </div>
      </div>

      {/* Bottom 2-col row: Recent Orders + Sage "Today / Needs attention" */}
      <div className="mid-grid">
        <div className="card orders-card">
          <div className="card-head-row">
            <h3 className="card-heading" style={{ margin: 0 }}>Recent orders</h3>
            <Link href="/orders" className="link-btn">View all →</Link>
          </div>

          <div className="table-wrap desktop-only-table">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={4} className="center muted">Loading orders…</td></tr>
                ) : recentOrders.length === 0 ? (
                  <tr><td colSpan={4} className="center muted">No orders placed yet.</td></tr>
                ) : (
                  recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td><strong>#{o.id.slice(0, 8).toUpperCase()}</strong></td>
                      <td>{o.address?.name || o.user?.name || 'Customer'}</td>
                      <td>{rupees(o.totalPaise)}</td>
                      <td>
                        <span className={`pill pill--${o.status.toLowerCase()}`}>
                          {o.status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mobile-only-cards">
            {recentOrders.length === 0 ? (
              <p className="muted center">No orders placed yet.</p>
            ) : (
              recentOrders.map((o) => (
                <Link key={o.id} href={`/orders?view=${o.id}`} className="m-order-row">
                  <div>
                    <strong>#{o.id.slice(0, 8).toUpperCase()}</strong>
                    <span style={{ marginLeft: 10 }}>{rupees(o.totalPaise)}</span>
                  </div>
                  <span className={`pill pill--${o.status.toLowerCase()}`}>{o.status.replace('_', ' ')}</span>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="sage-card">
          <span className="sage-eyebrow">TODAY</span>
          <div className="attention-list">
            <Link href="/orders" className="today-item">
              <div>
                <b>{stats?.pendingOrders ?? 0} orders to pack</b>
                <span>Ready to go out</span>
              </div>
              <span className="att-arrow">→</span>
            </Link>
            <Link href="/support" className="today-item">
              <div>
                <b>{stats?.openTickets ?? 0} open support tickets</b>
                <span>Customer &amp; order enquiries</span>
              </div>
              <span className="att-arrow">→</span>
            </Link>
            <Link href="/returns" className="today-item">
              <div>
                <b>{stats?.openReturns ?? 0} open return requests</b>
                <span>Returns &amp; RMAs queue</span>
              </div>
              <span className="att-arrow">→</span>
            </Link>
          </div>
        </div>
      </div>

      <style jsx>{`
        .dash-wrap { display: flex; flex-direction: column; gap: 22px; }
        .page-head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 14px; }
        .page-title { font-family: var(--font-head); font-size: clamp(1.9rem, 2.8vw, 2.4rem); font-weight: 500; margin: 0; color: var(--ink); line-height: 1.1; }
        .page-title em { color: var(--terracotta); font-style: italic; }
        .page-sub { color: var(--muted); font-size: 0.88rem; margin: 5px 0 0; }
        .head-actions { display: flex; gap: 10px; align-items: center; }

        .kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
        .kpi-grid :global(.kpi-card) {
          display: flex; flex-direction: column; gap: 6px; padding: 20px 22px;
          border-radius: 22px; text-decoration: none; transition: transform 0.16s ease;
        }
        .kpi-grid :global(.kpi-card:hover) { transform: translateY(-2px); }
        .kpi-grid :global(.tone-apricot) { background: var(--apricot); color: var(--ink); }
        .kpi-grid :global(.tone-sage) { background: var(--sage); color: var(--ink); }
        .kpi-grid :global(.tone-rose) { background: var(--rose); color: var(--ink); }
        .kpi-grid :global(.tone-paper) { background: var(--paper); color: var(--ink); border: 1px solid var(--border); }
        .kpi-grid :global(.kpi-label) { font-size: 0.72rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.78; color: var(--ink); }
        .kpi-grid :global(.kpi-value) { font-family: var(--font-head); font-size: 2.1rem; font-weight: 600; color: var(--ink); line-height: 1.1; }
        .kpi-grid :global(.kpi-meta) { font-size: 0.78rem; color: var(--ink-soft); }

        .mid-grid { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); gap: 20px; align-items: stretch; }
        .card-heading { font-family: var(--font-head); font-size: 1.35rem; font-weight: 500; color: var(--ink); }
        .bar-chart { display: grid; grid-template-columns: repeat(7, 1fr); gap: 14px; height: 170px; align-items: end; padding: 12px 4px 0; }
        .bar-col { display: flex; flex-direction: column; align-items: center; gap: 8px; height: 100%; }
        .bar-track { flex: 1; width: 100%; display: flex; align-items: flex-end; justify-content: center; }
        .bar-fill { width: min(44px, 100%); background: var(--apricot); border-radius: 10px 10px 4px 4px; transition: height 0.25s ease; }
        .bar-fill.peak { background: var(--terracotta); }
        .bar-count { font-size: 0.72rem; font-weight: 600; color: var(--ink-soft); min-height: 14px; }
        .bar-label { font-size: 0.76rem; color: var(--muted); }
        .privacy-note { font-size: 0.78rem; color: var(--muted); margin: 14px 0 0; }

        .plum-card {
          background: var(--plum); color: var(--plum-text); border-radius: 22px; padding: 24px 26px;
          display: flex; flex-direction: column; gap: 14px;
        }
        .plum-eyebrow { font-size: 0.7rem; font-weight: 600; letter-spacing: 0.14em; color: var(--apricot); }
        .plum-heading { font-family: var(--font-head); font-size: 1.75rem; font-weight: 500; color: var(--ivory); margin: 0; }
        .plum-rows { display: flex; flex-direction: column; gap: 10px; margin-top: 4px; }
        .plum-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem; }
        .plum-row span { display: inline-flex; align-items: center; gap: 8px; }
        .plum-row i { width: 8px; height: 8px; border-radius: 99px; display: inline-block; }
        .plum-row b { color: var(--ivory); font-weight: 600; text-transform: capitalize; }
        .plum-note { font-size: 0.76rem; opacity: 0.72; margin: auto 0 0; }

        .sage-card {
          background: var(--sage); border-radius: 22px; padding: 22px;
          display: flex; flex-direction: column; gap: 12px;
        }
        .sage-eyebrow { font-size: 0.72rem; font-weight: 600; letter-spacing: 0.14em; color: var(--terracotta); }
        .attention-list { display: flex; flex-direction: column; gap: 10px; }
        .attention-list :global(.today-item) {
          display: flex; align-items: center; justify-content: space-between; gap: 12px;
          background: var(--paper); color: var(--ink); padding: 14px 16px; border-radius: 14px;
          text-decoration: none; transition: transform 0.14s ease;
        }
        .attention-list :global(.today-item:hover) { transform: translateX(2px); }
        .attention-list :global(.today-item b) { display: block; font-size: 0.88rem; font-weight: 600; color: var(--ink); }
        .attention-list :global(.today-item span) { font-size: 0.78rem; color: var(--muted); }
        .attention-list :global(.att-arrow) { color: var(--terracotta); font-size: 1.05rem; flex-shrink: 0; }

        .orders-card { padding: 22px 24px; }
        .card-head-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
        .mobile-only-cards { display: none; flex-direction: column; gap: 10px; }
        .mobile-only-cards :global(.m-order-row) {
          display: flex; justify-content: space-between; align-items: center;
          padding: 14px 16px; border: 1px solid var(--border); border-radius: 14px; color: var(--ink); text-decoration: none;
        }

        .pill { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 0.76rem; font-weight: 500; text-transform: capitalize; }
        .pill--paid, .pill--delivered { background: var(--sage); color: var(--ink); }
        .pill--shipped, .pill--in_transit, .pill--out_for_delivery { background: #dfe7f1; color: var(--ink); }
        .pill--pending, .pill--processing, .pill--packed, .pill--partially_refunded { background: var(--apricot); color: var(--ink); }
        .pill--cancelled, .pill--refunded, .pill--rto { background: var(--rose); color: var(--terracotta); }

        @media (max-width: 1023px) {
          .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
          .mid-grid { grid-template-columns: 1fr; }
        }
        @media (max-width: 767px) {
          .desktop-only-table { display: none; }
          .mobile-only-cards { display: flex; }
          .orders-card { padding: 18px 16px; }
        }
      `}</style>
    </div>
  );
}

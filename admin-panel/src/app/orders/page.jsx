'use client';
import { useState, useEffect } from 'react';
import { useAdminAuth } from '../../lib/auth';
import { parseApiError } from '../../lib/apiError';
import DataTable from '../../components/DataTable';

function rupees(paise) {
  return '₹' + ((paise || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

const FILTER_TABS = [
  { id: '', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'paid', label: 'Paid' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
];

export default function AdminOrdersPage() {
  const { token } = useAdminAuth();
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Selected order detail
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [carrierInput, setCarrierInput] = useState('');
  const [trackingInput, setTrackingInput] = useState('');
  const [trackingUrlInput, setTrackingUrlInput] = useState('');
  const [refundRupees, setRefundRupees] = useState('');
  const [refundReason, setRefundReason] = useState('Customer requested refund');
  const [refundRestock, setRefundRestock] = useState(false);
  const [refundManual, setRefundManual] = useState(false);
  const [staffNote, setStaffNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionOk, setActionOk] = useState('');

  const loadOrders = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    let url = `/api/orders?page=${page}&limit=25`;
    if (status) url += `&status=${encodeURIComponent(status)}`;
    if (q) url += `&q=${encodeURIComponent(q)}`;

    try {
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load orders'));
      const data = await res.json();
      setOrders(data.items || []);
    } catch (err) {
      setError(err.message);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  const openOrderDetail = async (orderId) => {
    setActionError('');
    setActionOk('');
    try {
      const res = await fetch(`/api/orders/${orderId}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(await parseApiError(res, 'Failed to load order detail'));
      const full = await res.json();
      setSelectedOrder(full);
      setCarrierInput(full.carrier || 'Delhivery');
      setTrackingInput(full.trackingId || '');
      setTrackingUrlInput('');
      const remainingPaise = Math.max(0, (full.totalPaise || 0) - (full.refundedPaise || 0));
      setRefundRupees(String((remainingPaise / 100).toFixed(2)));
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [token, page, status]);

  const runAction = async (fn, successMsg) => {
    setBusy(true);
    setActionError('');
    setActionOk('');
    try {
      await fn();
      if (successMsg) setActionOk(successMsg);
      await loadOrders();
      if (selectedOrder) await openOrderDetail(selectedOrder.id);
    } catch (err) {
      setActionError(err.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const updateStatus = (orderId, newStatus) =>
    runAction(async () => {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Status update failed'));
    }, `Order updated to ${newStatus.toUpperCase()}.`);

  const cancelAndRestock = (orderId) => {
    if (!confirm('Cancel this order and automatically restock its items?')) return;
    return runAction(async () => {
      const res = await fetch(`/api/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason: 'Cancelled by Admin' }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Cancel failed'));
    }, 'Order cancelled and inventory restocked.');
  };

  const createShipment = (orderId, provider) =>
    runAction(async () => {
      const res = await fetch(`/api/shiprocket/create-shipment/${orderId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(
          provider === 'manual'
            ? { provider: 'manual', carrier: carrierInput, awbCode: trackingInput, trackingUrl: trackingUrlInput || undefined }
            : { provider: 'shiprocket' }
        ),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Shipment creation failed'));
    }, provider === 'shiprocket' ? 'Shipment created on Shiprocket.' : 'Manual shipment saved.');

  const issueRefund = (orderId) => {
    const amountPaise = Math.round(parseFloat(refundRupees || '0') * 100);
    if (!amountPaise || amountPaise <= 0) {
      setActionError('Enter a refund amount greater than ₹0.');
      return;
    }
    if (!confirm(`Issue ${refundManual ? 'offline/manual' : 'Razorpay'} refund of ₹${(amountPaise / 100).toFixed(2)}?`)) return;
    return runAction(async () => {
      const res = await fetch('/api/payments/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          orderId,
          amountPaise,
          reason: refundReason,
          restock: refundRestock,
          manual: refundManual,
        }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Refund failed'));
    }, `Refund of ₹${(amountPaise / 100).toFixed(2)} processed.`);
  };

  const addTimelineNote = (e) => {
    e.preventDefault();
    if (!staffNote.trim() || !selectedOrder) return;
    return runAction(async () => {
      const res = await fetch(`/api/orders/${selectedOrder.id}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: staffNote.trim() }),
      });
      if (!res.ok) throw new Error(await parseApiError(res, 'Could not add note'));
      setStaffNote('');
    }, 'Note posted to timeline.');
  };

  return (
    <div className="orders-wrap">
      <div>
        <h1 className="page-title">Orders</h1>
        <p className="page-sub">Change status, add shipping details, and issue refunds</p>
      </div>

      {error && <div className="alert-error" role="alert"><span>{error}</span></div>}

      {/* Advanced Sortable / Filterable (Filter Popover) / Exportable Orders Table */}
      <DataTable
        title="All orders"
        rows={orders}
        loading={loading}
        exportFilename="paniquill-orders"
        searchPlaceholder="Filter loaded orders…"
        emptyText="No orders match this filter."
        filters={[
          { key: 'status', label: 'Statuses', options: ['pending', 'paid', 'processing', 'shipped', 'delivered', 'partially_refunded', 'refunded', 'cancelled'] },
        ]}
        columns={[
          { key: 'id', label: 'Order', accessor: (o) => `#${o.id.slice(0, 8).toUpperCase()}`, render: (o) => <strong>#{o.id.slice(0, 8).toUpperCase()}</strong> },
          { key: 'createdAt', label: 'Date', sortValue: (o) => new Date(o.createdAt).getTime(), accessor: (o) => new Date(o.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) },
          { key: 'customer', label: 'Customer', accessor: (o) => o.address?.name || o.user?.name || 'Customer' },
          { key: 'items', label: 'Items', accessor: (o) => (Array.isArray(o.items) ? o.items.map((i) => `${i.name} ×${i.qty}`).join(', ') : '—') },
          { key: 'totalPaise', label: 'Total', sortValue: (o) => o.totalPaise || 0, exportValue: (o) => ((o.totalPaise || 0) / 100).toFixed(2), render: (o) => <strong>{rupees(o.totalPaise)}</strong> },
          { key: 'status', label: 'Status', accessor: (o) => o.status, render: (o) => <span className={`pill pill--${o.status.toLowerCase()}`}>{o.status.replace('_', ' ')}</span> },
          { key: 'trackingId', label: 'Tracking', accessor: (o) => (o.trackingId ? `${o.carrier || ''}: ${o.trackingId}` : 'Unfulfilled') },
          {
            key: 'action',
            label: '',
            sortable: false,
            exportable: false,
            render: (o) => (
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => openOrderDetail(o.id)}>
                Open
              </button>
            ),
          },
        ]}
        renderMobileCard={(o) => (
          <div className="card m-order-card" onClick={() => openOrderDetail(o.id)}>
            <div className="m-top">
              <strong className="m-id">#{o.id.slice(0, 8).toUpperCase()}</strong>
              <span className={`pill pill--${o.status.toLowerCase()}`}>{o.status.replace('_', ' ')}</span>
            </div>
            <p className="m-meta">
              {o.address?.name || o.user?.name || 'Customer'} · {Array.isArray(o.items) && o.items[0] ? o.items[0].name : 'Order'}
            </p>
            <div className="m-bottom">
              <span className="m-price">{rupees(o.totalPaise)}</span>
              <span className="m-open">Open →</span>
            </div>
          </div>
        )}
      />

      {/* Order Detail Drawer (Full Shopify Timeline, Shipping, Refunds) */}
      {selectedOrder && (
        <div className="drawer-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="drawer-content stack" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ margin: 0 }}>Order #{selectedOrder.id.slice(0, 8).toUpperCase()}</h3>
                <span className={`pill pill--${selectedOrder.status.toLowerCase()}`}>{selectedOrder.status.replace('_', ' ')}</span>
              </div>
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => setSelectedOrder(null)}>Close</button>
            </div>

            {actionError && <div className="alert-error" role="alert"><span>{actionError}</span></div>}
            {actionOk && <div className="alert-ok">{actionOk}</div>}

            <div className="card card--peach stack">
              <strong>Shipping address</strong>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>
                {selectedOrder.address?.name}<br />
                {selectedOrder.address?.line1}<br />
                {selectedOrder.address?.city}, {selectedOrder.address?.state} — {selectedOrder.address?.pincode}<br />
                Phone: {selectedOrder.address?.phone}
              </p>
            </div>

            <div className="stack">
              <strong>Items</strong>
              {(selectedOrder.orderItems?.length ? selectedOrder.orderItems : selectedOrder.items || []).map((it, idx) => (
                <div key={it.id || idx} className="row" style={{ justifyContent: 'space-between', fontSize: '0.9rem' }}>
                  <span>{it.title || it.name} × {it.qty}</span>
                  <span>{rupees((it.unitPricePaise || it.unitPaise || 0) * it.qty)}</span>
                </div>
              ))}
              <hr style={{ border: 0, borderTop: '1px solid var(--border)' }} />
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>Total</strong>
                <strong>{rupees(selectedOrder.totalPaise)}</strong>
              </div>
            </div>

            <div className="stack">
              <strong>Status</strong>
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                {['paid', 'processing', 'shipped', 'delivered'].map((st) => (
                  <button key={st} type="button" className="btn btn--sm btn--ghost" onClick={() => updateStatus(selectedOrder.id, st)} disabled={busy}>
                    {st}
                  </button>
                ))}
                <button type="button" className="btn btn--sm btn--danger" onClick={() => cancelAndRestock(selectedOrder.id)} disabled={busy}>
                  Cancel &amp; restock
                </button>
              </div>
            </div>

            <div className="card stack">
              <strong>Shipping &amp; fulfilment</strong>
              <button type="button" className="btn btn--sm" onClick={() => createShipment(selectedOrder.id, 'shiprocket')} disabled={busy}>
                Send to Shiprocket
              </button>
              <div className="two-col">
                <input placeholder="Courier (e.g. Delhivery)" value={carrierInput} onChange={(e) => setCarrierInput(e.target.value)} />
                <input placeholder="Tracking AWB #" value={trackingInput} onChange={(e) => setTrackingInput(e.target.value)} />
              </div>
              <input placeholder="Tracking URL (optional)" value={trackingUrlInput} onChange={(e) => setTrackingUrlInput(e.target.value)} />
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => createShipment(selectedOrder.id, 'manual')} disabled={busy}>
                Mark as shipped (Manual AWB)
              </button>
            </div>

            <div className="card stack">
              <strong>Refund (partial or full)</strong>
              <div className="two-col">
                <input type="number" step="0.01" placeholder="Amount (₹)" value={refundRupees} onChange={(e) => setRefundRupees(e.target.value)} />
                <input placeholder="Reason" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} />
              </div>
              <label className="check">
                <input type="checkbox" checked={refundRestock} onChange={(e) => setRefundRestock(e.target.checked)} />
                Restock items into inventory
              </label>
              <label className="check">
                <input type="checkbox" checked={refundManual} onChange={(e) => setRefundManual(e.target.checked)} />
                Record offline / manual refund
              </label>
              <button type="button" className="btn btn--sm btn--danger" onClick={() => issueRefund(selectedOrder.id)} disabled={busy}>
                Issue refund
              </button>
            </div>

            <div className="stack">
              <strong>Timeline</strong>
              <form onSubmit={addTimelineNote} className="row" style={{ gap: 8 }}>
                <input placeholder="Add internal note…" value={staffNote} onChange={(e) => setStaffNote(e.target.value)} style={{ flex: 1 }} />
                <button type="submit" className="btn btn--sm btn--ghost" disabled={busy}>Post</button>
              </form>
              <div className="timeline">
                {(selectedOrder.events || []).map((ev) => (
                  <div key={ev.id} className="tl-item">
                    <div className="tl-msg">{ev.message}</div>
                    <small className="muted">{ev.type} • {new Date(ev.createdAt).toLocaleString('en-IN')}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .orders-wrap { display: flex; flex-direction: column; gap: 18px; }
        .page-title { font-size: 1.55rem; font-weight: 700; margin: 0; color: #003366; line-height: 1.2; }
        .page-sub { color: var(--muted); font-size: 0.83rem; margin: 3px 0 0; }
        .toolbar { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; }
        .pill-row { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 2px; }
        .search-row { display: flex; gap: 8px; }
        .search-row input { min-height: 38px; padding: 6px 14px; border-radius: 999px; border: 1px solid var(--border); background: #fff; font-size: 0.88rem; min-width: 220px; }
        .card-heading { font-size: 1.2rem; margin: 0 0 14px; color: #003366; }
        .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }

        .mobile-cards { display: none; flex-direction: column; gap: 12px; }
        .m-order-card { padding: 18px; cursor: pointer; display: flex; flex-direction: column; gap: 8px; }
        .m-top, .m-bottom { display: flex; justify-content: space-between; align-items: center; }
        .m-id { font-size: 1rem; color: #003366; }
        .m-meta { margin: 0; font-size: 0.86rem; color: var(--muted); }
        .m-price { font-family: var(--font-head); font-size: 1.25rem; font-weight: 700; color: #003366; }
        .m-open { color: var(--terracotta); font-weight: 500; font-size: 0.9rem; }

        .pill { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 0.76rem; font-weight: 500; text-transform: capitalize; }
        .pill--paid, .pill--delivered { background: #dcf2e4; color: #1d6e42; }
        .pill--shipped, .pill--in_transit, .pill--out_for_delivery { background: #dce9fb; color: #1e4d8c; }
        .pill--pending, .pill--processing, .pill--packed, .pill--partially_refunded { background: #fbeed7; color: #9a6315; }
        .pill--cancelled, .pill--refunded, .pill--rto { background: #fadbd8; color: #9b2c2c; }

        .drawer-overlay { position: fixed; inset: 0; background: rgba(0,25,51,0.45); z-index: 120; display: flex; justify-content: flex-end; }
        .drawer-content { width: min(540px, 100%); height: 100%; background: var(--canvas); padding: 24px; overflow-y: auto; }
        .timeline { display: flex; flex-direction: column; gap: 10px; border-left: 2px solid var(--border); padding-left: 14px; }
        .tl-msg { font-size: 0.88rem; font-weight: 500; color: #003366; }

        @media (max-width: 767px) {
          .desktop-table-card { display: none; }
          .mobile-cards { display: flex; }
          .search-row { width: 100%; }
          .search-row input { flex: 1; min-width: 0; }
          .two-col { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
}

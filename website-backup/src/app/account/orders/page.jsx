'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import AccountShell from '../../../components/AccountShell';
import { useAuth } from '../../../lib/auth';
import { SITE, rupees } from '../../../lib/site';

// shortcut: sample fallback orders shown until live database orders exist for the signed-in customer
const SAMPLE_ORDERS = [
  {
    id: 'sample-pq-1001',
    code: '#PQ-1001',
    status: 'Shipped',
    createdAt: null,
    dateLabel: 'Sample date',
    totalPaise: 250000,
    items: [{ name: 'Anxiety Management Journal', qty: 1 }],
    isSample: true,
  },
  {
    id: 'sample-pq-1002',
    code: '#PQ-1002',
    status: 'Paid',
    createdAt: null,
    dateLabel: 'Sample date',
    totalPaise: 49900,
    items: [{ name: 'Care in a Box', qty: 1 }],
    isSample: true,
  },
];

export default function AccountOrdersPage() {
  const { token, loggedIn } = useAuth();
  const [orders, setOrders] = useState(SAMPLE_ORDERS);
  const [usingSamples, setUsingSamples] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState(null);

  useEffect(() => {
    if (!loggedIn || !token) return;
    let active = true;
    fetch(`${SITE.apiBase}/orders/mine`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const list = Array.isArray(data.items) ? data.items : Array.isArray(data) ? data : [];
        if (list.length > 0) {
          setOrders(
            list.map((o) => ({
              id: o.id,
              code: `#${String(o.id).slice(0, 8).toUpperCase()}`,
              status: o.status ? o.status.charAt(0).toUpperCase() + o.status.slice(1).toLowerCase() : 'Paid',
              createdAt: o.createdAt,
              dateLabel: o.createdAt
                ? new Date(o.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : '',
              totalPaise: o.totalPaise,
              items: Array.isArray(o.items) ? o.items : [],
              isSample: false,
            }))
          );
          setUsingSamples(false);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token, loggedIn]);

  return (
    <AccountShell activeTab="orders" title="My orders">
      {orders.length === 0 ? (
        /* Empty Orders State (matches mobile Figma empty-orders reference) */
        <div className="max-w-[520px] mx-auto rounded-[24px] bg-[#F8EDE4] px-6 sm:px-10 py-10 sm:py-12 text-center flex flex-col items-center">
          <div
            className="w-[68px] h-[68px] rounded-full bg-white flex items-center justify-center mb-5 shadow-sm"
            aria-hidden="true"
          >
            <img src="/icons/bag.svg" alt="" width="28" height="28" className="w-7 h-7 object-contain" />
          </div>
          <h2 className="font-serif font-bold text-[26px] sm:text-[30px] text-[#003366] m-0 mb-2.5 [font-family:'Playfair_Display',serif]">
            No orders yet
          </h2>
          <p className="text-[14px] text-[#4B5563] max-w-[340px] leading-relaxed m-0 mb-6">
            When you place an order, it will show up here with its status.
          </p>
          <Link
            href="/shop"
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white px-8 h-[46px] text-[14px] font-medium hover:bg-[#002244] transition-colors no-underline"
          >
            Browse the shop
          </Link>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Horizontal Warm-Peach Order Rows */}
          <div className="hidden md:flex flex-col gap-4">
            {orders.map((o) => {
              const firstItem = o.items[0]?.name || 'Paniquill Order';
              const extraCount = o.items.length > 1 ? ` +${o.items.length - 1} more` : '';
              return (
                <article
                  key={o.id}
                  className="rounded-[20px] bg-[#F8EDE4] px-6 lg:px-7 py-5 flex items-center justify-between gap-6"
                >
                  <div className="min-w-0">
                    <h2 className="font-body font-bold text-[15px] text-[#003366] m-0">
                      Order {o.code}
                    </h2>
                    <p className="text-[13px] text-[#6B7280] m-0 mt-1">
                      {firstItem}
                      {extraCount}
                      {o.dateLabel ? ` · ${o.dateLabel}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 lg:gap-5 shrink-0">
                    <span className="px-3.5 py-1 rounded-full bg-[#F3CFA0] text-[#003366] text-[12px] font-semibold">
                      {o.status}
                    </span>
                    <span className="font-body font-bold text-[15px] text-[#003366] min-w-[66px] text-right">
                      {rupees(o.totalPaise)}
                    </span>
                    {o.isSample ? (
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(selectedOrder?.id === o.id ? null : o)}
                        className="px-5 h-[40px] rounded-full bg-transparent border border-[#003366] text-[#003366] text-[13px] font-medium hover:bg-[#003366] hover:text-white transition-colors cursor-pointer"
                      >
                        View order
                      </button>
                    ) : (
                      <Link
                        href={`/order/${o.id}`}
                        className="inline-flex items-center justify-center px-5 h-[40px] rounded-full bg-transparent border border-[#003366] text-[#003366] text-[13px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
                      >
                        View order
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Mobile White-Bordered Stacked Cards (matches mobile My Orders Figma) */}
          <div className="flex md:hidden flex-col gap-4">
            {orders.map((o) => {
              const firstItem = o.items[0];
              const isShipped = o.status.toLowerCase() === 'shipped';
              return (
                <article
                  key={o.id}
                  className="rounded-[20px] bg-white border border-[#EBE3DC] p-4 shadow-[0_2px_10px_rgba(0,51,102,0.02)]"
                >
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <h2 className="font-body font-bold text-[14.5px] text-[#003366] m-0">
                      Order {o.code}
                      {o.isSample ? ' (sample)' : ''}
                    </h2>
                    <span
                      className={`px-3 py-1 rounded-full text-[11.5px] font-semibold ${
                        isShipped ? 'bg-[#D8D5B0] text-[#003366]' : 'bg-[#F3CFA0] text-[#003366]'
                      }`}
                    >
                      {o.status}
                    </span>
                  </div>

                  <p className="text-[13.5px] text-[#374151] m-0 mb-1.5">
                    {firstItem ? `${firstItem.name} × ${firstItem.qty || 1}` : 'Paniquill Order'}
                  </p>
                  <p className="text-[14px] font-bold text-[#003366] m-0 mb-4">
                    Total {rupees(o.totalPaise)}
                  </p>

                  <div className="grid grid-cols-2 gap-2.5">
                    {o.isSample ? (
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(selectedOrder?.id === o.id ? null : o)}
                        className="h-[40px] rounded-full bg-white border border-[#003366] text-[#003366] text-[13px] font-medium hover:bg-[#003366] hover:text-white transition-colors cursor-pointer"
                      >
                        {isShipped ? 'Track order' : 'View details'}
                      </button>
                    ) : (
                      <Link
                        href={`/order/${o.id}`}
                        className="inline-flex items-center justify-center h-[40px] rounded-full bg-white border border-[#003366] text-[#003366] text-[13px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
                      >
                        {isShipped ? 'Track order' : 'View details'}
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedOrder(selectedOrder?.id === o.id ? null : o)}
                      className="h-[40px] rounded-full bg-white border border-[#003366] text-[#003366] text-[13px] font-medium hover:bg-[#003366] hover:text-white transition-colors cursor-pointer"
                    >
                      Invoice
                    </button>
                  </div>

                  {isShipped && (
                    <Link
                      href="/shop/anxiety-management-journal"
                      className="inline-block mt-3 text-[12.5px] font-medium text-[#C85A3F] hover:underline no-underline"
                    >
                      Leave a review →
                    </Link>
                  )}
                </article>
              );
            })}
          </div>

          {selectedOrder && (
            <div className="mt-5 rounded-[18px] bg-[#FAF4EF] border border-[#E6D6C9] p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[13.5px] font-semibold text-[#003366] m-0">
                  Order {selectedOrder.code} · {selectedOrder.status}
                </p>
                <p className="text-[12.5px] text-[#4B5563] m-0 mt-0.5">
                  Live shipment tracking and downloadable GST invoices will appear here once connected to the order database.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="px-4 h-[34px] rounded-full bg-white border border-[#003366]/30 text-[#003366] text-[12.5px] font-medium cursor-pointer"
              >
                Close
              </button>
            </div>
          )}

          {usingSamples && (
            <p className="mt-4 text-[12.5px] italic text-[#6B7280] m-0">
              Sample orders shown for preview until your account orders sync with the database.
            </p>
          )}
        </>
      )}
    </AccountShell>
  );
}

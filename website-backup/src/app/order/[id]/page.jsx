'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import PaniquillLoader from '../../../components/PaniquillLoader';
import { SITE, rupees } from '../../../lib/site';

export default function OrderPage({ params }) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${SITE.apiBase}/orders/${params.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        setOrder(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return <PaniquillLoader variant="section" surface="light" label="Loading order details…" />;
  }
  if (!order) {
    return (
      <div className="container section">
        <h2>Order Not Found</h2>
        <p>We could not find the specified order.</p>
        <Link href="/shop" className="btn">Return to Shop</Link>
      </div>
    );
  }

  return (
    <section className="section">
      <div className="container stack stack--lg narrow">
        <div className="center">
          <span className="check-badge">✓</span>
          <h1>Thank You for Your Order!</h1>
          <p className="lead">Order #{order.id.slice(0, 8).toUpperCase()}</p>
          <p className="muted">
            Status: <strong>{order.status.toUpperCase()}</strong> | Placed on{' '}
            {new Date(order.createdAt).toLocaleDateString('en-IN')}
          </p>
        </div>

        <div className="card card--white stack">
          <h3>Items in your order</h3>
          {Array.isArray(order.items) &&
            order.items.map((item, idx) => (
              <div key={idx} className="order-item">
                <div>
                  <strong>{item.name}</strong>
                  <span className="muted"> × {item.qty}</span>
                </div>
                <span>{rupees(item.unitPaise * item.qty)}</span>
              </div>
            ))}
          <hr />
          <div className="order-total">
            <strong>Total Paid</strong>
            <strong>{rupees(order.totalPaise)}</strong>
          </div>
        </div>

        <div className="card card--peach stack">
          <h3>Shipping Address</h3>
          <p>
            {order.address?.name}<br />
            {order.address?.line1}<br />
            {order.address?.city}, {order.address?.state} - {order.address?.pincode}<br />
            Phone: {order.address?.phone}
          </p>
          {order.trackingId && (
            <p className="tracking">
              Carrier: <strong>{order.carrier || 'Standard Shipping'}</strong><br />
              Tracking ID: <strong>{order.trackingId}</strong>
            </p>
          )}
        </div>

        <div className="center row">
          <Link href="/shop" className="btn">Continue Shopping</Link>
          <Link href="/account/orders" className="btn btn--ghost">View All Orders</Link>
        </div>
      </div>

      <style jsx>{`
        .narrow { max-width: 680px; margin-inline: auto; }
        .check-badge { display: inline-grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; background: var(--ok); color: #fff; font-size: 2rem; margin-bottom: 16px; }
        .order-item { display: flex; justify-content: space-between; padding: 8px 0; }
        .order-total { display: flex; justify-content: space-between; font-size: 1.2rem; }
        .tracking { background: #fff; padding: 12px; border-radius: 8px; margin-top: 8px; }
        hr { border: 0; border-top: 1px solid var(--rose); margin: 8px 0; }
      `}</style>
    </section>
  );
}


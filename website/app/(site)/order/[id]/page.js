import Image from 'next/image';
import { notFound } from 'next/navigation';
import Icon from '@/components/shared/Icon';
import { Btn } from '@/components/shared/ui';
import { safeApi, rupees } from '@/lib/api';

export const metadata = { title: 'Order confirmed', robots: { index: false } };
export const dynamic = 'force-dynamic';

const NEXT = [['We pack your order', 'Carefully, by hand, in the Paniquill gift box.'], ['It ships', 'You get a tracking link by email.'], ['It arrives', 'Free delivery across India.']];

export default async function OrderPage({ params }) {
  const { id } = await params;
  const [d, p] = await Promise.all([safeApi(`/orders/${id}`, null, { revalidate: 0 }), safeApi('/products', { products: [] })]);
  if (!d) notFound();
  const o = d.order;
  const img = Object.fromEntries((p.products || []).map((x) => [x.slug, x.image || x.images?.[0]]));
  const paid = ['paid', 'packed', 'shipped', 'delivered'].includes(o.status);
  const a = o.address || {};
  return (
    <>
      <section className="order-hero craft">
        <span className="watermark" aria-hidden="true">thank you</span>
        <div className="wrap stack gap-16" style={{ alignItems: 'center', textAlign: 'center', position: 'relative' }}>
          <span className="icon-circle" style={{ width: 96, height: 96 }}><Icon name={paid ? 'sparkle' : 'clock'} size={40} /></span>
          <p className="eyebrow" style={{ marginTop: 12 }}>Order #PQ{String(o.number).padStart(4, '0')}</p>
          <h1 className="h1">{paid ? <>Thank you, <em className="it">your order is placed.</em></> : <>We have <em className="it">your order.</em></>}</h1>
          <p className="body-l soft">{paid ? 'A confirmation is on its way to your email. We will let you know the moment it ships.' : 'Payment is still pending. If money was taken, it will update here within a few minutes.'}</p>
        </div>
      </section>
      <section className="section bg-ivory" style={{ paddingTop: 112 }}>
        <div className="wrap stack gap-32">
          <div className="order-row">
            <div className="card stack gap-16" style={{ padding: 33 }}>
              <h2 className="h3">Your order</h2>
              {o.items.map((l) => <div key={l.slug} className="row gap-16"><div className="photo" style={{ width: 64, height: 76, flex: 'none', borderRadius: 12 }}>{img[l.slug] && <Image src={img[l.slug]} alt="" fill sizes="64px" style={{ objectFit: 'cover' }} />}</div><span style={{ flex: 1 }}><b>{l.name}</b><br /><span className="small muted">Qty {l.qty}</span></span><span>{rupees(l.total)}</span></div>)}
              <div className="row between" style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}><span>{paid ? 'Total paid' : 'Total'}</span><span className="h4" style={{ fontFamily: 'var(--serif)' }}>{rupees(o.total_paise)}</span></div>
              <div className="grid g2">
                <div className="mini-box"><p className="eyebrow">Delivering to</p><p className="small">{o.name}, {[a.line1, a.city].filter(Boolean).join(', ')} {a.pincode}</p></div>
                <div className="mini-box"><p className="eyebrow">Payment</p><p className="small">{paid ? 'Paid online with Razorpay' : 'Waiting for payment'}</p></div>
              </div>
              {o.gift_note && <div className="mini-box"><p className="eyebrow">Gift note</p><p className="small">{o.gift_note}</p></div>}
            </div>
            <div className="next-card">
              <h2 className="h3" style={{ color: 'var(--ivory)' }}>What happens next</h2>
              <ol>{NEXT.map(([t, s], i) => <li key={t}><span className={i === 0 ? 'on' : ''}>{i + 1}</span><div><b>{t}</b><p className="small">{s}</p></div></li>)}</ol>
            </div>
          </div>
          <div className="wrap-row" style={{ gap: 12, alignItems: 'center' }}><Btn href="/account/orders">Track order</Btn><Btn href="/shop" kind="secondary" arrow={false}>Continue shopping</Btn><a href="/journal-hub" className="link">Open Journal Hub <Icon name="arrow" /></a></div>
          <div className="wait-band">
            <div className="stack gap-8"><p className="eyebrow">While you wait</p><p className="h3" style={{ fontSize: 26 }}>Begin your first page today with the Journal Hub, free for 7 days.</p></div>
            <Btn href="/signup">Start my free trial</Btn>
            <img src="/img/cozy/illoPlantClay.png" alt="" width="72" height="72" />
          </div>
        </div>
      </section>
    </>
  );
}

'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Icon from '@/components/shared/Icon';
import { useCart, useAuth } from '@/components/shared/Providers';
import { Crumbs, Btn } from '@/components/shared/ui';
import { useQuote, Steps, loadGift, loadPromo, PROMO_KEY } from './CartView';
import { call, rupees } from '@/lib/api';

const STATES = ['Andhra Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Other'];

const loadRazorpay = () => new Promise((resolve) => {
  if (window.Razorpay) return resolve(true);
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = () => resolve(true); s.onerror = () => resolve(false);
  document.body.appendChild(s);
});

export default function Checkout() {
  const cart = useCart();
  const { user } = useAuth();
  const router = useRouter();
  const [couponCode, setCouponCode] = useState('');
  const { quote, error: quoteErr } = useQuote(cart.items, couponCode);
  const [f, setF] = useState({ name: '', email: '', phone: '', line1: '', line2: '', city: '', state: 'Karnataka', pincode: '', giftNote: '', gift: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saveAs, setSaveAs] = useState('Home');
  useEffect(() => {
    const g = loadGift();
    setCouponCode(loadPromo());
    setF((x) => ({ ...x, gift: g.gift, giftNote: g.note, hidePrices: g.hide, name: x.name || user?.name || '', email: x.email || user?.email || '' }));
  }, [user]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  if (cart.ready && !cart.items.length) {
    return <div className="wrap stack gap-16 center" style={{ padding: "80px 0" }}><h1 className="h2">Your bag is empty.</h1><Btn href="/shop">Visit the shop</Btn></div>;
  }

  const pay = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const o = await call('/checkout', { method: 'POST', body: {
        items: cart.items, couponCode, saveAs, name: f.name || user?.name, email: f.email || user?.email, phone: f.phone,
        address: { line1: f.line1, line2: f.line2, city: f.city, state: f.state, pincode: f.pincode }, giftNote: f.gift ? f.giftNote : '', hidePrices: !!f.hidePrices
      } });
      if (!o.razorpay && o.orderId) {
        cart.clear();
        try { sessionStorage.removeItem(PROMO_KEY); } catch { /* blocked */ }
        router.push(`/order/${o.orderId}`);
        return;
      }
      if (!o.razorpay) { setError('Online payments are not connected yet. Your order is saved, and we will contact you to complete it.'); setBusy(false); return; }
      const ok = await loadRazorpay();
      if (!ok) throw new Error('Could not load the payment window. Check your connection and try again.');
      const rz = new window.Razorpay({
        key: o.razorpay.keyId, amount: o.razorpay.amount, currency: 'INR', order_id: o.razorpay.orderId,
        name: 'Paniquill', description: `Order #PQ${o.number}`, image: '/img/logo.png',
        prefill: { name: f.name, email: f.email, contact: f.phone }, theme: { color: '#003366' },
        handler: async (resp) => {
          try { await call('/checkout/verify', { method: 'POST', body: resp }); cart.clear(); try { sessionStorage.removeItem(PROMO_KEY); } catch { /* blocked */ } router.push(`/order/${o.orderId}`); }
          catch (err) { setError(err.message); setBusy(false); }
        },
        modal: { ondismiss: () => setBusy(false) }
      });
      rz.on('payment.failed', async () => { await call('/checkout/failed', { method: 'POST', body: { orderId: o.orderId } }).catch(() => {}); setBusy(false); router.push('/payment-failed'); });
      rz.open();
    } catch (err) { setError(err.message); setBusy(false); }
  };

  return (
    <form onSubmit={pay} className="wrap stack gap-32" style={{ paddingTop: 40, paddingBottom: 96 }}>
      <Crumbs items={[['Home', '/'], ['Your bag', '/cart'], ['Checkout']]} />
      <div className="row between" style={{ flexWrap: 'wrap', gap: 16 }}><h1 className="h1">Where should it <em className="it">go?</em></h1><Steps at={1} /></div>
      <div className="cart-row">
        <div className="stack gap-20">
          <div className="card stack gap-16">
            <h2 className="h3">Delivery address</h2>
            <div className="grid g2">
              <div className="field"><label htmlFor="n">Full name</label><input id="n" className="input" required value={f.name} onChange={set('name')} autoComplete="name" /></div>
              <div className="field"><label htmlFor="ph">Phone number</label><input id="ph" className="input" required inputMode="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="+91 10 digit mobile number" /></div>
            </div>
            <div className="field"><label htmlFor="em">Email address</label><input id="em" className="input" type="email" required value={f.email} onChange={set('email')} autoComplete="email" placeholder="you@example.com" /><span className="small muted">We send your order updates here</span></div>
            <div className="grid g2">
              <div className="field"><label htmlFor="pc">Pincode</label><input id="pc" className="input" required inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} value={f.pincode} onChange={set('pincode')} autoComplete="postal-code" placeholder="6 digit pincode" /></div>
              <div className="field"><label htmlFor="c">City</label><input id="c" className="input" required value={f.city} onChange={set('city')} autoComplete="address-level2" placeholder="City" /></div>
              <div className="field"><label htmlFor="st">State</label><select id="st" className="select" value={f.state} onChange={set('state')}>{STATES.map((s) => <option key={s}>{s}</option>)}</select></div>
              <div className="field"><label htmlFor="l2">Landmark</label><input id="l2" className="input" value={f.line2} onChange={set('line2')} autoComplete="address-line2" placeholder="Optional" /></div>
            </div>
            <div className="field"><label htmlFor="l1">Address</label><textarea id="l1" className="textarea" required value={f.line1} onChange={set('line1')} autoComplete="address-line1" placeholder="House number, street and area" style={{ minHeight: 80 }} /></div>
            <div className="stack gap-8"><span className="small">Save as</span><div className="wrap-row">{['Home', 'Work', 'Other'].map((t) => <button type="button" key={t} className="pill" aria-pressed={saveAs === t} onClick={() => setSaveAs(t)}>{t}</button>)}</div></div>
            <label className="check"><input type="checkbox" defaultChecked /> Billing address is the same as delivery</label>
            {f.gift && <div className="field"><label htmlFor="gn">Gift note</label><textarea id="gn" className="textarea" maxLength={300} value={f.giftNote} onChange={set('giftNote')} style={{ minHeight: 80 }} /></div>}
          </div>
          <div className="wrap-row" style={{ gap: 16 }}><button className="btn btn-primary" disabled={busy || !quote}>{busy ? 'Opening secure payment…' : 'Continue to payment'}<Icon name="arrow" /></button><a href="/cart" className="link">Back to bag</a></div>
        </div>
        <aside className="card stack gap-16 sticky-side">
          <h2 className="h3">Order summary</h2>
          {(quote?.lines || []).map((l) => (
            <div key={l.slug} className="row gap-12"><div className="photo" style={{ width: 56, aspectRatio: '1', flex: 'none', borderRadius: 12 }}>{l.image && <Image src={l.image} alt="" fill sizes="56px" style={{ objectFit: 'cover' }} />}</div><span style={{ flex: 1 }}>{l.name} × {l.qty}</span><b>{rupees(l.total)}</b></div>
          ))}
          {quote?.discountPaise > 0 && <div className="row between" style={{ color: '#1d6e42' }}><span>Discount ({quote.couponCode})</span><span>−{rupees(quote.discountPaise)}</span></div>}
          <div className="row between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}><span>Shipping</span><span>{quote?.shipping ? rupees(quote.shipping) : 'Free'}</span></div>
          <div className="row between h4"><span>Total</span><span>{quote ? rupees(quote.total) : '…'}</span></div>
          {(error || quoteErr) && <p className="err" role="alert">{error || quoteErr}</p>}
          <p className="small soft row gap-8"><Icon name="lock" size={14} /> The final price is confirmed securely when you pay with Razorpay.</p>
        </aside>
      </div>
    </form>
  );
}

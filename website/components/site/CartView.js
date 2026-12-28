'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { useCart } from '@/components/shared/Providers';
import { Btn, CircleLoader, Crumbs, ProductCard } from '@/components/shared/ui';
import { call, rupees } from '@/lib/api';

export function useQuote(items, couponCode = '') {
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const key = JSON.stringify({ items, couponCode });
  useEffect(() => {
    if (!items.length) { setQuote(null); return; }
    let live = true;
    call('/cart/quote', { method: 'POST', body: { items, couponCode } }).then((q) => live && (setQuote(q), setError(''))).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return { quote, error };
}

export function Steps({ at }) {
  return <ol className="steps-bar" aria-label="Checkout steps">{['Bag', 'Address', 'Payment'].map((t, i) => <li key={t} className={i < at ? 'done' : i === at ? 'on' : ''}><span>{i < at ? '✓' : i + 1}</span>{t}</li>)}</ol>;
}

export const GIFT_KEY = 'pq_gift_v1';
export const loadGift = () => { try { return JSON.parse(sessionStorage.getItem(GIFT_KEY) || 'null') || { gift: false, note: '', hide: true }; } catch { return { gift: false, note: '', hide: true }; } };
export const PROMO_KEY = 'pq_promo_v1';
export const loadPromo = () => { try { return sessionStorage.getItem(PROMO_KEY) || ''; } catch { return ''; } };

function EmptyBag() {
  const [products, setProducts] = useState([]);
  useEffect(() => { call('/products').then((d) => setProducts(d.products || [])).catch(() => {}); }, []);
  return (
    <>
      <section className="empty-bag craft">
        <span className="watermark" aria-hidden="true">soon</span>
        <div className="wrap stack gap-16" style={{ alignItems: 'center', textAlign: 'center' }}>
          <img src="/img/cozy/illoQuillBook.png" alt="" width="88" height="88" />
          <p className="eyebrow">Your bag</p>
          <h1 className="h1">Your bag is empty, <em className="it">for now.</em></h1>
          <p className="soft max-560">Nothing here yet. Have a look at the journal and Care in a Box, or check in with yourself first.</p>
          <div className="wrap-row" style={{ justifyContent: 'center', gap: 12 }}><Btn href="/shop">Go to shop</Btn><Btn href="/free-tools/anxiety-meter" kind="secondary" arrow={false}>Take the Anxiety Meter</Btn></div>
        </div>
      </section>
      <section className="section bg-ivory">
        <div className="wrap stack gap-40">
          <div className="head-row" style={{ marginBottom: 0 }}><div className="stack gap-12"><p className="eyebrow">Popular picks</p><h2 className="h2">A gentle place to <em className="it">start.</em></h2></div><Link href="/shop" className="link">View all <Icon name="arrow" /></Link></div>
          <div className="grid g3">{products.map((p) => <ProductCard key={p.slug} p={p} />)}</div>
        </div>
      </section>
    </>
  );
}

export default function CartView() {
  const cart = useCart();
  const [gift, setGiftState] = useState({ gift: false, note: '', hide: true });
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const { quote, error } = useQuote(cart.items, appliedPromo);
  useEffect(() => {
    setGiftState(loadGift());
    const saved = loadPromo();
    if (saved) { setPromoInput(saved); setAppliedPromo(saved); }
  }, []);
  const setGift = (g) => { const n = { ...gift, ...g }; setGiftState(n); try { sessionStorage.setItem(GIFT_KEY, JSON.stringify(n)); } catch { /* blocked */ } };
  const applyPromo = (e) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    setAppliedPromo(code);
    try { if (code) sessionStorage.setItem(PROMO_KEY, code); else sessionStorage.removeItem(PROMO_KEY); } catch { /* blocked */ }
  };
  if (!cart.ready) return <div className="wrap section"><CircleLoader label="Loading your bag…" /></div>;
  if (!cart.items.length) return <EmptyBag />;
  return (
    <div className="wrap stack gap-32" style={{ paddingTop: 40, paddingBottom: 96 }}>
      <Crumbs items={[['Home', '/'], ['Shop', '/shop'], ['Your bag']]} />
      <div className="row between" style={{ flexWrap: 'wrap', gap: 16 }}><h1 className="h1">Your <em className="it">bag.</em></h1><Steps at={0} /></div>
      <div className="cart-row">
        <div className="stack gap-12">
          {(quote?.lines || []).map((l) => (
            <div key={l.slug} className="card row gap-20" style={{ alignItems: 'center' }}>
              <div className="photo" style={{ width: 110, aspectRatio: '1', flex: 'none', borderRadius: 16 }}>{l.image && <Image src={l.image} alt="" fill sizes="110px" style={{ objectFit: 'cover' }} />}</div>
              <div className="stack gap-8" style={{ flex: 1 }}>
                <Link href={`/shop/${l.slug}`} className="h4">{l.name}</Link>
                <span className="small soft">{rupees(l.unit)} each</span>
                <div className="row gap-16">
                  <div className="qty"><button aria-label="Fewer" onClick={() => cart.set(l.slug, l.qty - 1)}><Icon name="minus" size={14} /></button><span>{l.qty}</span><button aria-label="More" onClick={() => cart.set(l.slug, l.qty + 1)}><Icon name="plus" size={14} /></button></div>
                  <button className="btn-text small" style={{ border: 'none', background: 'none', cursor: 'pointer', color: 'var(--muted)' }} onClick={() => cart.set(l.slug, 0)}>Remove</button>
                </div>
              </div>
              <b>{rupees(l.total)}</b>
            </div>
          ))}
          {error && <p className="err" role="alert">{error}</p>}
          <div className="gift-panel">
            <div className="row gap-12"><span className="icon-circle" style={{ background: 'var(--paper)', width: 40, height: 40 }}><Icon name="heart" /></span><div><b className="h4">Sending this as a gift?</b><p className="small soft">Add a note and we will tuck it into the Paniquill gift box.</p></div></div>
            <label className="check"><input type="checkbox" checked={gift.gift} onChange={(e) => setGift({ gift: e.target.checked })} /> Yes, this is a gift</label>
            {gift.gift && <>
              <div className="field"><label htmlFor="gn">Personal note</label><textarea id="gn" className="textarea" maxLength={300} value={gift.note} onChange={(e) => setGift({ note: e.target.value })} placeholder="Thinking of you. Be gentle with yourself this month." style={{ minHeight: 90 }} /><span className="small muted">{300 - gift.note.length} characters left</span></div>
              <label className="check"><input type="checkbox" checked={gift.hide} onChange={(e) => setGift({ hide: e.target.checked })} /> Hide prices on the invoice</label>
            </>}
          </div>
          <form className="stack gap-8" onSubmit={applyPromo}>
            <label htmlFor="promo" className="small" style={{ fontWeight: 600 }}>Promo code</label>
            <div className="pin-field" style={{ border: '1px solid var(--line)' }}><Icon name="gift" /><input id="promo" placeholder="Enter code" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} /><button type="submit">Apply</button></div>
            {appliedPromo && quote?.couponMessage && <p className="small" style={{ color: quote.couponCode ? '#1d6e42' : '#b91c1c' }} role="status">{quote.couponMessage}</p>}
          </form>
        </div>
        <aside className="card stack gap-16 sticky-side">
          <h2 className="h3">Order summary</h2>
          {(quote?.lines || []).map((l) => <div key={l.slug} className="row gap-12 small"><div className="photo" style={{ width: 44, aspectRatio: '1', flex: 'none', borderRadius: 10 }}>{l.image && <Image src={l.image} alt="" fill sizes="44px" style={{ objectFit: 'cover' }} />}</div><span style={{ flex: 1 }}><b>{l.name}</b><br /><span className="muted">Qty {l.qty}</span></span><span>{rupees(l.total)}</span></div>)}
          <div className="row between"><span>Subtotal</span><span>{quote ? rupees(quote.subtotal) : '…'}</span></div>
          {quote?.discountPaise > 0 && <div className="row between" style={{ color: '#1d6e42' }}><span>Discount ({quote.couponCode})</span><span>−{rupees(quote.discountPaise)}</span></div>}
          <div className="row between"><span>Shipping</span><span>{quote ? (quote.shipping ? rupees(quote.shipping) : 'Free') : '…'}</span></div>
          {gift.gift && <div className="row between"><span>Gift note</span><span>Added</span></div>}
          <div className="row between h4" style={{ borderTop: '1px solid var(--line)', paddingTop: 14 }}><span>Total</span><span>{quote ? rupees(quote.total) : '…'}</span></div>
          <Btn href="/checkout" className="btn-block">Go to checkout</Btn>
          <Link href="/shop" className="link small">Continue shopping</Link>
          <p className="small soft row gap-8"><Icon name="lock" size={14} /> The final price is confirmed securely when you pay.</p>
        </aside>
      </div>
    </div>
  );
}

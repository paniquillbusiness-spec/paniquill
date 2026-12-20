'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/shared/Icon';
import { useCart } from '@/components/shared/Providers';
import { call } from '@/lib/api';

export default function BuyBox({ slug, inStock, stock }) {
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [pin, setPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const cart = useCart();
  const router = useRouter();
  const add = () => { cart.add(slug, qty); setAdded(true); setTimeout(() => setAdded(false), 2200); };
  const check = async (e) => {
    e.preventDefault();
    try { const d = await call(`/pincode/${pin}`); setPinMsg(d.message); } catch (err) { setPinMsg(err.message); }
  };
  return (
    <div className="stack gap-16">
      {!inStock ? <p className="status bad">Out of stock right now</p> : stock < 10 ? <p className="status warn" style={{ alignSelf: 'flex-start' }}>Only {stock} left</p> : null}
      <div className="stack gap-8">
        <span className="small soft">Quantity</span>
        <div className="qty" style={{ alignSelf: 'flex-start' }}>
          <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Fewer"><Icon name="minus" size={16} /></button>
          <span aria-live="polite">{qty}</span>
          <button onClick={() => setQty((q) => Math.min(10, stock || 10, q + 1))} aria-label="More"><Icon name="plus" size={16} /></button>
        </div>
      </div>
      <div className="wrap-row" style={{ gap: 12 }}>
        <button className="btn btn-primary" disabled={!inStock} onClick={add}>{added ? 'Added to bag' : 'Add to bag'}<Icon name={added ? 'check' : 'arrow'} /></button>
        <button className="btn btn-secondary" disabled={!inStock} onClick={() => { cart.add(slug, qty); router.push('/checkout'); }}>Buy now</button>
      </div>
      <form onSubmit={check} className="card stack gap-12" style={{ background: 'var(--sand)', border: 'none' }}>
        <label htmlFor="pin" className="small" style={{ fontWeight: 600 }}>Check delivery to your pincode</label>
        <div className="pin-field"><Icon name="truck" /><input id="pin" inputMode="numeric" maxLength={6} placeholder="Enter 6 digit pincode" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /><button>Check</button></div>
        {pinMsg && <p className="small" role="status">{pinMsg}</p>}
        <div className="reassure"><span><Icon name="lock" /> Secure online payment</span><span><Icon name="heart" /> Gift note at checkout</span><span><Icon name="shield" /> Therapist approved</span></div>
      </form>
    </div>
  );
}

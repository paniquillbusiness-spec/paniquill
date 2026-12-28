'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/shared/Icon';
import { useAuth } from '@/components/shared/Providers';
import { call, rupees } from '@/lib/api';

const DEFAULT_FEATURES = ['Anxiety Meter and Mood Mirror', 'Reflection Prompts and Breathe', 'AI Companion and gentle reminders'];

const loadRazorpay = () => new Promise((resolve) => {
  if (typeof window !== 'undefined' && window.Razorpay) return resolve(true);
  const s = document.createElement('script');
  s.src = 'https://checkout.razorpay.com/v1/checkout.js';
  s.onload = () => resolve(true);
  s.onerror = () => resolve(false);
  document.body.appendChild(s);
});

export default function Upgrade() {
  const { user, refreshUser } = useAuth();
  const [plans, setPlans] = useState([]);
  const [busyId, setBusyId] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    call('/plans')
      .then((d) => setPlans(Array.isArray(d) ? d : d.plans || []))
      .catch(() => {});
  }, []);

  const ended = user?.plan === 'trial' && user?.trialEndsAt && new Date(user.trialEndsAt) < new Date();

  async function handleSubscribe(plan) {
    setBusyId(plan.id);
    setMsg('');
    setErr('');
    try {
      const res = await call('/plans/checkout', { method: 'POST', body: { planId: plan.id } });
      if (res.testMode || !res.keyId || !res.gatewayOrderId) {
        try {
          await call('/plans/verify', { method: 'POST', body: { planOrderId: res.planOrderId, testConfirm: true } });
          await refreshUser();
          setMsg(`${plan.name} is now active! Welcome to Journal Hub Plus.`);
        } catch {
          setErr('Online payments are temporarily unavailable. Please try again shortly or contact support@paniquill.com.');
        }
        return;
      }
      const ok = await loadRazorpay();
      if (!ok) { setErr('Could not load Razorpay Checkout. Please check your connection and try again.'); return; }
      const rz = new window.Razorpay({
        key: res.keyId,
        amount: res.amountPaise,
        currency: res.currency || 'INR',
        name: 'Paniquill',
        description: plan.name,
        order_id: res.gatewayOrderId,
        prefill: { name: user?.name || '', email: user?.email || '' },
        theme: { color: '#1b3556' },
        handler: async (rzpRes) => {
          try {
            await call('/plans/verify', {
              method: 'POST',
              body: {
                planOrderId: res.planOrderId,
                razorpay_order_id: rzpRes.razorpay_order_id,
                razorpay_payment_id: rzpRes.razorpay_payment_id,
                razorpay_signature: rzpRes.razorpay_signature,
              },
            });
            await refreshUser();
            setMsg(`${plan.name} is now active! Welcome to Journal Hub Plus.`);
          } catch (e) {
            setErr(e.message || 'Payment verification failed.');
          }
        },
      });
      rz.open();
    } catch (e) {
      setErr(e.message || 'Could not start plan checkout.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="stack gap-24" style={{ alignItems: 'center', textAlign: 'center', paddingTop: 16 }}>
      <img src="/img/cozy/illoPlantClay.png" alt="" width="64" height="64" />
      <p className="eyebrow">{ended ? 'Your free week has ended' : 'Journal Hub plans'}</p>
      <h1 className="h1" style={{ fontSize: 44 }}>Your pages are <em className="it">safe and waiting.</em></h1>
      <p className="soft max-560">Pick a plan to keep using the Journal Hub. Your journal entries and moods stay exactly where you left them.</p>
      <div className="up-grid">
        {plans.map((p, idx) => {
          const best = idx === 1;
          const features = Array.isArray(p.features) && p.features.length ? p.features : DEFAULT_FEATURES;
          const period = p.periodDays === 30 ? 'per month' : p.periodDays === 90 ? 'per quarter' : p.periodDays === 365 ? 'per year' : `for ${p.periodDays} days`;
          return (
            <div key={p.id} className={`up-card ${best ? 'best' : ''}`}>
              <div className="row between">
                <p className="eyebrow">{p.name}</p>
                {(p.badge || best) && <span className="pill apricot" style={{ fontSize: 11 }}>{p.badge || 'Best value'}</span>}
              </div>
              <p className="price-l">{rupees(p.pricePaise)}</p>
              <p className="small" style={{ opacity: 0.75 }}>{period}</p>
              <ul className="up-list">
                {features.map((f) => <li key={f}><Icon name="sparkle" size={14} />{f}</li>)}
              </ul>
              <button
                type="button"
                disabled={busyId === p.id}
                className={`btn ${best ? 'btn-apricot' : 'btn-primary'} btn-block`}
                onClick={() => handleSubscribe(p)}
              >
                {busyId === p.id ? 'Activating…' : `Choose ${p.name}`}
                <Icon name="arrow" />
              </button>
            </div>
          );
        })}
      </div>
      {msg && <p className="note" style={{ background: 'var(--sage)' }} role="status">{msg}</p>}
      {err && <p className="err" role="alert">{err}</p>}
      <p className="small muted">Cancel any time. Access continues until the period ends.</p>
    </div>
  );
}

'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { CircleLoader } from '@/components/shared/ui';
import { useAuth } from '@/components/shared/Providers';
import { call, rupees } from '@/lib/api';
import { AccHead, fmtDate } from './AccountShell';

export default function Plan() {
  const { user, refreshUser } = useAuth();
  const [plans, setPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    call('/plans')
      .then((d) => setPlans(Array.isArray(d) ? d : d.plans || []))
      .catch(() => {})
      .finally(() => setPlansLoading(false));
  }, []);

  const trial = user.plan === 'trial';
  const left = user.trialEndsAt ? Math.max(0, Math.ceil((new Date(user.trialEndsAt) - Date.now()) / 86400000)) : 0;
  const start = user.trialEndsAt ? new Date(new Date(user.trialEndsAt).getTime() - 7 * 86400000) : null;
  const name = trial ? 'Free trial' : user.plan === 'free' ? 'Free' : 'Journal Hub Plus';

  async function choosePlan(plan) {
    setBusyId(plan.id);
    setMsg('');
    setErr('');
    try {
      const res = await call('/plans/checkout', { method: 'POST', body: { planId: plan.id } });
      if (res.testMode || !res.keyId || !res.gatewayOrderId) {
        try {
          await call('/plans/verify', { method: 'POST', body: { planOrderId: res.planOrderId, testConfirm: true } });
          await refreshUser();
          setMsg(`${plan.name} is now active on your account!`);
        } catch {
          setErr('Online payments are temporarily unavailable. Please try again shortly or contact support@paniquill.com.');
        }
        return;
      }
      if (!window.Razorpay) {
        await new Promise((resolve) => {
          const s = document.createElement('script');
          s.src = 'https://checkout.razorpay.com/v1/checkout.js';
          s.onload = () => resolve(true);
          s.onerror = () => resolve(false);
          document.body.appendChild(s);
        });
      }
      if (!window.Razorpay) { setErr('Could not load Razorpay Checkout. Please try again.'); return; }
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
            setMsg(`${plan.name} is now active on your account!`);
          } catch (e) {
            setErr(e.message || 'Payment verification failed.');
          }
        },
      });
      rz.open();
    } catch (e) {
      setErr(e.message || 'Could not activate plan.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="stack gap-24">
      <AccHead title="My" it="plan." sub="Manage your Journal Hub membership." />
      <div className="plan-now">
        <div className="stack gap-12" style={{ flex: 1 }}>
          <p className="eyebrow" style={{ color: 'var(--apricot)' }}>Current plan</p>
          <h2 className="h2" style={{ color: 'var(--ivory)', fontSize: 36 }}>{name}</h2>
          {trial && (
            <>
              <p className="small">{left} days left of your 7 day trial</p>
              <div className="plan-bar"><span style={{ width: `${Math.min(100, ((7 - left) / 7) * 100)}%` }} /></div>
            </>
          )}
          {user.plan === 'plus' && user.planActiveUntil && (
            <p className="small">Active through {fmtDate(user.planActiveUntil)}</p>
          )}
          {user.plan === 'free' && <p className="small">Mood Mirror and the Anxiety Meter stay free, always.</p>}
        </div>
        <Link href="/hub/upgrade" className="btn btn-apricot">Upgrade<Icon name="arrow" /></Link>
      </div>

      {msg && <p className="note" style={{ background: 'var(--sage)' }} role="status">{msg}</p>}
      {err && <p className="err" role="alert">{err}</p>}

      {plansLoading ? (
        <div className="card"><CircleLoader label="Loading plans…" /></div>
      ) : (
      <div className="grid g2">
        {plans.map((p, idx) => {
          const best = idx === 1;
          const period = p.periodDays === 30 ? 'per month' : p.periodDays === 90 ? 'per quarter' : p.periodDays === 365 ? 'per year' : `for ${p.periodDays} days`;
          return (
            <div key={p.id} className={`${best ? 'tile bg-apricot' : 'card'} stack gap-8`} style={{ padding: 24 }}>
              <div className="row between">
                <p className="eyebrow">{p.name}</p>
                {p.badge && <span className="pill sage" style={{ fontSize: 11 }}>{p.badge}</span>}
              </div>
              <p className="price-l">{rupees(p.pricePaise)}</p>
              <p className="small soft">
                {period}{p.description ? ` · ${p.description}` : ''}
              </p>
              <button
                type="button"
                disabled={busyId === p.id}
                onClick={() => choosePlan(p)}
                className={`btn ${best ? 'btn-primary' : 'btn-secondary'}`}
                style={{ alignSelf: 'flex-start', marginTop: 8 }}
              >
                {busyId === p.id ? 'Activating…' : `Choose ${p.name}`}
                <Icon name="arrow" />
              </button>
            </div>
          );
        })}
      </div>
      )}

      <h2 className="h3" style={{ marginTop: 8 }}>Billing history</h2>
      <div className="acc-table">
        <div className="acc-tr acc-th"><span>Date</span><span>Description</span><span>Amount</span><span>Status</span></div>
        {start ? (
          <div className="acc-tr">
            <span>{fmtDate(start)}</span>
            <span>Journal Hub 7-day free trial</span>
            <span>₹0</span>
            <span><span className="pill sage">{left ? 'Active' : 'Ended'}</span></span>
          </div>
        ) : (
          <div className="acc-tr"><span className="soft" style={{ gridColumn: '1 / -1' }}>No billing yet.</span></div>
        )}
      </div>
    </div>
  );
}

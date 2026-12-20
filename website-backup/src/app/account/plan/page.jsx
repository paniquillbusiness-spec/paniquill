'use client';

import { useState, useEffect } from 'react';
import AccountShell from '../../../components/AccountShell';
import PaniquillLoader from '../../../components/PaniquillLoader';
import { useAuth } from '../../../lib/auth';
import { SITE } from '../../../lib/site';

export default function AccountPlanPage() {
  const { token, loggedIn } = useAuth();
  const [plans, setPlans] = useState([]);
  const [membership, setMembership] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyPlanId, setBusyPlanId] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, aRes] = await Promise.all([
        fetch(`${SITE.apiBase}/plans`),
        loggedIn && token
          ? fetch(`${SITE.apiBase}/account/analytics`, {
              credentials: 'include',
              headers: { Authorization: `Bearer ${token}` },
            })
          : Promise.resolve(null),
      ]);
      if (pRes.ok) setPlans(await pRes.json());
      if (aRes && aRes.ok) {
        const an = await aRes.json();
        setMembership(an.membership || null);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [loggedIn, token]);

  const handleSubscribe = async (plan) => {
    if (!loggedIn || !token) {
      window.location.href = '/login?redirect=/account/plan';
      return;
    }
    setBusyPlanId(plan.id);
    setMsg('');
    setErr('');
    try {
      const chkRes = await fetch(`${SITE.apiBase}/plans/checkout`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ planId: plan.id }),
      });
      const chk = await chkRes.json().catch(() => ({}));
      if (!chkRes.ok) throw new Error(chk.message || 'Could not start plan checkout.');

      if (chk.testMode) {
        const verRes = await fetch(`${SITE.apiBase}/plans/verify`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ planOrderId: chk.planOrderId, testConfirm: true }),
        });
        const ver = await verRes.json().catch(() => ({}));
        if (!verRes.ok) throw new Error(ver.message || 'Could not activate membership.');
        setMsg(`✓ ${plan.name} is now active until ${new Date(ver.planActiveUntil).toLocaleDateString('en-IN', { dateStyle: 'long' })}! A confirmation email has been sent.`);
        await loadData();
        return;
      }

      // Live Razorpay checkout modal when real keys are configured
      if (typeof window !== 'undefined' && window.Razorpay && chk.keyId) {
        const rzp = new window.Razorpay({
          key: chk.keyId,
          amount: chk.amountPaise,
          currency: chk.currency || 'INR',
          name: 'Paniquill',
          description: plan.name,
          order_id: chk.gatewayOrderId,
          handler: async (response) => {
            const verRes = await fetch(`${SITE.apiBase}/plans/verify`, {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({ planOrderId: chk.planOrderId, ...response }),
            });
            const ver = await verRes.json().catch(() => ({}));
            if (verRes.ok) {
              setMsg(`✓ ${plan.name} is now active until ${new Date(ver.planActiveUntil).toLocaleDateString('en-IN', { dateStyle: 'long' })}!`);
              loadData();
            } else {
              setErr(ver.message || 'Payment verification failed.');
            }
          },
          theme: { color: '#003366' },
        });
        rzp.open();
      } else {
        throw new Error('Payment gateway script not loaded. Please refresh and try again.');
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusyPlanId('');
    }
  };

  const status = membership?.status || 'trial';
  const daysLeft = membership?.daysLeft ?? 7;
  const pct = status === 'active' ? 100 : Math.min(100, Math.max(8, Math.round(((7 - Math.min(7, daysLeft)) / 7) * 100)));

  return (
    <AccountShell activeTab="plan" title="My plan" subtitle="Manage your 7-day free trial and Paniquill calm membership.">
      {loading ? (
        <div className="py-12 flex justify-center"><PaniquillLoader variant="inline" showBrand={false} label="" size={56} /></div>
      ) : (
        <>
          {/* Current Status Card */}
          <div className="rounded-[22px] bg-[#F8EDE4] border border-[#EBE0D6] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#D96236] m-0 mb-1">
                  Current membership
                </p>
                <h2 className="font-serif font-bold text-[26px] sm:text-[30px] text-[#003366] leading-tight m-0 [font-family:'Playfair_Display',serif]">
                  {status === 'active' ? 'Active Membership' : status === 'trial' ? '7-Day Free Trial' : 'Trial Expired'}
                </h2>
                <p className="text-[14px] text-[#334155] mt-1.5 mb-0">
                  {status === 'active'
                    ? `Active for ${daysLeft} more day${daysLeft === 1 ? '' : 's'} (until ${new Date(membership.planActiveUntil).toLocaleDateString('en-IN', { dateStyle: 'medium' })}).`
                    : status === 'trial'
                      ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining in your free trial. Upgrade anytime for uninterrupted access.`
                      : 'Your 7-day free trial has ended. Choose a membership plan below to continue using all tools.'}
                </p>
              </div>
              <span className={`px-4 py-1.5 rounded-full text-[12.5px] font-semibold ${status === 'active' ? 'bg-[#dcf2e4] text-[#1d6e42]' : status === 'trial' ? 'bg-[#fbeed7] text-[#9a6315]' : 'bg-[#fdecea] text-[#b91c1c]'}`}>
                {status === 'active' ? '● Active' : status === 'trial' ? '● Free Trial' : '● Expired'}
              </span>
            </div>

            {status === 'trial' && (
              <div className="mt-4 w-full max-w-[360px] h-[8px] rounded-full bg-white overflow-hidden">
                <div className="h-full rounded-full bg-[#003366] transition-all" style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>

          {msg && <div className="mt-5 rounded-[14px] bg-[#dcf2e4] border border-[#b7e4c7] px-4 py-3 text-[13.5px] text-[#1d6e42] font-medium">{msg}</div>}
          {err && <div className="mt-5 rounded-[14px] bg-[#fdecea] border border-[#f5c2c7] px-4 py-3 text-[13.5px] text-[#b91c1c] font-medium" role="alert">{err}</div>}

          {/* Database-Managed Membership Plans */}
          <div className="mt-7">
            <h2 className="font-serif font-bold text-[22px] sm:text-[26px] text-[#003366] m-0 mb-4 [font-family:'Playfair_Display',serif]">
              Available Membership Plans
            </h2>

            {plans.length === 0 ? (
              <p className="text-[14px] text-[#6B7280] bg-[#FAF4EF] rounded-[16px] p-6">No active plans available right now.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {plans.map((plan) => {
                  const price = Math.round((plan.pricePaise || 0) / 100);
                  const mrp = Math.round((plan.mrpPaise || 0) / 100);
                  const isBusy = busyPlanId === plan.id;
                  return (
                    <article key={plan.id} className="rounded-[20px] bg-white border border-[#EBE0D6] p-6 flex flex-col justify-between gap-5 shadow-sm">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <h3 className="font-serif font-bold text-[21px] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
                            {plan.name}
                          </h3>
                          {plan.badge && (
                            <span className="px-3 py-1 rounded-full bg-[#F5ECE5] text-[#D96236] text-[11.5px] font-semibold">
                              {plan.badge}
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline gap-2.5 mb-2">
                          <strong className="text-[28px] font-bold text-[#003366]">₹{price.toLocaleString('en-IN')}</strong>
                          {mrp > price && <del className="text-[15px] text-[#6B7280]">₹{mrp.toLocaleString('en-IN')}</del>}
                          <span className="text-[13px] text-[#6B7280]">/ {plan.periodDays} days</span>
                        </div>
                        {plan.description && <p className="text-[13.5px] text-[#4B5563] m-0 mb-4">{plan.description}</p>}
                        {Array.isArray(plan.features) && plan.features.length > 0 && (
                          <ul className="list-none p-0 m-0 space-y-2 text-[13.5px] text-[#003366]">
                            {plan.features.map((f, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="text-[#1d6e42] font-bold">✓</span>
                                <span>{f}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(busyPlanId)}
                        onClick={() => handleSubscribe(plan)}
                        className="w-full h-[46px] rounded-full bg-[#003366] text-white text-[14px] font-semibold border-0 hover:bg-[#002244] transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {isBusy ? 'Processing…' : status === 'active' ? 'Extend Membership' : 'Activate Plan'}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </AccountShell>
  );
}

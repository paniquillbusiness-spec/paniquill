'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import AccountShell from '../../../components/AccountShell';
import { useAuth } from '../../../lib/auth';
import { SITE } from '../../../lib/site';

export default function AccountProfilePage() {
  const { user, token, loggedIn, login } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [reminderTime, setReminderTime] = useState('8:00 PM');
  const [savedAddress, setSavedAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [isErr, setIsErr] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMsg, setResetMsg] = useState('');

  const sendPasswordResetLink = async () => {
    setResetBusy(true);
    setResetMsg('');
    try {
      const res = await fetch(`${SITE.apiBase}/account/password-reset-link`, {
        method: 'POST',
        credentials: 'include',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not send reset link.');
      setResetMsg(data.message || 'Password reset link sent to your email.');
    } catch (err) {
      setResetMsg(`Error: ${err.message}`);
    } finally {
      setResetBusy(false);
    }
  };

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
      setPhone(user.phone || '');
    }
  }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    setIsErr(false);

    try {
      if (loggedIn && token) {
        const res = await fetch(`${SITE.apiBase}/account/profile`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          credentials: 'include',
          body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
        });
        const updated = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(updated.message || 'Could not update profile.');
        login(updated, token);
      }
      setMsg('Profile changes saved.');
    } catch (err) {
      setIsErr(true);
      setMsg(err.message || 'Could not update profile right now.');
    } finally {
      setBusy(false);
    }
  };

  const fieldCls =
    'w-full h-[46px] px-4 rounded-[12px] border-0 bg-[#F3F2F0] text-[14px] text-[#003366] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#003366]/25 transition-all';

  return (
    <AccountShell activeTab="profile" title="My profile">
      <form
        onSubmit={submit}
        className="md:rounded-[24px] md:bg-[#F8EDE4] md:p-7 lg:p-8"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <div>
            <label
              htmlFor="prof-name"
              className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
            >
              Full name
            </label>
            <input
              id="prof-name"
              type="text"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={fieldCls}
            />
          </div>

          <div>
            <label
              htmlFor="prof-email"
              className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
            >
              Email
            </label>
            <input
              id="prof-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={Boolean(user?.email)}
              className={`${fieldCls} ${user?.email ? 'opacity-80 cursor-not-allowed' : ''}`}
            />
          </div>

          <div>
            <label
              htmlFor="prof-phone"
              className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
            >
              Phone
            </label>
            <input
              id="prof-phone"
              type="tel"
              placeholder="+91"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={fieldCls}
            />
          </div>

          <div>
            <label
              htmlFor="prof-reminder"
              className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
            >
              Reminder time <span className="hidden md:inline">(email)</span>
            </label>
            <input
              id="prof-reminder"
              type="text"
              placeholder="8:00 PM"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className={fieldCls}
            />
          </div>
        </div>

        <div className="mt-4 sm:mt-5">
          <label
            htmlFor="prof-address"
            className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
          >
            Saved address
          </label>
          <input
            id="prof-address"
            type="text"
            placeholder="House, street, city, state, PIN, India"
            value={savedAddress}
            onChange={(e) => setSavedAddress(e.target.value)}
            className={fieldCls}
          />
        </div>

        {msg && (
          <p
            role="status"
            className={`mt-4 text-[13px] font-medium m-0 ${
              isErr ? 'text-[#B3261E]' : 'text-[#2E6B3F]'
            }`}
          >
            {msg}
          </p>
        )}

        <div className="mt-6 flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <button
            type="submit"
            disabled={busy}
            className="w-full md:w-auto px-7 h-[44px] rounded-full bg-[#003366] text-white text-[13.5px] font-medium border-0 hover:bg-[#002244] active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer"
          >
            {busy ? 'Saving…' : 'Save changes'}
          </button>
          <button
            type="button"
            disabled={resetBusy || !loggedIn}
            onClick={sendPasswordResetLink}
            className="w-full md:w-auto inline-flex items-center justify-center px-7 h-[44px] rounded-full bg-white md:bg-transparent border border-[#003366] text-[#003366] text-[13.5px] font-medium hover:bg-[#003366] hover:text-white transition-colors cursor-pointer disabled:opacity-60"
          >
            {resetBusy ? 'Sending reset link…' : 'Send password reset link'}
          </button>
        </div>
        {resetMsg && (
          <p className={`mt-3 text-[13px] font-medium m-0 ${resetMsg.startsWith('Error:') ? 'text-[#B3261E]' : 'text-[#2E6B3F]'}`}>
            {resetMsg}
          </p>
        )}
      </form>
    </AccountShell>
  );
}

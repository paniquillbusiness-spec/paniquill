'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import AccountShell from '../../../components/AccountShell';
import { useAuth } from '../../../lib/auth';
import { SITE } from '../../../lib/site';

export default function AccountDataPage() {
  const router = useRouter();
  const { user, token, loggedIn, logout } = useAuth();
  const [memories, setMemories] = useState([]);
  const [memoryModal, setMemoryModal] = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [exportMonth, setExportMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [statusMsg, setStatusMsg] = useState('');
  const [statusErr, setStatusErr] = useState(false);

  useEffect(() => {
    if (!loggedIn || !token) return;
    fetch(`${SITE.apiBase}/account/memories`, {
      credentials: 'include',
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setMemories(d.items || []))
      .catch(() => {});
  }, [loggedIn, token]);

  const deleteMemory = async (id) => {
    try {
      const res = await fetch(`${SITE.apiBase}/account/memories/${id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch {}
  };

  const handleExport = async (format) => {
    setBusy(true);
    setStatusMsg('');
    setStatusErr(false);
    try {
      const res = await fetch(`${SITE.apiBase}/account/export?format=${format}&month=${encodeURIComponent(exportMonth)}`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Could not export report.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = format === 'pdf' ? `paniquill-report-${exportMonth}.pdf` : `paniquill-data-${exportMonth}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(`Your ${format.toUpperCase()} report for ${exportMonth} has been downloaded.`);
    } catch (err) {
      setStatusErr(true);
      setStatusMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const requestDeleteOtp = async () => {
    setBusy(true);
    setStatusMsg('');
    setStatusErr(false);
    try {
      const res = await fetch(`${SITE.apiBase}/account/delete/request-otp`, {
        method: 'POST',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Could not send verification OTP.');
      setOtpSent(true);
      setStatusMsg(data.message || '6-digit OTP sent to your email.');
    } catch (err) {
      setStatusErr(true);
      setStatusMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmDeleteAccount = async (e) => {
    e.preventDefault();
    setBusy(true);
    setStatusErr(false);
    try {
      const res = await fetch(`${SITE.apiBase}/account/delete/confirm`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ otp: otpCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Invalid OTP.');
      setDeleteModal(false);
      logout();
      router.push('/?deleted=1');
    } catch (err) {
      setStatusErr(true);
      setStatusMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AccountShell
      activeTab="data"
      title="My data"
      subtitle="Your journal, moods and chats are encrypted and private. Export your monthly report or erase your account anytime."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6 items-stretch">
        {/* Card 1: Companion memory */}
        <article className="rounded-[22px] bg-[#F8EDE4] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-serif font-bold text-[20px] sm:text-[22px] text-[#003366] m-0 mb-2 [font-family:'Playfair_Display',serif]">
              Companion memory
            </h2>
            <p className="text-[13.5px] text-[#4B5563] leading-relaxed m-0">
              Review or delete any memory saved by your AI companion ({memories.length} saved).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMemoryModal(true)}
            className="self-start px-6 h-[42px] rounded-full bg-[#003366] text-white text-[13.5px] font-medium border-0 hover:bg-[#002244] transition-colors cursor-pointer"
          >
            View and delete
          </button>
        </article>

        {/* Card 2: Export monthly report */}
        <article className="rounded-[22px] bg-[#F8EDE4] p-6 sm:p-7 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-serif font-bold text-[20px] sm:text-[22px] text-[#003366] m-0 mb-2 [font-family:'Playfair_Display',serif]">
              Export monthly report
            </h2>
            <p className="text-[13.5px] text-[#4B5563] leading-relaxed m-0 mb-3">
              Download your complete monthly wellness progress, scores, improvement &amp; activity.
            </p>
            <input
              type="month"
              value={exportMonth}
              onChange={(e) => setExportMonth(e.target.value)}
              className="h-[38px] px-3 rounded-[10px] border border-[#DFCFC2] bg-white text-[13px] text-[#003366]"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExport('pdf')}
              className="px-5 h-[40px] rounded-full bg-[#003366] text-white text-[13px] font-medium border-0 hover:bg-[#002244] transition-colors cursor-pointer disabled:opacity-60"
            >
              Download PDF
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExport('json')}
              className="px-4 h-[40px] rounded-full bg-white text-[#003366] text-[13px] font-medium border border-[#003366]/25 hover:bg-[#F3ECE6] transition-colors cursor-pointer disabled:opacity-60"
            >
              JSON
            </button>
          </div>
        </article>

        {/* Card 3: OTP-confirmed Delete my account */}
        <article className="rounded-[22px] bg-[#F8EDE4] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-serif font-bold text-[20px] sm:text-[22px] text-[#003366] m-0 mb-2 [font-family:'Playfair_Display',serif]">
              Delete my account
            </h2>
            <p className="text-[13.5px] text-[#4B5563] leading-relaxed m-0">
              Requires a 6-digit email OTP confirmation. Permanently erases all personal &amp; wellness data.
            </p>
          </div>
          <button
            type="button"
            onClick={() => { setDeleteModal(true); setOtpSent(false); setOtpCode(''); }}
            className="self-start px-6 h-[42px] rounded-full bg-transparent border border-[#C85A3F] text-[#C85A3F] text-[13.5px] font-medium hover:bg-[#C85A3F] hover:text-white transition-colors cursor-pointer"
          >
            Delete account
          </button>
        </article>
      </div>

      {statusMsg && (
        <p
          role="status"
          className={`mt-5 rounded-[14px] px-4 py-3 text-[13.5px] m-0 border ${
            statusErr ? 'bg-[#FDF2F2] border-[#F5C2C7] text-[#B3261E]' : 'bg-[#FAF4EF] border-[#E6D6C9] text-[#003366]'
          }`}
        >
          {statusMsg}
        </p>
      )}

      {/* Companion Memory Modal */}
      <AnimatePresence>
        {memoryModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setMemoryModal(false)}
            className="fixed inset-0 z-[90] bg-[#002244]/45 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog" aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[480px] rounded-[24px] bg-white p-6 sm:p-7 shadow-2xl"
            >
              <h3 className="font-serif font-bold text-[22px] text-[#003366] m-0 mb-2 [font-family:'Playfair_Display',serif]">Companion memory</h3>
              {memories.length === 0 ? (
                <p className="text-[13.5px] text-[#6B7280] bg-[#F8EDE4] rounded-[14px] p-4 m-0">No companion memories saved right now.</p>
              ) : (
                <ul className="list-none p-0 m-0 space-y-2.5 max-h-[300px] overflow-y-auto">
                  {memories.map((item) => (
                    <li key={item.id} className="rounded-[14px] bg-[#F8EDE4] px-4 py-3 flex items-center justify-between gap-3 text-[13.5px] text-[#003366]">
                      <span>{item.fact}</span>
                      <button type="button" onClick={() => deleteMemory(item.id)} className="text-[12px] font-medium text-[#C85A3F] hover:underline bg-transparent border-0 p-0 cursor-pointer shrink-0">
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-5 flex justify-end">
                <button type="button" onClick={() => setMemoryModal(false)} className="px-5 h-[40px] rounded-full bg-[#003366] text-white text-[13px] font-medium border-0 cursor-pointer">Done</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* OTP-Confirmed Delete Account Modal */}
      <AnimatePresence>
        {deleteModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => !busy && setDeleteModal(false)}
            className="fixed inset-0 z-[90] bg-[#002244]/45 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog" aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[460px] rounded-[24px] bg-white p-6 sm:p-7 shadow-2xl"
            >
              <h3 className="font-serif font-bold text-[22px] text-[#9B2C2C] m-0 mb-2 [font-family:'Playfair_Display',serif]">
                Permanently delete account?
              </h3>
              <p className="text-[13.5px] text-[#4B5563] leading-relaxed m-0 mb-4">
                We will send a 6-digit verification OTP to <strong>{user?.email}</strong>. Once confirmed, all personal data, anxiety logs, moods, reflections, and companion chats are permanently erased.
              </p>

              {!otpSent ? (
                <div className="flex flex-wrap gap-3 justify-end">
                  <button type="button" onClick={() => setDeleteModal(false)} className="px-5 h-[42px] rounded-full bg-[#F3F2F0] text-[#003366] text-[13px] font-medium border-0 cursor-pointer">Cancel</button>
                  <button type="button" disabled={busy} onClick={requestDeleteOtp} className="px-6 h-[42px] rounded-full bg-[#C85A3F] text-white text-[13px] font-semibold border-0 cursor-pointer disabled:opacity-60">
                    {busy ? 'Sending OTP…' : 'Send 6-Digit OTP'}
                  </button>
                </div>
              ) : (
                <form onSubmit={confirmDeleteAccount} className="space-y-4">
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#003366] mb-1.5">Enter 6-Digit Email OTP</label>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="w-full h-[46px] px-4 rounded-[12px] border border-[#DFCFC2] bg-[#FAF4EF] text-[18px] tracking-[0.3em] text-center font-bold text-[#003366]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-3 justify-end">
                    <button type="button" onClick={() => setDeleteModal(false)} className="px-5 h-[42px] rounded-full bg-[#F3F2F0] text-[#003366] text-[13px] font-medium border-0 cursor-pointer">Cancel</button>
                    <button type="submit" disabled={busy || otpCode.length !== 6} className="px-6 h-[42px] rounded-full bg-[#B3261E] text-white text-[13px] font-semibold border-0 cursor-pointer disabled:opacity-50">
                      {busy ? 'Deleting…' : 'Confirm & Erase Account'}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AccountShell>
  );
}

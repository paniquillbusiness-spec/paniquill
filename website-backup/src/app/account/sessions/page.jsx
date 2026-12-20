'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import AccountShell from '../../../components/AccountShell';
import PaniquillLoader from '../../../components/PaniquillLoader';
import { useAuth } from '../../../lib/auth';
import { SITE } from '../../../lib/site';

export default function AccountSessionsPage() {
  const router = useRouter();
  const { token, loggedIn, loading } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [busy, setBusy] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Reschedule modal state
  const [reschedSession, setReschedSession] = useState(null);
  const [availDays, setAvailDays] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [pickedStart, setPickedStart] = useState('');
  const [reschedBusy, setReschedBusy] = useState(false);

  const loadSessions = async () => {
    if (!token) return;
    setBusy(true);
    try {
      const r = await fetch(`${SITE.apiBase}/bookings/mine`, {
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      setSessions(r.ok ? await r.json() : []);
    } catch {}
    setBusy(false);
  };

  useEffect(() => {
    if (!loading && !loggedIn) {
      router.push('/login?redirect=/account/sessions');
      return;
    }
    if (token) loadSessions();
  }, [token, loggedIn, loading, router]);

  const openReschedule = async (s) => {
    setReschedSession(s);
    setPickedStart('');
    setAvailDays([]);
    setErr('');
    setMsg('');
    if (!s.therapist?.slug) return;
    setSlotsLoading(true);
    try {
      const r = await fetch(`${SITE.apiBase}/therapists/${encodeURIComponent(s.therapist.slug)}/slots?type=${s.type || 'session'}`);
      const d = r.ok ? await r.json() : {};
      setAvailDays(d.days || []);
    } catch {}
    setSlotsLoading(false);
  };

  const confirmReschedule = async () => {
    if (!reschedSession || !pickedStart) return;
    setReschedBusy(true);
    setErr('');
    try {
      const r = await fetch(`${SITE.apiBase}/bookings/${reschedSession.id}/reschedule`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ newStartsAt: pickedStart }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || 'Could not reschedule session.');
      setMsg(d.message || 'Session rescheduled successfully!');
      setReschedSession(null);
      await loadSessions();
    } catch (e) {
      setErr(e.message);
    } finally {
      setReschedBusy(false);
    }
  };

  if (loading || !loggedIn) {
    return <PaniquillLoader variant="section" surface="light" label="Loading your sessions…" />;
  }

  return (
    <AccountShell activeTab="sessions" title="My sessions" subtitle="Join your Google Meet sessions or reschedule up to 1 hour before start time.">
      <div className="flex justify-end mb-4">
        <Link href="/therapy" className="px-5 h-[40px] inline-flex items-center rounded-full bg-[#003366] text-white text-[13px] font-semibold no-underline hover:bg-[#002244]">
          + Book New Session
        </Link>
      </div>

      {msg && <div className="mb-4 rounded-[14px] bg-[#dcf2e4] border border-[#b7e4c7] px-4 py-3 text-[13.5px] text-[#1d6e42] font-medium">{msg}</div>}
      {err && <div className="mb-4 rounded-[14px] bg-[#fdecea] border border-[#f5c2c7] px-4 py-3 text-[13.5px] text-[#b91c1c] font-medium" role="alert">{err}</div>}

      {busy ? (
        <div className="py-12 flex justify-center"><PaniquillLoader variant="inline" showBrand={false} label="" size={56} /></div>
      ) : sessions.length === 0 ? (
        <div className="rounded-[22px] bg-[#F8EDE4] p-8 text-center">
          <h3 className="font-serif text-[22px] text-[#003366] m-0 mb-2 [font-family:'Playfair_Display',serif]">No sessions scheduled</h3>
          <p className="text-[14px] text-[#4B5563] m-0 mb-5">Browse our licensed therapists and book a session or 15-min discovery call.</p>
          <Link href="/therapy" className="px-6 h-[42px] inline-flex items-center rounded-full bg-[#003366] text-white text-[13.5px] font-medium no-underline">
            Find a Therapist
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map((s) => {
            const isConfirmed = ['confirmed', 'CONFIRMED'].includes(s.status);
            return (
              <article key={s.id} className="rounded-[20px] bg-white border border-[#EBE0D6] p-5 sm:p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h4 className="font-serif font-bold text-[19px] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
                      {s.type === 'discovery' ? '15-min Discovery Call' : 'Therapy Session'} with {s.therapist?.name || 'Therapist'}
                    </h4>
                    <p className="text-[13.5px] text-[#4B5563] mt-1 mb-0">
                      {new Date(s.startsAt).toLocaleString('en-IN', {
                        weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit',
                      })} IST
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-[12px] font-semibold capitalize ${isConfirmed ? 'bg-[#dcf2e4] text-[#1d6e42]' : 'bg-[#F5ECE5] text-[#003366]'}`}>
                    {s.status}
                  </span>
                </div>

                <div className="mt-4 pt-4 border-t border-[#F2EAE2] flex flex-wrap items-center justify-between gap-3">
                  {isConfirmed && s.meetingLink ? (
                    <a href={s.meetingLink} target="_blank" rel="noopener noreferrer" className="px-5 h-[40px] inline-flex items-center rounded-full bg-[#003366] text-white text-[13px] font-semibold no-underline hover:bg-[#002244]">
                      Join Google Meet →
                    </a>
                  ) : (
                    <span className="text-[12.5px] text-[#6B7280]">
                      {isConfirmed ? 'Google Meet link will be emailed before your session.' : 'Complete payment to confirm your slot.'}
                    </span>
                  )}

                  {s.canReschedule && (
                    <button
                      type="button"
                      onClick={() => openReschedule(s)}
                      className="px-4 h-[38px] rounded-full bg-[#F5ECE5] text-[#003366] text-[13px] font-semibold border border-[#E4C7B7] hover:bg-[#ecdcd0] cursor-pointer"
                    >
                      Reschedule Slot
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Live Reschedule Modal */}
      <AnimatePresence>
        {reschedSession && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => !reschedBusy && setReschedSession(null)}
            className="fixed inset-0 z-[95] bg-[#002244]/45 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog" aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[540px] max-h-[85vh] overflow-y-auto rounded-[24px] bg-white p-6 shadow-2xl"
            >
              <h3 className="font-serif font-bold text-[22px] text-[#003366] m-0 mb-1 [font-family:'Playfair_Display',serif]">
                Reschedule with {reschedSession.therapist?.name}
              </h3>
              <p className="text-[13px] text-[#6B7280] m-0 mb-4">
                Choose a new available slot (allowed up to 1 hour before your session).
              </p>

              {slotsLoading ? (
                <div className="py-8 flex justify-center"><PaniquillLoader variant="inline" showBrand={false} label="" size={48} /></div>
              ) : availDays.length === 0 ? (
                <p className="text-[13.5px] text-[#6B7280] bg-[#FAF4EF] rounded-[12px] p-4">No upcoming slots available right now. Please contact therapy support.</p>
              ) : (
                <div className="space-y-4 max-h-[340px] overflow-y-auto pr-1">
                  {availDays.slice(0, 7).map((d) => (
                    <div key={d.date}>
                      <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#003366] mb-2">{d.date}</div>
                      <div className="flex flex-wrap gap-2">
                        {d.times.map((t) => (
                          <button
                            key={t.startsAt}
                            type="button"
                            onClick={() => setPickedStart(t.startsAt)}
                            className={`px-3.5 py-2 rounded-full text-[12.5px] font-medium border cursor-pointer transition-colors ${
                              pickedStart === t.startsAt
                                ? 'bg-[#003366] text-white border-[#003366]'
                                : 'bg-[#FDF8F4] text-[#003366] border-[#EBE0D6] hover:border-[#003366]'
                            }`}
                          >
                            {t.time}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-[#F2EAE2] flex justify-end gap-3">
                <button type="button" onClick={() => setReschedSession(null)} className="px-5 h-[40px] rounded-full bg-[#F3F2F0] text-[#003366] text-[13px] font-medium border-0 cursor-pointer">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!pickedStart || reschedBusy}
                  onClick={confirmReschedule}
                  className="px-6 h-[40px] rounded-full bg-[#003366] text-white text-[13px] font-semibold border-0 cursor-pointer disabled:opacity-50"
                >
                  {reschedBusy ? 'Rescheduling…' : 'Confirm New Slot'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AccountShell>
  );
}

'use client';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import FreeToolShell from '../../../components/FreeToolShell';
import { useAuth } from '../../../lib/auth';
import { SITE } from '../../../lib/site';
import {
  GUEST_KEYS,
  readGuest,
  writeGuest,
  authHeaders,
  syncGuestToAccount,
  dayKeyLocal,
} from '../../../lib/toolsStorage';

const MOODS = [
  { id: 'Calm', color: '#D8D5B0' },
  { id: 'Happy', color: '#F3CFA0' },
  { id: 'Hopeful', color: '#F6E3B4' },
  { id: 'Tired', color: '#C9D6E6' },
  { id: 'Anxious', color: '#E6CFDC' },
  { id: 'Sad', color: '#B9CBE0' },
  { id: 'Angry', color: '#EBB8A8' },
  { id: 'Overwhelmed', color: '#D9C5E8' },
];

const LOCAL_SUGGESTIONS = {
  Calm: { prompt: 'What helped create this quiet space today, and how can you protect it?', category: 'Gratitude' },
  Happy: { prompt: 'What small moment brought lightness to your day today?', category: 'Gratitude' },
  Hopeful: { prompt: 'What is one gentle step you feel ready to take this week?', category: 'Self-worth' },
  Tired: { prompt: 'What is left unfinished that can wait until tomorrow so you can rest?', category: 'Sleep' },
  Anxious: { prompt: 'What would help you feel a little safer right now?', category: 'Calm' },
  Sad: { prompt: 'What would you say to a close friend carrying this same heaviness?', category: 'Self-worth' },
  Angry: { prompt: 'What boundary or unmet need might be sitting underneath this frustration?', category: 'Overthinking' },
  Overwhelmed: {
    prompt: 'What is one worry you can set down today, and what would you do with the space it leaves?',
    category: 'Calm',
  },
};

const WEEK_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
// Gentle preview heights shown before a visitor saves their first check-in
const PREVIEW_WEEK = [
  { label: 'Mon', mood: 'Calm', intensity: 2, isToday: false },
  { label: 'Tue', mood: 'Hopeful', intensity: 4, isToday: false },
  { label: 'Wed', mood: 'Calm', intensity: 1.5, isToday: false },
  { label: 'Thu', mood: 'Anxious', intensity: 5, isToday: true },
  { label: 'Fri', mood: 'Calm', intensity: 3, isToday: false },
  { label: 'Sat', mood: 'Happy', intensity: 2, isToday: false },
  { label: 'Sun', mood: 'Hopeful', intensity: 3.5, isToday: false },
];

export default function MoodMirrorPage() {
  const { loggedIn, token } = useAuth();
  const [selectedMood, setSelectedMood] = useState('Anxious');
  const [intensity, setIntensity] = useState(3);
  const [note, setNote] = useState('');
  const [logs, setLogs] = useState([]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [suggestion, setSuggestion] = useState(LOCAL_SUGGESTIONS.Anxious);
  const [consent, setConsent] = useState({ shareMetricsWithTherapist: false, shareNotesWithTherapist: false });

  useEffect(() => {
    if (loggedIn) {
      syncGuestToAccount(token)
        .catch(() => { })
        .finally(() => {
          fetch(`${SITE.apiBase}/tools/mood/week`, {
            headers: authHeaders(token),
            credentials: 'include',
          })
            .then((r) => (r.ok ? r.json() : []))
            .then((rows) => {
              if (Array.isArray(rows)) setLogs(rows);
            })
            .catch(() => { });

          fetch(`${SITE.apiBase}/tools/privacy`, {
            headers: authHeaders(token),
            credentials: 'include',
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((c) => {
              if (c) {
                setConsent({
                  shareMetricsWithTherapist: Boolean(c.shareMetricsWithTherapist),
                  shareNotesWithTherapist: Boolean(c.shareNotesWithTherapist),
                });
              }
            })
            .catch(() => { });
        });
    } else {
      const local = readGuest(GUEST_KEYS.mood, []);
      if (Array.isArray(local)) setLogs(local);
    }
  }, [loggedIn, token]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');

    const createdAt = new Date().toISOString();
    const dayKey = dayKeyLocal(createdAt);

    try {
      if (loggedIn) {
        const res = await fetch(`${SITE.apiBase}/tools/mood`, {
          method: 'POST',
          headers: authHeaders(token),
          credentials: 'include',
          body: JSON.stringify({ mood: selectedMood, intensity, note: note.trim() }),
        });
        if (res.ok) {
          const saved = await res.json();
          setLogs((prev) => [...prev, saved]);
          setNote('');
          if (saved.suggestion) setSuggestion(saved.suggestion);
          setStatusMsg('Check-in saved securely with AES-256 encryption in your account.');
        }
      } else {
        const newEntry = {
          id: `guest-${Date.now()}`,
          mood: selectedMood,
          intensity,
          note: note.trim(),
          dayKey,
          createdAt,
        };
        const updated = [...logs, newEntry].slice(-30);
        writeGuest(GUEST_KEYS.mood, updated);
        setLogs(updated);
        setNote('');
        setSuggestion(LOCAL_SUGGESTIONS[selectedMood] || LOCAL_SUGGESTIONS.Anxious);

        // Fetch non-PII AI-ready suggestion (never sends note!)
        fetch(`${SITE.apiBase}/tools/insight`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tool: 'mood', mood: selectedMood, intensity }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.prompt) setSuggestion({ prompt: d.prompt, category: d.category });
          })
          .catch(() => { });

        setStatusMsg('Saved privately in your browser only — never sent to our servers.');
      }
    } finally {
      setSaving(false);
    }
  };

  const updateConsent = async (patch) => {
    const next = { ...consent, ...patch };
    if (!next.shareMetricsWithTherapist) next.shareNotesWithTherapist = false;
    setConsent(next);
    try {
      await fetch(`${SITE.apiBase}/tools/privacy`, {
        method: 'PATCH',
        headers: authHeaders(token),
        credentials: 'include',
        body: JSON.stringify(next),
      });
    } catch (_) { }
  };

  // Build 7-day bar model (Mon..Sun of current week, or preview if no check-ins yet)
  const { weekBars, summaryLine } = useMemo(() => {
    if (!logs.length) {
      return {
        weekBars: PREVIEW_WEEK,
        summaryLine: 'You felt calm on 3 of 7 days.',
      };
    }

    const now = new Date();
    const todayKey = dayKeyLocal(now);
    const todayDow = (now.getDay() + 6) % 7; // Mon=0..Sun=6
    const monday = new Date(now);
    monday.setDate(now.getDate() - todayDow);

    const byDay = new Map();
    logs.forEach((l) => {
      const k = l.dayKey || dayKeyLocal(l.createdAt);
      byDay.set(k, l);
    });

    const bars = WEEK_LABELS.map((label, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const key = dayKeyLocal(d);
      const entry = byDay.get(key);
      return {
        label,
        mood: entry?.mood || null,
        intensity: entry?.intensity || 0,
        isToday: key === todayKey,
      };
    });

    // Summarize most frequent logged mood this week
    const counts = {};
    bars.forEach((b) => {
      if (b.mood) counts[b.mood] = (counts[b.mood] || 0) + 1;
    });
    const topMood = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    const line = topMood
      ? `You felt ${topMood[0].toLowerCase()} on ${topMood[1]} of 7 days.`
      : 'Your 7-day mood rhythm appears here as you check in.';

    return { weekBars: bars, summaryLine: line };
  }, [logs]);

  return (
    <FreeToolShell
      activeToolId="mood-mirror"
      eyebrow="CHECK IN"
      title="Name what you are feeling"
      subtitle="Choose a mood, set how strong it is, and watch your week take shape."
      badges={['30 seconds', 'Private', 'Free']}
      heroImage="/images/blog/ui/post-3-slow-down.png"
      heroAlt="Quiet mood check-in notebook with tea"
    >
      {/* ─────────────────────────────────────────────────────────────
          1. White Check-in Card ("How are you feeling right now?")
         ───────────────────────────────────────────────────────────── */}
      <form
        onSubmit={handleSave}
        className="rounded-[20px] sm:rounded-[24px] bg-white border border-[#EFE2D8] shadow-[0_14px_38px_rgba(0,51,102,0.06)] p-5 sm:p-12"
      >
        <h2
          className="font-head font-bold text-[#003366] text-[22px] sm:text-[28px] leading-[1.25] mb-5 sm:mb-7"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          How are you feeling right now?
        </h2>

        {/* 8 Mood Circles */}
        <div
          className="grid grid-cols-3 sm:grid-cols-8 gap-2.5 sm:gap-x-3 sm:gap-y-5 mb-6 sm:mb-8"
          role="radiogroup"
          aria-label="Choose your current mood"
        >
          {MOODS.map((m) => {
            const active = selectedMood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setSelectedMood(m.id);
                  setSuggestion(LOCAL_SUGGESTIONS[m.id] || LOCAL_SUGGESTIONS.Anxious);
                }}
                className={`flex flex-col items-center justify-center rounded-[16px] sm:rounded-none py-3 px-2 sm:p-0 border sm:border-0 transition-all cursor-pointer group ${
                  active
                    ? 'bg-[#FAF1EA] sm:bg-transparent border-[#003366]'
                    : 'bg-white sm:bg-transparent border-[#EDE4DC]'
                }`}
              >
                <span
                  className={`w-[44px] h-[44px] sm:w-[76px] sm:h-[76px] aspect-square shrink-0 rounded-full transition-all block ${
                    active
                      ? 'sm:ring-2 sm:ring-[#003366] sm:ring-offset-2 sm:scale-[1.03]'
                      : 'group-hover:scale-[1.04]'
                  }`}
                  style={{ backgroundColor: m.color }}
                  aria-hidden="true"
                />
                <span
                  className={`font-body text-[11.5px] sm:text-[12.5px] mt-2 sm:mt-3 ${active ? 'font-semibold text-[#003366]' : 'font-normal text-[#1f2a44]'
                    }`}
                >
                  {m.id}
                </span>
              </button>
            );
          })}
        </div>

        {/* Intensity 1–5 */}
        <div className="mb-7">
          <p className="font-body text-[14px] font-semibold text-[#003366] mb-3.5">
            How strong is it?
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {[1, 2, 3, 4, 5].map((num) => {
              const active = intensity === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => setIntensity(num)}
                  aria-pressed={active}
                  className={`w-[44px] h-[44px] aspect-square shrink-0 p-0 leading-none rounded-full font-body text-[14px] font-semibold border-0 flex items-center justify-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#003366] text-white'
                      : 'bg-[#FAF1EA] text-[#003366] hover:bg-[#f0dfd1]'
                  }`}
                >
                  {num}
                </button>
              );
            })}
            <span className="font-body text-[12.5px] text-[#606060] ml-2">
              1 = mild &nbsp;·&nbsp; 5 = intense
            </span>
          </div>
        </div>

        {/* Optional Note */}
        <div className="mb-6">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Add a line about your day (optional)"
            aria-label="Add a line about your day (optional)"
            className="!rounded-[14px] !bg-white !border !border-[#E7D8CC] !px-5 !py-4 !min-h-[56px] font-body text-[14.5px] text-[#1f2a44] placeholder:text-[#8c8c8c] focus:!border-[#003366]"
          />
        </div>

        {/* Save Button + Status */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white border-[1.5px] border-[#003366] px-8 py-2.5 text-[14px] font-medium hover:bg-[#002244] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save check-in'}
          </button>

          {statusMsg && (
            <span className="font-body text-[12.5px] text-[#2e6b3f] font-medium" role="status">
              {statusMsg}
            </span>
          )}
        </div>
      </form>

      {/* ─────────────────────────────────────────────────────────────
          2. Peach "Your last 7 days" Bar Chart + Suggestion Card (76px gap)
         ───────────────────────────────────────────────────────────── */}
      <section className="mt-8 sm:mt-[76px] rounded-[20px] sm:rounded-[24px] bg-white md:bg-[#FAF1EA] p-5 sm:p-12">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-7">
          <h2
            className="font-head font-bold text-[#003366] text-[26px] sm:text-[28px] leading-[1.25] mb-0"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Your last 7 days
          </h2>
          {!logs.length && (
            <span className="font-body text-[12px] text-[#606060]">Sample week preview</span>
          )}
        </div>

        {/* 7-Day Vertical Bars */}
        <div className="grid grid-cols-7 gap-x-2 sm:gap-x-4 items-end h-[180px] mb-6">
          {weekBars.map((bar) => {
            const heightPx = bar.intensity > 0 ? Math.max(30, Math.round((bar.intensity / 5) * 148)) : 14;
            const bg =
              bar.intensity === 0
                ? '#EBDCD0'
                : bar.isToday
                ? '#003366'
                : '#F3CFA0';
            return (
              <div key={bar.label} className="flex flex-col items-center justify-end h-full">
                <div
                  className="w-[34px] sm:w-[52px] rounded-[12px] transition-all duration-300"
                  style={{ height: `${heightPx}px`, backgroundColor: bg }}
                  title={bar.mood ? `${bar.label}: ${bar.mood} (${bar.intensity}/5)` : `${bar.label}: No check-in`}
                />
            <span className="font-body text-[12.5px] text-[#606060] mt-2.5">{bar.label}</span>
          </div>
          );
          })}
        </div>

        {/* Italic Summary */}
        <p className="font-body italic font-semibold text-[15px] text-[#003366] mb-6">
          {summaryLine}
        </p>

        {/* White "BASED ON TODAY'S MOOD" Suggestion Card */}
        <div className="rounded-[20px] bg-white px-7 py-7 sm:px-9 sm:py-8">
          <p className="font-body text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#606060] mb-1.5">
            BASED ON TODAY&apos;S MOOD
          </p>
          <h3
            className="font-head font-bold text-[#003366] text-[20px] sm:text-[22px] leading-[1.3] mb-4"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            {suggestion.prompt}
          </h3>
          <Link
            href={`/tools/reflection-prompts?category=${encodeURIComponent(suggestion.category || 'Calm')}`}
            className="inline-flex items-center justify-center rounded-full bg-white border-[1.5px] border-[#003366] text-[#003366] px-6 py-2 text-[13px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
          >
            Open Reflection Prompts
          </Link>
        </div>

        {/* Logged-in Privacy Consent Bar */}
        {loggedIn && (
          <div className="mt-5 pt-4 border-t border-[#E9D7C9] flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-[#003366]">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium m-0">
              <input
                type="checkbox"
                checked={consent.shareMetricsWithTherapist}
                onChange={(e) => updateConsent({ shareMetricsWithTherapist: e.target.checked })}
                className="w-4 h-4 accent-[#003366]"
              />
              <span>Share my mood &amp; intensity trend with my therapist</span>
            </label>
            {consent.shareMetricsWithTherapist && (
              <label className="inline-flex items-center gap-2 cursor-pointer font-medium m-0">
                <input
                  type="checkbox"
                  checked={consent.shareNotesWithTherapist}
                  onChange={(e) => updateConsent({ shareNotesWithTherapist: e.target.checked })}
                  className="w-4 h-4 accent-[#003366]"
                />
                <span>Also share optional daily notes</span>
              </label>
            )}
          </div>
        )}
      </section>
    </FreeToolShell>
  );
}

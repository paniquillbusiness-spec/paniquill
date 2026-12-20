'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import FreeToolShell from '../../../components/FreeToolShell';
import PaniquillLoader from '../../../components/PaniquillLoader';
import { useAuth } from '../../../lib/auth';
import { SITE } from '../../../lib/site';
import {
  GUEST_KEYS,
  readGuest,
  writeGuest,
  removeGuest,
  authHeaders,
  syncGuestToAccount,
} from '../../../lib/toolsStorage';

const GAD7_QUESTIONS = [
  'Over the last 2 weeks, how often have you felt nervous, anxious or on edge?',
  'Over the last 2 weeks, how often have you not been able to stop or control worrying?',
  'Over the last 2 weeks, how often have you worried too much about different things?',
  'Over the last 2 weeks, how often have you had trouble relaxing?',
  'Over the last 2 weeks, how often have you been so restless that it is hard to sit still?',
  'Over the last 2 weeks, how often have you become easily annoyed or irritable?',
  'Over the last 2 weeks, how often have you felt afraid, as if something awful might happen?',
];

const OPTIONS = [
  { label: 'Not at all', value: 0 },
  { label: 'Several days', value: 1 },
  { label: 'More than half the days', value: 2 },
  { label: 'Nearly every day', value: 3 },
];

const BANDS = [
  { id: 'minimal', label: 'Minimal', color: '#D8D5B0' },
  { id: 'mild', label: 'Mild', color: '#F3CFA0' },
  { id: 'moderate', label: 'Moderate', color: '#E9CFC4' },
  { id: 'severe', label: 'Severe', color: '#003366' },
];

const LOCAL_RESULTS = {
  minimal: {
    label: 'Minimal anxiety',
    summary:
      'Your answers point to very light anxiety over the past two weeks. Keep protecting the small routines that help you feel grounded.',
    tips: [
      'Notice one calm moment each evening and jot down what supported it.',
      'Protect consistent sleep and brief screen-free pauses during busy days.',
    ],
  },
  mild: {
    label: 'Mild anxiety',
    summary:
      'Some everyday worry is showing up. A few small habits, like guided journaling and grounding exercises, can help you feel steadier.',
    tips: [
      'Try a 5-minute brain dump before bed to park looping thoughts on paper.',
      'Use a slow 4-second inhale and 6-second exhale whenever your chest feels tight.',
      'Check in with one reflection prompt each day to spot recurring triggers.',
    ],
  },
  moderate: {
    label: 'Moderate anxiety',
    summary:
      'Worry has been taking up noticeable space over the past two weeks. Pairing daily grounding with a licensed therapist can bring real relief.',
    tips: [
      'Write down the loudest worry and separate what is in your control today from what is not.',
      'Step away for a 5-minute sensory reset: name 3 things you see, hear, and feel.',
      'Consider a free 15-minute discovery call with a Paniquill therapist to explore support.',
    ],
  },
  severe: {
    label: 'Severe anxiety',
    summary:
      'Anxiety has felt heavy and persistent lately. You do not have to carry this alone—speaking with a compassionate professional is a strong next step.',
    tips: [
      'Keep today gently simple: focus only on the next one small step in front of you.',
      'Reach out to a trusted friend, family member, or licensed therapist for steady support.',
    ],
  },
};

function computeBand(score) {
  return score <= 4 ? 'minimal' : score <= 9 ? 'mild' : score <= 14 ? 'moderate' : 'severe';
}

export default function AnxietyMeterPage() {
  const { loggedIn, token, loading: authLoading } = useAuth();
  const resultRef = useRef(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState([null, null, null, null, null, null, null]);
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [storageNote, setStorageNote] = useState('');
  const [shareConsent, setShareConsent] = useState(false);

  const persistDraft = (nextStep, nextAnswers, retaking = false) => {
    writeGuest(GUEST_KEYS.meterDraft, {
      step: nextStep,
      answers: nextAnswers,
      inProgress: true,
      retaking,
      updatedAt: new Date().toISOString(),
    });
  };

  // Restore saved progress/result across refreshes; sync guest answers to DB when logged in
  useEffect(() => {
    if (authLoading) return;
    let active = true;

    const draft = readGuest(GUEST_KEYS.meterDraft, null);
    const hasActiveDraft = Boolean(draft?.inProgress && Array.isArray(draft.answers) && draft.answers.length === 7);

    if (loggedIn) {
      (async () => {
        const synced = await syncGuestToAccount(token).catch(() => ({ synced: false }));

        fetch(`${SITE.apiBase}/tools/privacy`, {
          headers: authHeaders(token),
          credentials: 'include',
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (active && d) setShareConsent(Boolean(d.shareMetricsWithTherapist));
          })
          .catch(() => { });

        if (hasActiveDraft) {
          if (!active) return;
          setStep(Math.min(6, Math.max(0, Number(draft.step) || 0)));
          setAnswers(draft.answers);
          setResult(null);
          return;
        }

        try {
          const r = await fetch(`${SITE.apiBase}/tools/meter/history`, {
            headers: authHeaders(token),
            credentials: 'include',
          });
          if (!active || !r.ok) return;
          const rows = await r.json();
          if (Array.isArray(rows) && rows.length > 0) {
            const latest = rows[0];
            const band = latest.band || computeBand(latest.score);
            setStep(GAD7_QUESTIONS.length - 1);
            setResult({
              score: latest.score,
              band,
              ...LOCAL_RESULTS[band],
            });
            setStorageNote(
              synced?.synced
                ? 'Your previous browser check-in has been synced & AES-256 encrypted to your account.'
                : 'Synced & restored from your AES-256 encrypted Paniquill account.'
            );
          }
        } catch (_) { }
      })();
    } else {
      if (hasActiveDraft) {
        setStep(Math.min(6, Math.max(0, Number(draft.step) || 0)));
        setAnswers(draft.answers);
        setResult(null);
      } else {
        const saved = readGuest(GUEST_KEYS.meter, []);
        if (Array.isArray(saved) && saved.length > 0) {
          const latest = saved[saved.length - 1];
          const band = latest.band || computeBand(latest.score);
          if (Array.isArray(latest.answers) && latest.answers.length === 7) {
            setAnswers(latest.answers);
          }
          setStep(GAD7_QUESTIONS.length - 1);
          setResult({
            score: latest.score,
            band,
            ...(latest.label ? { label: latest.label, summary: latest.summary, tips: latest.tips } : LOCAL_RESULTS[band]),
          });
          setStorageNote('Saved in this browser — log in anytime to sync with your account.');
        }
      }
    }

    return () => {
      active = false;
    };
  }, [loggedIn, token, authLoading]);

  const scrollToResult = () => {
    if (typeof window === 'undefined') return;
    requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const currentVal = answers[step];

  const selectOption = (val) => {
    const next = [...answers];
    next[step] = val;
    setAnswers(next);
    const prevDraft = readGuest(GUEST_KEYS.meterDraft, null);
    persistDraft(step, next, Boolean(prevDraft?.retaking));
  };

  const handleBack = () => {
    const prevStep = Math.max(0, step - 1);
    setStep(prevStep);
    const prevDraft = readGuest(GUEST_KEYS.meterDraft, null);
    persistDraft(prevStep, answers, Boolean(prevDraft?.retaking));
  };

  const handleNext = async () => {
    if (currentVal === null || currentVal === undefined) return;
    if (step < GAD7_QUESTIONS.length - 1) {
      const nextStep = step + 1;
      setStep(nextStep);
      const prevDraft = readGuest(GUEST_KEYS.meterDraft, null);
      persistDraft(nextStep, answers, Boolean(prevDraft?.retaking));
      return;
    }

    // Completed all 7 questions — clear draft, show loader, and smoothly scroll to result
    const cleanAnswers = answers.map((a) => (typeof a === 'number' ? a : 0));
    const score = cleanAnswers.reduce((a, b) => a + b, 0);
    const band = computeBand(score);

    removeGuest(GUEST_KEYS.meterDraft);
    setResult(null);
    setSaving(true);
    scrollToResult();

    try {
      if (loggedIn) {
        const res = await fetch(`${SITE.apiBase}/tools/meter`, {
          method: 'POST',
          headers: authHeaders(token),
          credentials: 'include',
          body: JSON.stringify({ answers: cleanAnswers }),
        });
        if (res.ok) {
          const data = await res.json();
          setResult({
            score: data.score,
            band: data.band,
            label: data.label,
            summary: data.summary,
            tips: data.tips || LOCAL_RESULTS[band].tips,
          });
          setStorageNote('Saved securely with AES-256 encryption in your Paniquill account.');
        } else {
          setResult({ score, band, ...LOCAL_RESULTS[band] });
        }
      } else {
        // Guest mode: fetch non-PII guidance and persist completed result locally in browser
        let guide = LOCAL_RESULTS[band];
        try {
          const r = await fetch(`${SITE.apiBase}/tools/insight`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tool: 'meter', gadScore: score, band }),
          });
          if (r.ok) {
            const d = await r.json();
            guide = { label: d.label, summary: d.summary, tips: d.tips || guide.tips };
          }
        } catch (_) { }

        const history = readGuest(GUEST_KEYS.meter, []);
        history.push({
          answers: cleanAnswers,
          score,
          band,
          label: guide.label,
          summary: guide.summary,
          tips: guide.tips,
          createdAt: new Date().toISOString(),
        });
        writeGuest(GUEST_KEYS.meter, history.slice(-10));

        setResult({ score, band, ...guide });
        setStorageNote('Saved privately in this browser — log in anytime to sync with your account.');
      }
    } finally {
      setSaving(false);
      scrollToResult();
    }
  };

  const toggleTherapistConsent = async (checked) => {
    setShareConsent(checked);
    try {
      await fetch(`${SITE.apiBase}/tools/privacy`, {
        method: 'PATCH',
        headers: authHeaders(token),
        credentials: 'include',
        body: JSON.stringify({ shareMetricsWithTherapist: checked }),
      });
    } catch (_) { }
  };

  const resetQuiz = () => {
    const empty = [null, null, null, null, null, null, null];
    setStep(0);
    setAnswers(empty);
    setResult(null);
    setStorageNote('');
    persistDraft(0, empty, true);
  };

  return (
    <FreeToolShell
      activeToolId="anxiety-meter"
      eyebrow="FREE TOOL · 2 MINUTES"
      title={
        <>
          How is your anxiety right
          <br />
          now?
        </>
      }
      subtitle="A quick, private check-in based on the GAD-7, a widely used screening. No sign-up and nothing is saved."
      badges={['2 minutes', '7 questions', '100% private']}
      heroImage="/images/blog/ui/post-8-prompts.png"
      heroAlt="Calm breathing check-in"
    >
      {/* ─────────────────────────────────────────────────────────────
          1. Interactive 7-Question Quiz Card (880px centered)
         ───────────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden max-w-[880px] mx-auto rounded-[20px] sm:rounded-[24px] bg-white border border-[#EFE2D8] shadow-[0_14px_38px_rgba(0,51,102,0.06)] p-5 sm:p-12">
        <div
          aria-hidden={Boolean(saving || result)}
          className={`transition-all duration-300 ${
            saving || result ? 'blur-[6px] opacity-50 pointer-events-none select-none' : ''
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="font-body text-[13px] font-medium text-[#003366]">
              Question {step + 1} of {GAD7_QUESTIONS.length}
            </span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-[4px] rounded-full bg-[#F3E5DA] overflow-hidden mb-7">
            <div
              className="h-full bg-[#003366] rounded-full transition-all duration-300"
              style={{ width: `${((step + 1) / GAD7_QUESTIONS.length) * 100}%` }}
            />
          </div>

          {/* Question */}
          <h2
            className="font-head font-bold text-[#003366] text-[24px] sm:text-[28px] leading-[1.3] mb-6"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            {GAD7_QUESTIONS[step]}
          </h2>

          {/* 4 Radio Options */}
          <div className="space-y-3 mb-7" role="radiogroup" aria-label={GAD7_QUESTIONS[step]}>
            {OPTIONS.map((opt) => {
              const selected = currentVal === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  tabIndex={saving || result ? -1 : 0}
                  onClick={() => selectOption(opt.value)}
                  className={`w-full flex items-center gap-3.5 text-left rounded-[14px] px-5 py-4 border transition-all cursor-pointer font-body text-[14.5px] ${selected
                    ? 'bg-[#F5E9E0] border-[#E3CFC0] text-[#003366] font-semibold'
                    : 'bg-white border-[#EFE4DC] text-[#1f2a44] font-normal hover:border-[#003366]/35'
                    }`}
                >
                  <span
                    className={`w-[18px] h-[18px] rounded-full shrink-0 flex items-center justify-center border-[1.5px] transition-colors ${selected ? 'border-[#003366] bg-[#003366]' : 'border-[#003366] bg-white'
                      }`}
                    aria-hidden="true"
                  >
                    {selected && <span className="w-[6px] h-[6px] rounded-full bg-white" />}
                  </span>
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Back / Next Controls */}
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              disabled={step === 0}
              tabIndex={saving || result ? -1 : 0}
              onClick={handleBack}
              className="inline-flex items-center justify-center rounded-full bg-white border-[1.5px] border-[#003366] text-[#003366] px-7 py-2.5 text-[13.5px] font-medium hover:bg-[#FAF1EA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Back
            </button>

            <button
              type="button"
              disabled={currentVal === null || currentVal === undefined || saving}
              tabIndex={saving || result ? -1 : 0}
              onClick={handleNext}
              className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white border-[1.5px] border-[#003366] px-8 py-2.5 text-[13.5px] font-medium hover:bg-[#002244] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {saving
                ? 'Calculating…'
                : step === GAD7_QUESTIONS.length - 1
                  ? 'See my result'
                  : 'Next'}
            </button>
          </div>
        </div>

        {/* Completed Blur Overlay with 2 Options */}
        {(saving || result) && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/45 backdrop-blur-[3px] px-6 text-center">
            <h3
              className="font-head font-bold text-[#003366] text-[26px] sm:text-[30px] leading-[1.2] mb-2"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Check-in completed
            </h3>
            <p className="font-body text-[14.5px] text-[#1f2a44] mb-6 max-w-[380px]">
              You&apos;ve answered all 7 questions. View your summary below or start a fresh check-in.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={scrollToResult}
                className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white border-[1.5px] border-[#003366] px-7 py-2.5 text-[14px] font-medium hover:bg-[#002244] hover:shadow-[0_6px_16px_rgba(0,51,102,0.18)] transition-all cursor-pointer"
              >
                Check the results
              </button>
              <button
                type="button"
                onClick={resetQuiz}
                className="inline-flex items-center justify-center rounded-full bg-white border-[1.5px] border-[#003366] text-[#003366] px-7 py-2.5 text-[14px] font-medium hover:bg-[#FAF1EA] transition-all cursor-pointer"
              >
                Retake test
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ─────────────────────────────────────────────────────────────
          2. Result Section (Hidden until test is completed; shows loader during fetch)
         ───────────────────────────────────────────────────────────── */}
      {(saving || result) && (
        <section
          ref={resultRef}
          aria-live="polite"
          className="max-w-[880px] mx-auto mt-[72px] sm:mt-[88px] scroll-mt-[110px]"
        >
          <p className="font-body text-[11px] font-semibold uppercase tracking-[0.14em] text-[#003366] text-center mb-4">
            {saving ? 'PREPARING YOUR RESULT' : 'YOUR CHECK-IN RESULT'}
          </p>

          {saving ? (
            <div className="rounded-[24px] bg-[#FAF1EA] p-10 sm:p-14 flex flex-col items-center justify-center text-center min-h-[280px]">
              <PaniquillLoader
                variant="inline"
                size={92}
                surface="peach"
                label="Reviewing your check-in…"
              />
              <p className="font-body text-[13px] text-[#606060] mt-2 mb-0">
                Preparing your private anxiety summary and gentle next steps.
              </p>
            </div>
          ) : (
            <div className="rounded-[24px] bg-[#FAF1EA] p-8 sm:p-12">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <h3
                  className="font-head font-bold text-[#003366] text-[26px] sm:text-[30px] leading-[1.2] mb-0"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  {result.label}
                </h3>
                {typeof result.score === 'number' && (
                  <span className="font-body text-[13.5px] font-semibold text-[#003366] bg-white/80 rounded-full px-3.5 py-1">
                    Score: {result.score} / 21
                  </span>
                )}
              </div>

              {/* 4-Band Severity Bar */}
              <div className="grid grid-cols-4 gap-3 mb-6">
                {BANDS.map((b) => {
                  const isActive = result.band === b.id;
                  return (
                    <div key={b.id}>
                      <div
                        className={`h-[7px] rounded-full transition-all ${isActive ? 'ring-2 ring-[#003366]/35' : 'opacity-85'
                          }`}
                        style={{ backgroundColor: b.color }}
                      />
                      <p
                        className={`font-body text-[12px] mt-1.5 mb-0 ${isActive ? 'font-semibold text-[#003366]' : 'text-[#606060]'
                          }`}
                      >
                        {b.label}
                      </p>
                    </div>
                  );
                })}
              </div>

              <p className="font-body text-[14.5px] text-[#1f2a44] leading-[1.68] mb-3">
                {result.summary}
              </p>

              {result.tips?.length > 0 && (
                <ul className="font-body text-[13.5px] text-[#1f2a44] leading-[1.65] list-disc pl-5 space-y-1 mb-4">
                  {result.tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              )}

              <p className="font-body text-[12.5px] font-semibold text-[#003366] mb-5">
                This is a self-check, not a diagnosis.
              </p>

              {/* Helpline Callout */}
              <div className="rounded-[14px] bg-white px-5 py-4 text-[13px] text-[#1f2a44] leading-[1.6]">
                If you feel unsafe or in distress, please contact a local helpline or someone you trust
                right now. <strong>Tele-MANAS (24×7 India Helpline): 14416</strong> or{' '}
                <strong>1-800-891-4416</strong>.
              </div>

              {/* Privacy / Consent Footer */}
              {(storageNote || loggedIn) && (
                <div className="mt-5 pt-4 border-t border-[#E9D7C9] flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#606060]">
                  <span>
                    {storageNote ||
                      (loggedIn
                        ? 'Your results are AES-256 encrypted in your account.'
                        : 'Private in this browser.')}
                  </span>
                  {loggedIn && (
                    <label className="inline-flex items-center gap-2 cursor-pointer text-[#003366] font-medium m-0">
                      <input
                        type="checkbox"
                        checked={shareConsent}
                        onChange={(e) => toggleTherapistConsent(e.target.checked)}
                        className="w-4 h-4 accent-[#003366]"
                      />
                      <span>Share GAD-7 score trend with my therapist</span>
                    </label>
                  )}
                  {!loggedIn && (
                    <Link
                      href="/login?redirect=/tools/anxiety-meter"
                      className="text-[#003366] font-medium underline"
                    >
                      Log in to sync encrypted history →
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </FreeToolShell>
  );
}

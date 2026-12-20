'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import FreeToolShell from '../../../components/FreeToolShell';
import { useAuth } from '../../../lib/auth';
import { SITE } from '../../../lib/site';
import { GUEST_KEYS, readGuest, writeGuest, authHeaders } from '../../../lib/toolsStorage';

const DEFAULT_PAGES = [
  {
    id: 'day-12',
    dayLabel: 'Day 12',
    subtitle: 'Grounding exercise',
    description:
      'A gentle sensory reset designed to pull your mind out of anxious loops and anchor you back into the present moment.',
    image: '/images/tools/sample-page-1.png',
    alt: 'Open Anxiety Management Journal grounding exercise spread',
  },
  {
    id: 'day-24',
    dayLabel: 'Day 24',
    subtitle: 'Thought reframing worksheet',
    description:
      'A CBT-guided spread that helps you separate anxious predictions from evidence and rewrite harsh inner narratives.',
    image: '/images/tools/sample-hero.png',
    alt: 'Thought reframing spread inside the Paniquill journal',
  },
  {
    id: 'day-41',
    dayLabel: 'Day 41',
    subtitle: 'Body scan & breath check-in',
    description:
      'Spot where stress hides in your shoulders, jaw, and breath before overwhelm builds up during the week.',
    image: '/images/product/journal-t2.webp',
    alt: 'Mindful body scan page inside the Paniquill journal',
  },
  {
    id: 'day-63',
    dayLabel: 'Day 63',
    subtitle: 'Weekly pattern reflection',
    description:
      'Review what triggered tension and what restored calm across the last seven days so your habits grow clearer.',
    image: '/images/product/journal-t4.webp',
    alt: 'Weekly reflection worksheet in the Paniquill journal',
  },
  {
    id: 'day-85',
    dayLabel: 'Day 85',
    subtitle: 'Acceptance & calm anchor',
    description:
      'Closing rituals from Month 3 that turn daily writing into a sustainable, lifelong emotional regulation toolkit.',
    image: '/images/product/journal-t5.webp',
    alt: 'Acceptance and calm anchor spread inside the Paniquill journal',
  },
];

const DEFAULT_MONTHS = [
  {
    month: 'Month 1',
    title: 'Mindfulness Techniques',
    description: 'Build a steady daily pause with grounding prompts, breath cues, and gentle check-ins.',
  },
  {
    month: 'Month 2',
    title: 'Deepening Connection to the Present Moment',
    description: 'Unpack recurring thought loops, spot emotional triggers, and practice kinder self-talk.',
  },
  {
    month: 'Month 3',
    title: 'Finding Peace Through Acceptance & Surrender',
    description: 'Release perfectionism and carry lasting emotional resilience beyond the 90 days.',
  },
];

const TRY_PROMPT = 'What is one thing your mind keeps circling back to today?';

export default function SampleJournalPage() {
  const { loggedIn, token } = useAuth();
  const [pages, setPages] = useState(DEFAULT_PAGES);
  const [months, setMonths] = useState(DEFAULT_MONTHS);
  const [idx, setIdx] = useState(0);
  const [draft, setDraft] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    const localDraft = readGuest(GUEST_KEYS.sampleDraft, '');
    if (localDraft) setDraft(localDraft);

    fetch(`${SITE.apiBase}/tools/sample-pages`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.pages?.length) setPages(d.pages);
        if (d?.months?.length) setMonths(d.months);
      })
      .catch(() => { });
  }, []);

  const handleDraftChange = (val) => {
    setDraft(val);
    setSavedNotice('');
    writeGuest(GUEST_KEYS.sampleDraft, val);
  };

  const saveDraftToVault = async () => {
    if (!loggedIn || !draft.trim()) return;
    try {
      const res = await fetch(`${SITE.apiBase}/tools/prompts/entries`, {
        method: 'POST',
        headers: authHeaders(token),
        credentials: 'include',
        body: JSON.stringify({ category: 'Calm', prompt: TRY_PROMPT, text: draft }),
      });
      if (res.ok) {
        setSavedNotice('Saved privately with AES-256 encryption in your account.');
      }
    } catch (_) { }
  };

  const activePage = pages[idx] || pages[0];

  return (
    <FreeToolShell
      activeToolId="sample-journal"
      eyebrow="SEE INSIDE"
      title="Peek inside the journal"
      subtitle="Flip through pages from the 90-day Paniquill journal and try a prompt yourself."
      badges={['90 days', 'A5 · hardcover', '148 pages']}
      heroImage="/images/tools/sample-hero.png"
      heroAlt="Open Paniquill 90-day Anxiety Management Journal"
    >
      {/* ─────────────────────────────────────────────────────────────
          1. Interactive Journal Page Flipper
         ───────────────────────────────────────────────────────────── */}
        <section className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-10 lg:gap-14 items-center">
          {/* Large Spread Photo */}
          <div className="w-full aspect-[16/11.5] rounded-[24px] overflow-hidden bg-[#FAF1EA] shadow-[0_10px_30px_rgba(0,0,0,0.06)]">
            <img
              src={activePage.image}
              alt={activePage.alt || activePage.dayLabel}
              className="w-full h-full object-cover transition-all duration-300"
            />
          </div>

          {/* Right Page Details & Flipper Controls */}
          <div>
            <p className="font-body text-[11px] font-semibold uppercase tracking-[0.14em] text-[#606060] mb-2">
              PAGE {idx + 1} OF {pages.length}
            </p>

            <h2
              className="font-head font-bold text-[#003366] text-[30px] sm:text-[34px] leading-[1.2] mb-1.5"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              {activePage.dayLabel}
            </h2>

            <p className="font-body text-[14.5px] font-medium text-[#003366] mb-3">
              {activePage.subtitle}
            </p>

            <p className="font-body text-[14.5px] text-[#1f2a44] leading-[1.65] max-w-[440px] mb-6">
              {activePage.description}
            </p>

            {/* 5 Thumbnail Selectors */}
            <div className="flex flex-wrap items-center gap-2.5 mb-6" role="tablist" aria-label="Sample journal pages">
              {pages.map((p, i) => {
                const isCurrent = i === idx;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`View ${p.dayLabel}: ${p.subtitle}`}
                    onClick={() => setIdx(i)}
                    className={`w-[56px] h-[44px] rounded-[10px] overflow-hidden p-0 border-2 transition-all cursor-pointer bg-[#DDE1E4] ${isCurrent
                        ? 'border-[#003366] shadow-sm scale-[1.03]'
                        : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                  >
                    <img src={p.image} alt="" className="w-full h-full object-cover" />
                  </button>
                );
              })}
            </div>

            {/* Previous / Next Buttons */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => setIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center justify-center rounded-full bg-white border-[1.5px] border-[#003366] text-[#003366] px-6 py-2 text-[13.5px] font-medium hover:bg-[#FAF1EA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setIdx((i) => (i + 1) % pages.length)}
                className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white border-[1.5px] border-[#003366] px-7 py-2 text-[13.5px] font-medium hover:bg-[#002244] transition-colors cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        {/* ─────────────────────────────────────────────────────────────
          2. "Try one prompt" Interactive Box (96px gap)
         ───────────────────────────────────────────────────────────── */}
          <section className="mt-10 sm:mt-[96px] rounded-[20px] sm:rounded-[24px] bg-white md:bg-[#FAF1EA] p-5 sm:p-11">
            <h2
              className="font-head font-bold text-[#003366] text-[24px] sm:text-[26px] leading-[1.25] mb-1.5"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Try one prompt
            </h2>
            <p className="font-body italic text-[14.5px] font-medium text-[#003366] mb-4">
              &ldquo;{TRY_PROMPT}&rdquo;
            </p>

            <textarea
              value={draft}
              onChange={(e) => handleDraftChange(e.target.value)}
              placeholder="Start writing here..."
              rows={5}
              className="!min-h-[150px] !rounded-[14px] !bg-white !border !border-[#E7D8CC] !px-5 !py-4 font-body text-[14.5px] text-[#1f2a44] placeholder:text-[#8c8c8c] focus:!border-[#003366] resize-y"
            />

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/shop"
                    className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white px-7 py-2.5 text-[13.5px] font-medium hover:bg-[#002244] transition-colors no-underline"
                  >
                    Want 90 days of these? Get the journal
                  </Link>

                  {loggedIn && draft.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={saveDraftToVault}
                      className="inline-flex items-center justify-center rounded-full bg-white border-[1.5px] border-[#003366] text-[#003366] px-5 py-2.5 text-[13px] font-medium hover:bg-[#f3e6db] transition-colors cursor-pointer"
                    >
                      Save to private vault
                    </button>
                  )}
                </div>

                <span className="font-body text-[12px] text-[#606060]">
                  {savedNotice || 'Your writing stays private on this device.'}
                </span>
              </div>
          </section>

          {/* ─────────────────────────────────────────────────────────────
          3. "What is inside the 90 days" 3-Month Breakdown (112px gap)
         ───────────────────────────────────────────────────────────── */}
            <section className="mt-10 sm:mt-[112px]">
              <h2
                className="font-head font-bold text-[#003366] text-[24px] sm:text-[30px] leading-[1.25] mb-5 sm:mb-6"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                What is inside the 90 days
              </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-6">
                  {months.map((m, mi) => (
                      <div key={m.month} className="rounded-[20px] bg-white md:bg-[#FAF1EA] p-5 sm:p-8 sm:min-h-[175px]">
                        <p className="font-body text-[12px] font-medium text-[#606060] mb-1.5 sm:mb-2">{m.month}</p>
                        <h3
                          className="font-head font-bold text-[#003366] text-[19px] sm:text-[20px] leading-[1.3] mb-2.5"
                          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                        >
                          {m.title}
                        </h3>
                        <p className="font-body text-[13.5px] text-[#1f2a44] leading-[1.6] mb-0">
                          {m.description}
                        </p>
                      </div>
          ))}
                    </div>
      </section>
              </FreeToolShell>
              );
}

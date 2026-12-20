'use client';
import { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence } from 'framer-motion';
import PaniquillLoader from '../../components/PaniquillLoader';
import SparkleNoteMotion from '../../components/SparkleNoteMotion';
import {
  DailyPromptsMotion,
  AnxietyWorksheetMotion,
  MindfulnessMotion,
  ReflectionPagesMotion,
} from '../../components/JournalIconsMotion';
import { SITE } from '../../lib/site';

const SURFACES = [
  { id: 'light', label: 'White', bg: '#FFFFFF' },
  { id: 'peach', label: 'Warm Peach', bg: '#FAF1EA' },
  { id: 'dark', label: 'Deep Navy', bg: '#003366' },
];

const SPEEDS = [0.5, 1, 1.5, 2];

const SITE_ROUTES = [
  { label: 'Home', href: '/' },
  { label: 'Shop', href: '/shop' },
  { label: 'Product Slug (Journal)', href: '/shop/anxiety-management-journal' },
  { label: 'Therapy', href: '/therapy' },
  { label: 'Therapist Profile', href: '/therapy/dr-sarah-malik' },
  { label: 'Journal Hub', href: '/journal-hub' },
  { label: 'About', href: '/about' },
  { label: 'Blog', href: '/blog' },
  { label: 'Blog Article', href: '/blog/how-to-quiet-overthinking-at-night' },
  { label: 'Contact', href: '/contact' },
  { label: 'Anxiety Meter', href: '/tools/anxiety-meter' },
  { label: 'Sample Journal', href: '/tools/sample-journal' },
  { label: 'Reflection Prompts', href: '/tools/reflection-prompts' },
  { label: 'Mood Mirror', href: '/tools/mood-mirror' },
  { label: '404 Page Test', href: '/this-page-does-not-exist' },
];

const API_CHECKS = [
  { name: 'API Health', url: `${SITE.apiBase}/health` },
  { name: 'Blog Posts', url: `${SITE.apiBase}/blog` },
  { name: 'Therapists', url: `${SITE.apiBase}/therapists` },
  { name: 'Therapist Slots', url: `${SITE.apiBase}/therapists/dr-sarah-malik/slots` },
  { name: 'Tool Prompts', url: `${SITE.apiBase}/tools/prompts` },
  { name: 'Sample Journal Pages', url: `${SITE.apiBase}/tools/sample-pages` },
];

export default function TestingPage() {
  // Brand loader controls
  const [surface, setSurface] = useState('peach');
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [label, setLabel] = useState('Taking a calm breath…');
  const [replayKey, setReplayKey] = useState(0);
  const [showFullscreen, setShowFullscreen] = useState(false);

  // Sparkle motion icon controls
  const [iconSize, setIconSize] = useState(88);
  const [iconSpeed, setIconSpeed] = useState(1);
  const [iconTrigger, setIconTrigger] = useState('auto');
  const [iconFocus, setIconFocus] = useState('all');

  // Inside The Journal 4-icon motion suite controls
  const [suiteSize, setSuiteSize] = useState(64);
  const [suiteSpeed, setSuiteSpeed] = useState(1);
  const [suiteTrigger, setSuiteTrigger] = useState('auto');
  const [suitePlaying, setSuitePlaying] = useState(true);
  const [suitePalette, setSuitePalette] = useState('ink'); // 'ink' | 'navy' | 'duo'

  // Live API health test state
  const [checking, setChecking] = useState(false);
  const [apiResults, setApiResults] = useState([]);

  const triggerFullscreen = () => {
    setShowFullscreen(true);
    setTimeout(() => setShowFullscreen(false), 2800);
  };

  const runHealthChecks = async () => {
    setChecking(true);
    const out = await Promise.all(
      API_CHECKS.map(async (item) => {
        const t0 = performance.now();
        try {
          const r = await fetch(item.url);
          const ms = Math.round(performance.now() - t0);
          return { name: item.name, ok: r.ok, status: r.status, ms };
        } catch (err) {
          return { name: item.name, ok: false, status: 'ERR', ms: Math.round(performance.now() - t0) };
        }
      })
    );
    setApiResults(out);
    setChecking(false);
  };

  const activeBg = SURFACES.find((s) => s.id === surface)?.bg || '#FAF1EA';

  return (
    <div className="w-full bg-white text-[#003366] font-body antialiased pt-[108px] pb-[96px]">
      <AnimatePresence>
        {showFullscreen && (
          <PaniquillLoader
            variant="fullscreen"
            surface={surface}
            speed={speed}
            label={label}
          />
        )}
      </AnimatePresence>

      <div className="max-w-[1440px] mx-auto px-6 sm:px-10 md:px-14 lg:px-20 space-y-16">
        {/* Header */}
        <header>
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#606060] mb-2">
            INTERNAL QA &amp; MOTION LAB
          </p>
          <h1
            className="font-head font-bold text-[#003366] text-[34px] sm:text-[44px] leading-[1.15] mb-3"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Paniquill Testing &amp; Motion Studio
          </h1>
          <p className="text-[15px] text-[#1f2a44] max-w-[680px] mb-0">
            Test the site-wide After-Effects-style Paniquill logo loader, reusable vector motion
            icons, live API endpoints, and every page route in one place.
          </p>
        </header>

        {/* ─────────────────────────────────────────────────────────────
            1. Site-Wide Paniquill Logo Loader Studio
           ───────────────────────────────────────────────────────────── */}
        <section>
          <h2
            className="font-head font-bold text-[#003366] text-[26px] sm:text-[30px] mb-5"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            1. Paniquill Brand Loader (GSAP + Framer Motion)
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-7 items-start">
            {/* Live Stage */}
            <div className="space-y-5">
              <div
                className="rounded-[24px] border border-[#EFE2D8] shadow-[0_14px_38px_rgba(0,51,102,0.06)] flex items-center justify-center min-h-[360px] p-10 transition-colors duration-300"
                style={{ backgroundColor: activeBg }}
              >
                <PaniquillLoader
                  variant="section"
                  size={132}
                  surface={surface}
                  playing={playing}
                  speed={speed}
                  replayKey={replayKey}
                  label={label}
                  className="!min-h-0 !py-0"
                />
              </div>

              {/* Compact / Inline Variant Strip */}
              <div className="rounded-[20px] bg-[#FAF1EA] p-6 flex flex-wrap items-center justify-between gap-6">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#606060] mb-1">
                    Compact / Inline Variant
                  </p>
                  <p className="text-[13.5px] text-[#1f2a44] mb-0">
                    Used inside cards, forms, and the Anxiety Meter calculating step.
                  </p>
                </div>
                <div className="flex items-center gap-6">
                  <PaniquillLoader variant="inline" size={56} speed={speed} playing={playing} label="" />
                  <PaniquillLoader variant="inline" size={76} speed={speed} playing={playing} label="Syncing…" />
                </div>
              </div>
            </div>

            {/* Loader Controls */}
            <div className="rounded-[24px] bg-[#FAF1EA] p-7 sm:p-9 space-y-6">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="rounded-full bg-[#003366] !text-white text-white border-[1.5px] border-[#003366] px-6 py-2 text-[13.5px] font-medium hover:bg-[#002244] cursor-pointer"
                >
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(true);
                    setReplayKey((k) => k + 1);
                  }}
                  className="rounded-full bg-white border-[1.5px] border-[#003366] text-[#003366] px-5 py-2 text-[13.5px] font-medium hover:bg-[#f2e4d8] cursor-pointer"
                >
                  Replay
                </button>
                <button
                  type="button"
                  onClick={triggerFullscreen}
                  className="rounded-full bg-[#F3CFA0] border-0 text-[#003366] px-5 py-2 text-[13.5px] font-semibold hover:bg-[#e7bd86] cursor-pointer"
                >
                  Test Fullscreen Overlay (2.8s)
                </button>
              </div>

              <div>
                <p className="text-[13px] font-semibold text-[#003366] mb-2.5">Background Surface</p>
                <div className="flex flex-wrap gap-2">
                  {SURFACES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSurface(s.id)}
                      className={`rounded-full px-4 py-1.5 text-[12.5px] font-medium border cursor-pointer ${surface === s.id
                        ? 'bg-[#003366] !text-white text-white border-[#003366]'
                        : 'bg-white text-[#003366] border-[#003366]/35'
                        }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[13px] font-semibold text-[#003366] mb-2.5">Playback Speed</p>
                <div className="flex flex-wrap gap-2">
                  {SPEEDS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeed(sp)}
                      className={`rounded-full px-4 py-1.5 text-[12.5px] font-medium border cursor-pointer ${speed === sp
                        ? 'bg-[#003366] !text-white text-white border-[#003366]'
                        : 'bg-white text-[#003366] border-[#003366]/35'
                        }`}
                    >
                      {sp}×
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="loader-label" className="text-[13px] font-semibold text-[#003366] mb-2 block">
                  Custom Caption
                </label>
                <input
                  id="loader-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="!rounded-[12px] !bg-white !border !border-[#E7D8CC] !px-4 !py-2.5 !min-h-[44px] text-[13.5px]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ─────────────────────────────────────────────────────────────
            2. Inside The Journal — After Effects Animated Icon Suite
           ───────────────────────────────────────────────────────────── */}
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
            <div>
              <h2
                className="font-head font-bold text-[#003366] text-[26px] sm:text-[30px] mb-1"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                2. Inside The Journal — Animated Icon Suite
              </h2>
              <p className="text-[14px] text-[#606060] m-0">
                Reusable GSAP + Framer Motion SVG components (<code className="font-mono text-[13px] text-[#003366]">JournalIconsMotion.jsx</code>) with independent element choreography.
              </p>
            </div>
            <Link
              href="/shop/anxiety-management-journal"
              className="rounded-full bg-white hover:bg-[#003366] text-[#003366] hover:!text-white hover:text-white border border-[#003366]/30 px-4 py-1.5 text-[13px] font-medium transition-colors no-underline"
            >
              Preview on Product Page →
            </Link>
          </div>

          <div className="rounded-[24px] bg-[#FAF1EA] p-7 sm:p-9 space-y-7">
            {/* 4-Icon Showcase Grid */}
            {(() => {
              const paletteMap = {
                ink: { color: '#000000', accent: '#000000' },
                navy: { color: '#003366', accent: '#003366' },
                duo: { color: '#003366', accent: '#D48A3B' },
              };
              const pal = paletteMap[suitePalette] || paletteMap.ink;
              const suiteItems = [
                {
                  key: 'daily',
                  title: 'Daily Prompts',
                  sub: 'SparkleNoteMotion',
                  Comp: DailyPromptsMotion,
                  delay: 0,
                  repeatDelay: 0.55,
                  speedFactor: 1,
                },
                {
                  key: 'worksheets',
                  title: 'Anxiety Worksheets',
                  sub: 'AnxietyWorksheetMotion',
                  Comp: AnxietyWorksheetMotion,
                  delay: 0.8,
                  repeatDelay: 0.95,
                  speedFactor: 0.92,
                },
                {
                  key: 'mindfulness',
                  title: 'Mindfulness Exercises',
                  sub: 'MindfulnessMotion',
                  Comp: MindfulnessMotion,
                  delay: 1.5,
                  repeatDelay: 0.7,
                  speedFactor: 0.88,
                },
                {
                  key: 'reflection',
                  title: 'Reflection Pages',
                  sub: 'ReflectionPagesMotion',
                  Comp: ReflectionPagesMotion,
                  delay: 2.15,
                  repeatDelay: 1.1,
                  speedFactor: 0.96,
                },
              ];
              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {suiteItems.map(({ key, title, sub, Comp, delay: itemDelay, repeatDelay: itemRepeat, speedFactor }) => (
                    <div
                      key={key}
                      className="rounded-[20px] bg-white border border-[#EFE2D8] p-6 flex flex-col items-center justify-center text-center min-h-[210px]"
                    >
                      <div className="h-[104px] flex items-center justify-center mb-3">
                        <Comp
                          size={suiteSize}
                          speed={suiteSpeed * speedFactor}
                          delay={itemDelay}
                          repeatDelay={itemRepeat}
                          randomRepeat
                          trigger={suiteTrigger}
                          playing={suitePlaying}
                          color={pal.color}
                          accentColor={pal.accent}
                        />
                      </div>
                      <p className="text-[15.5px] font-semibold text-[#003366] m-0">{title}</p>
                      <p className="text-[11.5px] text-[#606060] mt-1 m-0 font-mono">{sub}</p>
                    </div>
                  ))}
                </div>
              );
            })()}

            {/* Unified Suite Controls */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1">
              <button
                type="button"
                onClick={() => setSuitePlaying((p) => !p)}
                className="rounded-full bg-[#003366] !text-white text-white border-[1.5px] border-[#003366] px-5 py-1.5 text-[12.5px] font-medium hover:bg-[#002244] cursor-pointer"
              >
                {suitePlaying ? 'Pause All' : 'Play All'}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] font-semibold text-[#003366]">Size:</span>
                {[48, 56, 64, 88].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSuiteSize(sz)}
                    className={`rounded-full px-3 py-1 text-[12px] border cursor-pointer ${suiteSize === sz
                      ? 'bg-[#003366] !text-white text-white border-[#003366]'
                      : 'bg-white text-[#003366] border-[#003366]/35'
                      }`}
                  >
                    {sz}px
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] font-semibold text-[#003366]">Speed:</span>
                {SPEEDS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSuiteSpeed(sp)}
                    className={`rounded-full px-3 py-1 text-[12px] border cursor-pointer ${suiteSpeed === sp
                      ? 'bg-[#003366] !text-white text-white border-[#003366]'
                      : 'bg-white text-[#003366] border-[#003366]/35'
                      }`}
                  >
                    {sp}×
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] font-semibold text-[#003366]">Trigger:</span>
                {['auto', 'hover'].map((tr) => (
                  <button
                    key={tr}
                    type="button"
                    onClick={() => setSuiteTrigger(tr)}
                    className={`rounded-full px-3 py-1 text-[12px] border cursor-pointer capitalize ${suiteTrigger === tr
                      ? 'bg-[#003366] !text-white text-white border-[#003366]'
                      : 'bg-white text-[#003366] border-[#003366]/35'
                      }`}
                  >
                    {tr}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12.5px] font-semibold text-[#003366]">Color:</span>
                {[
                  { id: 'ink', label: 'Figma Black' },
                  { id: 'navy', label: 'Brand Navy' },
                  { id: 'duo', label: 'Navy + Gold' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSuitePalette(c.id)}
                    className={`rounded-full px-3 py-1 text-[12px] border cursor-pointer ${suitePalette === c.id
                      ? 'bg-[#F3CFA0] border-[#F3CFA0] text-[#003366] font-semibold'
                      : 'bg-white text-[#003366] border-[#003366]/35'
                      }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ─────────────────────────────────────────────────────────────
            3. Reusable Motion Icon Test Bench (SparkleNoteMotion)
           ───────────────────────────────────────────────────────────── */}
        <section>
          <h2
            className="font-head font-bold text-[#003366] text-[26px] sm:text-[30px] mb-5"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            3. Layer Inspector (SparkleNoteMotion)
          </h2>

          <div className="rounded-[24px] bg-[#FAF1EA] p-7 sm:p-9 grid grid-cols-1 md:grid-cols-[280px_1fr] gap-8 items-center">
            <div className="rounded-[20px] bg-white h-[210px] flex items-center justify-center border border-[#EFE2D8]">
              <SparkleNoteMotion
                size={iconSize}
                speed={iconSpeed}
                trigger={iconTrigger}
                focusPart={iconFocus}
                color="#003366"
                starColor="#D48A3B"
              />
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-[#003366] mr-2">Size:</span>
                {[36, 56, 88, 120].map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setIconSize(sz)}
                    className={`rounded-full px-3.5 py-1 text-[12.5px] border cursor-pointer ${iconSize === sz
                      ? 'bg-[#003366] !text-white text-white border-[#003366]'
                      : 'bg-white text-[#003366] border-[#003366]/35'
                      }`}
                  >
                    {sz}px
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-[#003366] mr-2">Trigger:</span>
                {['auto', 'hover'].map((tr) => (
                  <button
                    key={tr}
                    type="button"
                    onClick={() => setIconTrigger(tr)}
                    className={`rounded-full px-3.5 py-1 text-[12.5px] border cursor-pointer capitalize ${iconTrigger === tr
                      ? 'bg-[#003366] !text-white text-white border-[#003366]'
                      : 'bg-white text-[#003366] border-[#003366]/35'
                      }`}
                  >
                    {tr}
                  </button>
                ))}

                <span className="text-[13px] font-semibold text-[#003366] ml-4 mr-2">Speed:</span>
                {SPEEDS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setIconSpeed(sp)}
                    className={`rounded-full px-3 py-1 text-[12.5px] border cursor-pointer ${iconSpeed === sp
                      ? 'bg-[#003366] !text-white text-white border-[#003366]'
                      : 'bg-white text-[#003366] border-[#003366]/35'
                      }`}
                  >
                    {sp}×
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-semibold text-[#003366] mr-2">Layer:</span>
                {['all', 'star', 'document', 'sparkles'].map((part) => (
                  <button
                    key={part}
                    type="button"
                    onClick={() => setIconFocus(part)}
                    className={`rounded-full px-3.5 py-1 text-[12.5px] border cursor-pointer capitalize ${iconFocus === part
                      ? 'bg-[#F3CFA0] border-[#F3CFA0] text-[#003366] font-semibold'
                      : 'bg-white text-[#003366] border-[#003366]/35'
                      }`}
                  >
                    {part}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ─────────────────────────────────────────────────────────────
            3. Live API Health & All-Routes Quick Navigation
           ───────────────────────────────────────────────────────────── */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-7">
          {/* API Health Runner */}
          <div className="rounded-[24px] bg-[#FAF1EA] p-7 sm:p-8">
            <div className="flex items-center justify-between gap-3 mb-5">
              <h2
                className="font-head font-bold text-[#003366] text-[22px] mb-0"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                3. Live Backend API Checks
              </h2>
              <button
                type="button"
                disabled={checking}
                onClick={runHealthChecks}
                className="rounded-full bg-[#003366] !text-white text-white border-0 px-5 py-2 text-[13px] font-medium hover:bg-[#002244] disabled:opacity-50 cursor-pointer"
              >
                {checking ? 'Checking…' : 'Run All Checks'}
              </button>
            </div>

            {apiResults.length === 0 ? (
              <p className="text-[13.5px] text-[#606060] mb-0">
                Click &ldquo;Run All Checks&rdquo; to verify live status and latency across all
                public Express API endpoints.
              </p>
            ) : (
              <div className="space-y-2.5">
                {apiResults.map((r) => (
                  <div
                    key={r.name}
                    className="rounded-[12px] bg-white px-4 py-3 flex items-center justify-between text-[13.5px]"
                  >
                    <span className="font-medium text-[#003366]">{r.name}</span>
                    <div className="flex items-center gap-2.5">
                      <span className="text-[12px] text-[#606060] tabular-nums">{r.ms}ms</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${r.ok ? 'bg-[#d1fae5] text-[#065f46]' : 'bg-[#fee2e2] text-[#991b1b]'
                          }`}
                      >
                        {r.ok ? `PASS (${r.status})` : `FAIL (${r.status})`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* All Website Routes Quick Launcher */}
          <div className="rounded-[24px] bg-[#FAF1EA] p-7 sm:p-8">
            <h2
              className="font-head font-bold text-[#003366] text-[22px] mb-4"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              4. Website Route Launcher
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {SITE_ROUTES.map((rt) => (
                <Link
                  key={rt.href}
                  href={rt.href}
                  className="rounded-full bg-white hover:bg-[#003366] text-[#003366] hover:!text-white hover:text-white border border-[#003366]/20 px-4 py-2 text-[13px] font-medium transition-colors no-underline"
                >
                  {rt.label} →
                </Link>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

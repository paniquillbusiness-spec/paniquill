'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';

/**
 * Paniquill Liquid Water-Fill Logo Loader (GSAP Timeline + Framer Motion).
 * Uses the official Paniquill header emblem (/images/logo.webp) revealed smoothly
 * through two counter-flowing SVG sine waves that visibly ripple and slosh as
 * the water fills from bottom to top.
 */
export default function PaniquillLoader({
  variant = 'section', // 'fullscreen' | 'section' | 'inline'
  size,
  label = 'Taking a calm breath…',
  message,
  showBrand = true,
  surface = 'light', // 'light' | 'peach' | 'dark'
  playing = true,
  speed = 1,
  replayKey = 0,
  delayMs = 250,
  className = '',
}) {
  const [ready, setReady] = useState(delayMs <= 0);
  const displayLabel = message !== undefined ? message : label;
  const uid = useId().replace(/:/g, '');
  const maskId = `pq-water-mask-${uid}`;

  useEffect(() => {
    if (delayMs <= 0) {
      setReady(true);
      return;
    }
    setReady(false);
    const t = setTimeout(() => setReady(true), delayMs);
    return () => clearTimeout(t);
  }, [delayMs]);

  const stageRef = useRef(null);
  const timelinesRef = useRef([]);
  const waveFrontRef = useRef(null);
  const waveBackRef = useRef(null);
  const waveRiseRef = useRef(null);
  const waveSloshRef = useRef(null);
  const logoWrapRef = useRef(null);

  const resolvedSize = size || (variant === 'inline' ? 76 : variant === 'fullscreen' ? 144 : 124);
  const isDark = surface === 'dark';

  useEffect(() => {
    if (!stageRef.current) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const ctx = gsap.context(() => {
      const waveFront = waveFrontRef.current;
      const waveBack = waveBackRef.current;
      const waveRise = waveRiseRef.current;
      const waveSlosh = waveSloshRef.current;
      const logoWrap = logoWrapRef.current;

      if (!waveFront || !waveBack || !waveRise || !waveSlosh) return;

      if (prefersReduced) {
        gsap.set(waveRise, { y: -26 });
        return;
      }

      // 1. Primary wave crest flowing smoothly forward (100-unit seamless period)
      const frontTl = gsap.timeline({ repeat: -1, paused: !playing });
      frontTl.fromTo(waveFront, { x: 0 }, { x: -100, duration: 1.15, ease: 'none' });

      // 2. Secondary translucent wave crest flowing forward at slower parallax speed
      const backTl = gsap.timeline({ repeat: -1, paused: !playing });
      backTl.fromTo(waveBack, { x: 0 }, { x: -100, duration: 1.85, ease: 'none' });

      // 3. Dedicated slosh layer (separate <g> from waveRise so SVG transforms never conflict)
      const sloshTl = gsap.timeline({ repeat: -1, paused: !playing });
      sloshTl
        .set(waveSlosh, { svgOrigin: '50 20' })
        .to(waveSlosh, { rotation: 3.5, duration: 0.95, ease: 'sine.inOut' })
        .to(waveSlosh, { rotation: -3.5, duration: 0.95, ease: 'sine.inOut' });

      // 4. Calm symmetrical breathing cycle: 2.2s smooth reveal -> 0.55s hold -> 2.2s smooth unreveal -> 0.25s pause
      const fillTl = gsap.timeline({ repeat: -1, paused: !playing });
      fillTl
        .set(waveRise, { y: 102 })
        .to(waveRise, { y: -26, duration: 2.2, ease: 'sine.inOut' }, 0)
        .to(logoWrap, { scale: 1.03, duration: 0.5, ease: 'sine.out' }, 2.1)
        .to(logoWrap, { scale: 1, duration: 0.55, ease: 'sine.inOut' }, 2.6)
        .to(waveRise, { y: 102, duration: 2.2, ease: 'sine.inOut' }, 2.75)
        .to({}, { duration: 0.25 }, 4.95);

      const allTls = [frontTl, backTl, sloshTl, fillTl];
      allTls.forEach((tl) => tl.timeScale(speed));
      timelinesRef.current = allTls;
    }, stageRef);

    return () => {
      timelinesRef.current = [];
      ctx.revert();
    };
  }, [replayKey, ready]);

  useEffect(() => {
    timelinesRef.current.forEach((tl) => {
      tl.timeScale(speed);
      if (playing) tl.play();
      else tl.pause();
    });
  }, [playing, speed]);

  if (!ready) {
    if (variant === 'section') {
      return <div className={`w-full min-h-[60vh] ${className}`} aria-hidden="true" />;
    }
    return null;
  }

  const core = (
    <motion.div
      ref={stageRef}
      initial={false}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={`flex flex-col items-center justify-center text-center select-none ${
        variant === 'inline' ? className : ''
      }`}
      role="status"
      aria-live="polite"
      aria-label={displayLabel || 'Loading'}
    >
      {/* Official Paniquill Logo Water-Fill Stage */}
      <div
        ref={logoWrapRef}
        className="relative flex items-center justify-center"
        style={{ width: resolvedSize, height: resolvedSize }}
      >
        <svg
          viewBox="0 0 100 100"
          width={resolvedSize}
          height={resolvedSize}
          className="block"
        >
          <defs>
            {/* Dual Counter-Flowing Liquid Wave Mask */}
            <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
              <rect x="0" y="0" width="100" height="100" fill="#000000" />
              <g ref={waveRiseRef}>
                <g ref={waveSloshRef}>
                  {/* Back wave flowing forward at slower parallax speed */}
                  <g ref={waveBackRef}>
                    <path
                      d="M -25 18 Q 0 4 25 18 T 75 18 T 125 18 T 175 18 T 225 18 T 275 18 V 170 H -25 Z"
                      fill="#ffffff"
                      fillOpacity="0.52"
                    />
                  </g>
                  {/* Front wave flowing left (crisp full-opacity rolling crest) */}
                  <g ref={waveFrontRef}>
                    <path
                      d="M 0 22 Q 25 6 50 22 T 100 22 T 150 22 T 200 22 T 250 22 T 300 22 V 170 H 0 Z"
                      fill="#ffffff"
                    />
                  </g>
                </g>
              </g>
            </mask>
          </defs>

          {/* 1. Soft Brand-Tinted Unfilled Base Silhouette */}
          <image
            href="/images/logo.webp"
            x="4"
            y="4"
            width="92"
            height="92"
            preserveAspectRatio="xMidYMid meet"
            style={{
              opacity: isDark ? 0.2 : 0.14,
              filter: isDark
                ? 'saturate(0.35) brightness(2.1)'
                : 'saturate(0.3) contrast(0.95)',
            }}
          />

          {/* 2. Rich Full-Color Official Logo Revealed by Rolling Waves */}
          <image
            href="/images/logo.webp"
            x="4"
            y="4"
            width="92"
            height="92"
            preserveAspectRatio="xMidYMid meet"
            mask={`url(#${maskId})`}
            style={{
              filter: isDark
                ? 'saturate(1.18) brightness(1.06)'
                : 'saturate(1.12) contrast(1.04)',
            }}
          />
        </svg>
      </div>

      {/* Clean Brand Wordmark & Caption (no progress line) */}
      {variant !== 'inline' && (
        <div className="mt-4 flex flex-col items-center">
          {showBrand && (
            <motion.p
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={`font-head font-bold tracking-[0.24em] text-[15px] uppercase mb-1.5 ${
                isDark ? 'text-[#F8EDE4]' : 'text-[#003366]'
              }`}
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              PANIQUILL
            </motion.p>
          )}

          {displayLabel && (
            <p
              className={`font-body text-[13.5px] mb-0 ${
                isDark ? 'text-[#D3E3F0]' : 'text-[#4E5D73]'
              }`}
            >
              {displayLabel}
            </p>
          )}
        </div>
      )}

      {variant === 'inline' && displayLabel && (
        <p
          className={`font-body text-[13px] font-medium mt-2.5 mb-0 ${
            isDark ? 'text-[#F8EDE4]' : 'text-[#003366]'
          }`}
        >
          {displayLabel}
        </p>
      )}
    </motion.div>
  );

  if (variant === 'fullscreen') {
    const bgClass =
      surface === 'dark'
        ? 'bg-[#003366]/95'
        : surface === 'peach'
        ? 'bg-[#FAF1EA]/95'
        : 'bg-white/95';

    return (
      <div
        className={`fixed inset-0 z-[100] flex items-center justify-center backdrop-blur-md ${bgClass} ${className}`}
      >
        {core}
      </div>
    );
  }

  if (variant === 'section') {
    const bgClass =
      surface === 'dark'
        ? 'bg-[#003366]'
        : surface === 'peach'
        ? 'bg-[#FAF1EA]'
        : 'bg-white';

    return (
      <section
        className={`w-full min-h-[100dvh] flex items-center justify-center px-6 ${bgClass} ${className}`}
      >
        {core}
      </section>
    );
  }

  return core;
}

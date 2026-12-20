'use client';
import { useEffect, useId, useRef, useState } from 'react';
import gsap from 'gsap';

/**
 * Paniquill Liquid Water-Fill Logo Loader (GSAP Timeline).
 * Uses the official Paniquill emblem revealed smoothly through two
 * counter-flowing SVG sine waves as water fills from bottom to top.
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
  delayMs = 200,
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

  const resolvedSize = size || (variant === 'inline' ? 76 : variant === 'fullscreen' ? 140 : 124);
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

      const frontTl = gsap.timeline({ repeat: -1, paused: !playing });
      frontTl.fromTo(waveFront, { x: 0 }, { x: -100, duration: 1.15, ease: 'none' });

      const backTl = gsap.timeline({ repeat: -1, paused: !playing });
      backTl.fromTo(waveBack, { x: 0 }, { x: -100, duration: 1.85, ease: 'none' });

      const sloshTl = gsap.timeline({ repeat: -1, paused: !playing });
      sloshTl
        .set(waveSlosh, { svgOrigin: '50 20' })
        .to(waveSlosh, { rotation: 3.5, duration: 0.95, ease: 'sine.inOut' })
        .to(waveSlosh, { rotation: -3.5, duration: 0.95, ease: 'sine.inOut' });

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
      return <div style={{ width: '100%', minHeight: '60vh' }} aria-hidden="true" />;
    }
    return null;
  }

  const core = (
    <div
      ref={stageRef}
      role="status"
      aria-live="polite"
      aria-label={displayLabel || 'Loading'}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        userSelect: 'none',
      }}
    >
      <div
        ref={logoWrapRef}
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: resolvedSize,
          height: resolvedSize,
        }}
      >
        <svg viewBox="0 0 100 100" width={resolvedSize} height={resolvedSize} style={{ display: 'block' }}>
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
              <rect x="0" y="0" width="100" height="100" fill="#000000" />
              <g ref={waveRiseRef}>
                <g ref={waveSloshRef}>
                  <g ref={waveBackRef}>
                    <path
                      d="M -25 18 Q 0 4 25 18 T 75 18 T 125 18 T 175 18 T 225 18 T 275 18 V 170 H -25 Z"
                      fill="#ffffff"
                      fillOpacity="0.52"
                    />
                  </g>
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

          <image
            href="/img/logo.webp"
            x="4"
            y="4"
            width="92"
            height="92"
            preserveAspectRatio="xMidYMid meet"
            style={{
              opacity: isDark ? 0.2 : 0.14,
              filter: isDark ? 'saturate(0.35) brightness(2.1)' : 'saturate(0.3) contrast(0.95)',
            }}
          />

          <image
            href="/img/logo.webp"
            x="4"
            y="4"
            width="92"
            height="92"
            preserveAspectRatio="xMidYMid meet"
            mask={`url(#${maskId})`}
            style={{
              filter: isDark ? 'saturate(1.18) brightness(1.06)' : 'saturate(1.12) contrast(1.04)',
            }}
          />
        </svg>
      </div>

      {variant !== 'inline' && (
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {showBrand && (
            <p
              style={{
                fontFamily: 'var(--serif, Georgia, serif)',
                fontWeight: 600,
                letterSpacing: '0.24em',
                fontSize: 15,
                textTransform: 'uppercase',
                margin: '0 0 6px 0',
                color: isDark ? '#F8EDE4' : '#003366',
              }}
            >
              PANIQUILL
            </p>
          )}
          {displayLabel && (
            <p
              style={{
                fontFamily: 'var(--sans, sans-serif)',
                fontSize: 13.5,
                margin: 0,
                color: isDark ? '#D3E3F0' : '#4E5D73',
              }}
            >
              {displayLabel}
            </p>
          )}
        </div>
      )}

      {variant === 'inline' && displayLabel && (
        <p
          style={{
            fontFamily: 'var(--sans, sans-serif)',
            fontSize: 13,
            fontWeight: 500,
            margin: '10px 0 0 0',
            color: isDark ? '#F8EDE4' : '#003366',
          }}
        >
          {displayLabel}
        </p>
      )}
    </div>
  );

  if (variant === 'fullscreen') {
    const bg =
      surface === 'dark'
        ? 'rgba(0, 51, 102, 0.95)'
        : surface === 'peach'
        ? 'rgba(250, 241, 234, 0.95)'
        : 'rgba(250, 246, 240, 0.94)';
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backdropFilter: 'blur(6px)',
          background: bg,
        }}
      >
        {core}
      </div>
    );
  }

  if (variant === 'section') {
    const bg = surface === 'dark' ? '#003366' : surface === 'peach' ? '#FAF1EA' : '#FAF6F0';
    return (
      <section
        style={{
          width: '100%',
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 24px',
          background: bg,
        }}
      >
        {core}
      </section>
    );
  }

  return core;
}

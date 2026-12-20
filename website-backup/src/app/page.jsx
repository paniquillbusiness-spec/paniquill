'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import Carousel from '../components/Carousel';

const COLLAGE_CARDS = [
  {
    id: 'collage-audience',
    src: '/images/home/collage-3.webp',
    alt: 'An audience listening during a Paniquill event',
  },
  {
    id: 'collage-browsing',
    src: '/images/home/collage-2.webp',
    alt: 'Guests browsing the journal at a Paniquill event',
  },
  {
    id: 'collage-readers',
    src: '/images/home/collage-1.webp',
    alt: 'Readers standing together holding the journal',
  },
];

const slides = [
  {
    title: 'Explore Our Journal',
    titleA: 'Explore',
    titleB: 'Our Journal',
    text: 'Discover a space where reflection meets healing crafted to help you understand, express, and grow.',
    img: '/images/home/explore-journal.webp',
    alt: 'The Anxiety Management Journal, open on a wooden table',
    url: '/shop/anxiety-management-journal',
    pos: 'center 30%',
  },
  {
    title: 'Therapy You Can Trust',
    titleA: 'Therapy You',
    titleB: 'Can Trust',
    text: 'Find professional support in a safe and understanding space where healing begins with being heard.',
    img: '/images/home/slide-therapy.webp',
    alt: 'A group of readers and friends at a Paniquill event',
    url: '/therapy',
    pos: 'center',
  },
  {
    title: 'Journaling Tools For Healing',
    titleA: 'Journaling',
    titleB: 'Tools For Healing',
    text: 'Discover simple tools and guided exercises that help you reflect, grow, and care for your mental well-being.',
    img: '/images/home/slide-tools.webp',
    alt: 'Four women smiling beside a welcome sign with the journal',
    url: '/journal-hub',
    pos: 'center 40%',
  },
];

export default function HomePage() {
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);

  const prefersReducedMotion = useReducedMotion();
  const [collageIdx, setCollageIdx] = useState(0);
  const [collageDir, setCollageDir] = useState(1);
  const [collageOffset, setCollageOffset] = useState(150);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [mobilePhotoProgress, setMobilePhotoProgress] = useState(0);
  const pointerRef = useRef({
    active: false,
    id: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    startTime: 0,
    lockedAxis: null,
    moved: false,
  });

  const stepCollage = useCallback((dir) => {
    setCollageDir(dir);
    setCollageIdx((prev) => (prev + dir + COLLAGE_CARDS.length) % COLLAGE_CARDS.length);
  }, []);

  const goToCollage = useCallback(
    (targetIdx) => {
      if (targetIdx === collageIdx) return;
      const delta = (targetIdx - collageIdx + COLLAGE_CARDS.length) % COLLAGE_CARDS.length;
      setCollageDir(delta === 1 ? 1 : -1);
      setCollageIdx(targetIdx);
    },
    [collageIdx]
  );

  useEffect(() => {
    const syncOffset = () => {
      const w = window.innerWidth;
      setCollageOffset(w < 640 ? 88 : w < 768 ? 130 : 150);
    };
    syncOffset();
    window.addEventListener('resize', syncOffset, { passive: true });
    return () => window.removeEventListener('resize', syncOffset);
  }, []);

  useEffect(() => {
    const onMove = (e) => {
      const p = pointerRef.current;
      if (!p.active || e.pointerId !== p.id) return;
      const dx = e.clientX - p.startX;
      const dy = e.clientY - p.startY;
      p.lastX = e.clientX;

      if (!p.lockedAxis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        p.lockedAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        if (p.lockedAxis === 'y') {
          p.active = false;
          return;
        }
        p.moved = true;
        setIsDragging(true);
      }

      if (p.lockedAxis === 'x') {
        setDragX(Math.max(-150, Math.min(150, dx * 0.85)));
      }
    };

    const onEnd = (e) => {
      const p = pointerRef.current;
      if (!p.active || e.pointerId !== p.id) return;
      p.active = false;

      if (p.lockedAxis === 'x') {
        const endX = e.type === 'pointercancel' ? p.lastX : e.clientX;
        const dx = endX - p.startX;
        const dt = Math.max(1, performance.now() - p.startTime);
        const velocity = dx / dt;
        setIsDragging(false);
        setDragX(0);

        if (Math.abs(dx) > 38 || (Math.abs(dx) > 16 && Math.abs(velocity) > 0.32)) {
          stepCollage(dx < 0 ? 1 : -1);
        }

        requestAnimationFrame(() => {
          pointerRef.current.moved = false;
        });
      } else {
        p.moved = false;
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, [stepCollage]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 860px)').matches) {
      setPaused(true);
      return;
    }
    const timer = setInterval(() => {
      if (!paused && !hover && typeof document !== 'undefined' && !document.hidden) {
        setIdx((i) => (i + 1) % slides.length);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [paused, hover]);

  return (
    <>
      {/* 01 Hero Section (Same desktop hero background image across mobile, tablet & desktop) */}
      <section
        className="relative md:min-h-[clamp(580px,52vw,780px)] pt-[82px] sm:pt-[96px] md:pt-[115px] pb-8 md:pb-0 flex flex-col justify-between bg-cover bg-center"
        style={{ backgroundImage: "linear-gradient(to bottom, rgba(195, 205, 230, 0.15), rgba(215, 222, 238, 0.35)), url('/images/home/hero.webp')" }}
      >
        <div className="w-[88%] max-w-[1260px] mx-auto flex flex-col items-start mt-4 mb-6 md:my-14 sm:pt-4 md:pt-6">
          <h1 className="m-0 max-w-[720px] font-head font-bold text-[#003366] text-[34px] sm:text-[42px] md:text-[clamp(40px,4.2vw,60px)] leading-[1.18] md:leading-[1.3] tracking-tight">
            Turn Panic Into Pages,<br />Find Calm Within
          </h1>
          <p className="max-w-[693px] mt-4 mb-5 md:my-6 text-[#003366] font-body text-[14.5px] sm:text-base md:text-[18px] leading-relaxed m-0">
            A mindful space where journaling meets therapy — supported by modern science and ancient wisdom.
          </p>
          <Link
            href="/therapy"
            className="w-full md:w-auto inline-flex items-center justify-center gap-6 px-7 h-[46px] md:h-auto md:py-3.5 border border-[#003366] rounded-[30px] !text-white text-white bg-[#003366] hover:bg-[#164c80] font-medium text-[14.5px] md:text-base transition-colors shadow-md hover:shadow-lg no-underline"
          >
            Start Your Journey
          </Link>

          {/* Mobile & Tablet Hero Journal Card + AI Companions Card (< lg; 2-col on md tablet) */}
          <div className="lg:hidden w-full mt-6 grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            <Link
              href="/shop/anxiety-management-journal"
              className="block w-full aspect-[4/3.1] md:aspect-auto md:h-[220px] rounded-[20px] overflow-hidden shadow-md no-underline"
            >
              <img
                src="/images/home/explore-journal.webp"
                alt="The Anxiety Management Journal, open on a wooden table"
                className="w-full h-full object-cover object-[center_82%] block"
              />
            </Link>
            <div className="rounded-[20px] bg-white/85 backdrop-blur-md px-5 py-4 md:p-6 shadow-sm flex flex-col justify-center">
              <h2 className="font-head font-bold text-[#003366] text-[19px] md:text-[22px] leading-snug m-0 mb-1.5">
                AI companions that listen
              </h2>
              <p className="text-[13.5px] md:text-[14.5px] text-[#4B5563] leading-relaxed m-0">
                Coming soon. Gentle companions designed to listen with empathy.
              </p>
            </div>
          </div>
        </div>

        {/* Desktop Hero Bottom Band (lg+, untouched) */}
        <div className="hidden lg:grid relative mt-8 sm:mt-12 grid-cols-1 md:grid-cols-2 items-stretch border-t-2 border-[#00336620]">
          {/* Left half: Explore Our Journal Panel */}
          <div
            className="flex items-center justify-between px-6 sm:px-10 lg:px-14 py-4 sm:py-6 gap-6 md:border-r-2 border-[#00336620]"
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            onFocus={() => setHover(true)}
            onBlur={() => setHover(false)}
          >
            {/* Label and dots */}
            <div className="flex flex-col justify-between self-stretch py-2 shrink-0">
              <h3 className="!font-body font-bold text-[#003366] text-xl sm:text-[22px] leading-tight m-0" style={{ fontFamily: "'Poppins', sans-serif" }}>
                {slides[idx].titleA}<br />{slides[idx].titleB}
              </h3>
              <div className="flex items-center gap-2 mt-4" role="tablist" aria-label="Hero slides">
                {slides.map((sl, i) => (
                  <button
                    key={sl.url}
                    type="button"
                    className={`w-2.5 h-2.5 rounded-full transition-colors cursor-pointer border-0 p-0 ${i === idx ? 'bg-[#003366]' : 'bg-white/90 hover:bg-white'
                      }`}
                    aria-label={`Slide ${i + 1}`}
                    aria-selected={i === idx}
                    onClick={() => setIdx(i)}
                  />
                ))}
              </div>
            </div>

            {/* Frosted Journal Preview Card */}
            <Link
              href={slides[idx].url}
              className="flex items-center gap-4 p-3.5 sm:p-4 bg-white/40 backdrop-blur-md rounded-lg   no-underline max-w-[390px] xl:max-w-[420px]"
              aria-label={`${slides[idx].title}: ${slides[idx].text}`}
            >
              <img
                src={slides[idx].img}
                alt={slides[idx].alt}
                width="150"
                height="155"
                loading="lazy"

                className="w-[125px] sm:w-[145px] h-[150px] sm:h-[160px] object-cover rounded-lg shrink-0"
              />
              <p className="m-0 text-[#003366] font-body text-xs sm:text-[13.5px] leading-relaxed max-w-[190px]">
                {slides[idx].text}
              </p>
            </Link>
          </div>

          {/* Right half: AI Companions Panel */}
          <div className="flex items-stretch justify-between pr-0 gap-6 border-t md:border-t-0">
            <div className="py-6 shrink-0 self-start">
              <h3 className="!font-body font-bold text-[#003366] text-xl sm:text-[22px] leading-tight m-0" style={{ fontFamily: "'Poppins', sans-serif" }}>
                AI Companions<br />That Listen
              </h3>
            </div>

            {/* Coming Soon Card (Pinned to bottom and right) */}
            <div className="self-end ml-auto bg-white/40 backdrop-blur-md p-6 sm:p-7 max-w-[380px] xl:max-w-[420px]">
              <strong className="block font-body font-bold text-[#003366] text-base sm:text-lg mb-2">
                Coming Soon
              </strong>
              <p className="m-0 text-[#003366] font-body text-xs sm:text-[13.5px] leading-relaxed">
                Intelligent companions designed to listen with empathy, understand your emotions, and support your journey toward calm and clarity.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 02 Intro Section */}
      <section className="pt-12 md:pt-20 pb-10 overflow-hidden bg-white" id="about">
        <div className="w-[88%] max-w-[1260px] mx-auto text-center">
          <h2 className="font-head font-bold text-[#003366] text-[28px] sm:text-[34px] md:text-[clamp(32px,3.4vw,48px)] leading-[1.24] md:leading-[1.33] capitalize m-0">
            Healing Through Words, Guided By Care
          </h2>
          <p className="max-w-[840px] mx-auto mt-4 md:mt-6 mb-7 md:mb-12 text-[#4B5563] md:text-[#003366] font-body text-[14.5px] sm:text-base md:text-lg leading-relaxed m-0">
            We blend journaling, therapy, and AI to help you understand your emotions, manage anxiety, and rediscover peace.
          </p>

          {/* Mobile Peeking Tilted Photo Carousel (< md, alternates right/left lift while scrolling, no shadow) */}
          <div className="md:hidden text-left pt-2">
            <Carousel cols={1} label="Event photos" onProgress={setMobilePhotoProgress}>
              {[
                { src: '/images/home/collage-1.webp', alt: 'Readers standing together holding the journal' },
                { src: '/images/home/collage-3.webp', alt: 'An audience listening during a Paniquill event' },
                { src: '/images/home/collage-2.webp', alt: 'Guests browsing the journal at a Paniquill event' },
              ].map((photo) => {
                const tiltDeg = (-2.8 * Math.cos(mobilePhotoProgress * Math.PI)).toFixed(2);
                return (
                  <div key={photo.src} className="py-3 pr-1">
                    <div
                      style={{
                        transform: `rotate(${tiltDeg}deg)`,
                        willChange: 'transform',
                      }}
                      className="rounded-[22px] overflow-hidden aspect-[4/3.3] bg-[#F8EDE4] transition-transform duration-150 ease-out"
                    >
                      <img
                        src={photo.src}
                        alt={photo.alt}
                        loading="lazy"
                        className="w-full h-full object-cover block"
                      />
                    </div>
                  </div>
                );
              })}
            </Carousel>
          </div>

          {/* Desktop & Tablet 3-Card Stacked Collage Carousel (md+) */}
          <div className="hidden md:block w-full max-w-[720px] mx-auto mt-6">
            <div
              className={`relative w-full h-[272px] sm:h-[352px] md:h-[396px] touch-pan-y select-none outline-none ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              role="region"
              aria-roledescription="carousel"
              aria-label="Photos from a Paniquill journaling event"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  stepCollage(-1);
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  stepCollage(1);
                }
              }}
              onPointerDown={(e) => {
                if (e.button !== undefined && e.button !== 0) return;
                pointerRef.current = {
                  active: true,
                  id: e.pointerId,
                  startX: e.clientX,
                  startY: e.clientY,
                  lastX: e.clientX,
                  startTime: performance.now(),
                  lockedAxis: null,
                  moved: false,
                };
              }}
            >
              {COLLAGE_CARDS.map((card, i) => {
                const rel = (i - collageIdx + COLLAGE_CARDS.length) % COLLAGE_CARDS.length;

                let x = 0;
                let y = 0;
                let scale = 1;
                let rotate = 0;
                let zIndex = 30;

                if (rel === 0) {
                  x = isDragging ? dragX * 0.68 : 0;
                  y = isDragging ? Math.abs(dragX) * 0.03 : 0;
                  scale = isDragging ? 1 - Math.min(0.06, Math.abs(dragX) * 0.00045) : 1;
                  rotate = isDragging ? dragX * 0.045 : 0;
                  zIndex = 30;
                } else if (rel === 1) {
                  if (isDragging && dragX < 0) {
                    const t = Math.min(1, Math.abs(dragX) / 140);
                    x = collageOffset * (1 - t * 0.42);
                    y = 6 * (1 - t * 0.45);
                    scale = 0.885 + t * 0.055;
                    rotate = 9.8 * (1 - t * 0.45);
                  } else {
                    x = collageOffset + (isDragging ? dragX * 0.12 : 0);
                    y = 6;
                    scale = 0.885;
                    rotate = 9.8;
                  }
                  zIndex = isDragging
                    ? dragX < 0
                      ? 22
                      : 12
                    : collageDir === -1
                    ? 20
                    : 10;
                } else {
                  if (isDragging && dragX > 0) {
                    const t = Math.min(1, Math.abs(dragX) / 140);
                    x = -collageOffset * (1 - t * 0.42);
                    y = 6 * (1 - t * 0.45);
                    scale = 0.885 + t * 0.055;
                    rotate = -9.8 * (1 - t * 0.45);
                  } else {
                    x = -collageOffset + (isDragging ? dragX * 0.12 : 0);
                    y = 6;
                    scale = 0.885;
                    rotate = -9.8;
                  }
                  zIndex = isDragging
                    ? dragX > 0
                      ? 22
                      : 12
                    : collageDir === 1
                    ? 20
                    : 10;
                }

                const springTransition = prefersReducedMotion
                  ? { duration: 0.18, ease: 'easeOut' }
                  : isDragging
                  ? { type: 'spring', stiffness: 460, damping: 38, mass: 0.6 }
                  : { type: 'spring', stiffness: 235, damping: 27, mass: 0.9 };

                return (
                  <motion.div
                    key={card.id}
                    initial={false}
                    animate={{ x, y, scale, rotate }}
                    transition={springTransition}
                    onClick={() => {
                      if (pointerRef.current.moved) return;
                      if (rel === 1) stepCollage(1);
                      else if (rel === 2) stepCollage(-1);
                    }}
                    style={{
                      zIndex,
                      willChange: 'transform',
                      boxShadow:
                        rel === 0
                          ? '0 22px 46px -10px rgba(0, 32, 68, 0.24), 0 8px 18px -6px rgba(0, 32, 68, 0.12)'
                          : '0 14px 30px -8px rgba(0, 32, 68, 0.16), 0 4px 10px -3px rgba(0, 32, 68, 0.08)',
                    }}
                    className={`absolute inset-x-0 mx-auto top-2 md:top-2.5 w-[192px] sm:w-[252px] md:w-[288px] aspect-[296/374] rounded-2xl overflow-hidden bg-[#f3e9e3] transition-shadow duration-500 ${
                      rel !== 0 ? 'cursor-pointer' : ''
                    }`}
                    aria-hidden={rel !== 0}
                  >
                    <img
                      src={card.src}
                      alt={card.alt}
                      width="296"
                      height="374"
                      draggable={false}
                      className="w-full h-full object-cover select-none pointer-events-none"
                    />
                  </motion.div>
                );
              })}
            </div>

            {/* Bottom Pagination Dots */}
            <div
              className="mt-5 sm:mt-7 flex items-center justify-center gap-2"
              role="tablist"
              aria-label="Event photo slides"
            >
              {COLLAGE_CARDS.map((card, i) => {
                const isActive = i === collageIdx;
                return (
                  <button
                    key={card.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Show photo ${i + 1} of ${COLLAGE_CARDS.length}`}
                    onClick={() => goToCollage(i)}
                    className="group inline-flex items-center justify-center w-7 h-7 p-0 border-0 bg-transparent cursor-pointer rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#003366]"
                  >
                    <span
                      className={`block rounded-full transition-all duration-300 ease-out ${
                        isActive
                          ? 'w-[11px] h-[11px] bg-[#003366] scale-100'
                          : 'w-[8px] h-[8px] bg-[#D5D8DE] group-hover:bg-[#003366]/50'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 03 Therapy Section */}
      <section className="py-12 lg:py-10 bg-[#F8EDE4] lg:bg-white" id="therapy">
        <div className="w-[88%] max-w-[1260px] mx-auto">
          <div>
            <h2 className="font-head font-bold text-[#003366] text-[28px] sm:text-[34px] lg:text-[clamp(32px,3.4vw,48px)] leading-[1.24] lg:leading-[1.33] capitalize m-0">
              Find The Help You Need Today
            </h2>
            <p className="mt-3 lg:mt-6 max-w-[700px] text-[#4B5563] lg:text-muted font-body text-[14.5px] sm:text-base lg:text-lg leading-relaxed m-0">
              Our certified therapists specialize in anxiety, stress, and emotional resilience.
            </p>
          </div>

          {/* Mobile & Tablet Layout (< lg, warm-peach Figma design; 2-col hybrid on md tablet) */}
          <div className="lg:hidden mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div>
              <img
                src="/images/home/find-help.webp"
                alt="A supportive therapy conversation"
                width="433"
                height="560"
                loading="lazy"
                className="w-full aspect-[16/11] object-cover rounded-[20px] shadow-sm block"
              />
              <div className="mt-5 flex flex-wrap gap-2.5">
                {[
                  { label: 'Anxiety', href: '/therapy?topic=anxiety' },
                  { label: 'Depression', href: '/therapy?topic=depression' },
                  { label: 'Stress', href: '/therapy?topic=stress' },
                  { label: 'PTSD & Trauma', href: '/therapy?topic=ptsd-trauma' },
                ].map((topic) => (
                  <Link
                    key={topic.label}
                    href={topic.href}
                    className="inline-flex items-center justify-center px-5 h-[40px] rounded-full bg-white border border-[#003366] text-[#003366] text-[13.5px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
                  >
                    {topic.label}
                  </Link>
                ))}
              </div>
              <Link
                href="/therapy#matching"
                className="mt-5 w-full h-[46px] rounded-full bg-[#003366] !text-white text-white text-[14px] font-medium inline-flex items-center justify-center hover:bg-[#164c80] transition-colors no-underline"
              >
                Match Me With a Therapist
              </Link>
            </div>

            <div className="rounded-[22px] bg-white border border-[#EFE2D8] p-5 sm:p-6 shadow-[0_4px_16px_rgba(0,51,102,0.04)]">
              <h3 className="font-head font-bold text-[#003366] text-[22px] sm:text-[24px] leading-snug m-0 mb-2">
                Anxiety Meter Test
              </h3>
              <p className="text-[13.5px] sm:text-[14px] text-[#4B5563] leading-relaxed m-0 mb-5">
                A quick, private check-in to understand your anxiety levels and get personalised tips.
              </p>
              <Link
                href="/tools/anxiety-meter"
                className="w-full h-[46px] rounded-full bg-[#003366] !text-white text-white text-[14px] font-medium inline-flex items-center justify-center hover:bg-[#164c80] transition-colors no-underline"
              >
                Take the test
              </Link>
            </div>
          </div>

          {/* Desktop 3-Column Layout (lg+, untouched) */}
          <div className="hidden lg:grid grid-cols-1 md:grid-cols-[1fr_1.06fr_0.8fr] gap-8 md:gap-12 items-end mt-10">
            {/* Col 1: Specialties */}
            <div className="grid gap-3.5 self-start">
              <Link href="/therapy?topic=anxiety" className="py-4 px-6 text-center border border-[#003366] rounded-lg text-[#003366] font-medium text-base hover:bg-[#003366] hover:text-white transition-colors no-underline">
                Anxiety
              </Link>
              <Link href="/therapy?topic=depression" className="py-4 px-6 text-center border border-[#003366] rounded-lg text-[#003366] font-medium text-base hover:bg-[#003366] hover:text-white transition-colors no-underline">
                Depression
              </Link>
              <Link href="/therapy?topic=stress" className="py-4 px-6 text-center border border-[#003366] rounded-lg text-[#003366] font-medium text-base hover:bg-[#003366] hover:text-white transition-colors no-underline">
                Stress
              </Link>
              <Link href="/therapy?topic=ptsd-trauma" className="py-4 px-6 text-center border border-[#003366] rounded-lg text-[#003366] font-medium text-base hover:bg-[#003366] hover:text-white transition-colors no-underline">
                PTSD &amp; Trauma
              </Link>
              <div className='py-1.5'>
                <Link href="/therapy#matching" className=" items-center justify-center gap-6 px-12 py-3.5 border border-[#003366] rounded-[30px] text-white bg-[#003366] hover:bg-[#164c80] text-sm transition-colors no-underline mt-2">
                  Match Me with a Therapist
                </Link>
              </div>
            </div>

            {/* Col 2: Center Photo */}
            <div className="w-full">
              <img
                src="/images/home/find-help.webp"
                alt="A supportive therapy conversation"
                width="433"
                height="560"
                loading="lazy"
                className="w-full h-auto max-h-[560px] object-cover rounded-2xl shadow-md"
              />
            </div>

            {/* Col 3: Anxiety Meter Test */}
            <div className="flex flex-col gap-3.5 justify-end self-end pb-2">
              <h3 className="font-head font-bold text-[#003366] text-[clamp(26px,2.5vw,36px)] leading-[1.3] m-0">
                Anxiety Meter Test
              </h3>
              <p className="my-4 text-muted font-body text-base leading-relaxed m-0">
                Take a quick test to understand your anxiety levels and get personalized tips to manage stress.
              </p>
              <Link href="/tools/anxiety-meter" className="inline-flex items-center justify-center gap-6 px-6 py-3.5 border border-[#003366] rounded-[30px] text-white bg-[#003366] hover:bg-[#164c80] font-medium text-sm transition-colors no-underline self-start">
                Test Your Anxiety Level
              </Link>
            </div>
          </div>
        </div>
      </section >

      {/* 04 AI Tools Section */}
      <section className="pt-12 pb-12 lg:pt-20 lg:pb-20 overflow-hidden bg-white" id="features">
        <div className="w-[88%] max-w-[1260px] mx-auto">
          {/* Desktop Orbital Stage (lg+ where orbital labels never clip) */}
          <div className="hidden lg:block relative w-full h-[600px]">
            <Link href="/tools/sample-journal" className="absolute left-[28%] top-0 w-[28%] no-underline group">
              <p className="italic font-body text-xl lg:text-[28px] text-black group-hover:text-[#003366] transition-colors leading-[1.4] m-0">Sample Journal Pages</p>
              <p className="text-muted text-sm sm:text-base mt-2.5 leading-relaxed m-0">Experience how guided journaling feels before committing.</p>
            </Link>
            <Link href="/tools/reflection-prompts" className="absolute -left-[20%] top-[25%] w-[28%] no-underline group">
              <p className="italic font-body  text-xl lg:text-[28px] text-black group-hover:text-[#003366] transition-colors leading-[1.4] m-0">Journaling Companion</p>
              <p className="text-muted text-sm sm:text-base mt-2.5 leading-relaxed m-0">Your mindful chat partner guiding you through emotions and helping you reflect without judgment.</p>
            </Link>
            <Link href="/tools/reflection-prompts" className="absolute left-[95%] top-[12%] w-[28%] no-underline group" aria-hidden="true">
              <p className="italic font-body text-xl lg:text-[28px] text-black group-hover:text-[#003366] transition-colors leading-[1.4] m-0">Journaling Companion</p>
              <p className="text-muted text-sm sm:text-base mt-2.5 leading-relaxed m-0">Your mindful chat partner guiding you through emotions and helping you reflect without judgment.</p>
            </Link>
            <Link href="/tools/mood-mirror" className="absolute left-[12%] top-[72%] w-[28%] no-underline group">
              <p className="italic font-body text-xl lg:text-[28px] text-black group-hover:text-[#003366] transition-colors leading-[1.4] m-0">Mood Mirror</p>
              <p className="text-muted text-sm sm:text-base mt-2.5 leading-relaxed m-0">A self-awareness tool to track emotions and spot patterns in your mental health journey.</p>
            </Link>
            <Link href="/therapy" className="absolute left-[68%] top-[74%] w-[28%] no-underline group">
              <p className="italic font-body text-xl lg:text-[28px] text-black group-hover:text-[#003366] transition-colors leading-[1.4] m-0">Therapy Matchmaker</p>
              <p className="text-muted text-sm sm:text-base mt-2.5 leading-relaxed m-0">Answer a few gentle questions and let our AI guide you to the therapist who truly understands your needs.</p>
            </Link>
            <div className="absolute left-1/2 top-[34%] -translate-x-1/2 text-center w-full max-w-[720px] px-4 flex flex-col items-center">
              <h2 className="font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.33] m-0">
                AI Tools Crafted For Your Calm Journey
              </h2>
              <Link href="/journal-hub" className="inline-flex items-center justify-center gap-6 px-12 py-3 border border-[#003366] rounded-[30px] text-white bg-[#003366] hover:bg-[#164c80] font-medium text-sm transition-colors shadow-md hover:shadow-lg no-underline mt-6">
                Explore Features
              </Link>
            </div>
          </div>

          {/* Mobile & Tablet Carousel (< lg, matches mobile Figma) */}
          <div className="lg:hidden">
            <h2 className="font-head font-bold text-[#003366] text-[28px] sm:text-[34px] leading-[1.24] text-center capitalize m-0 mb-6">
              AI Tools Crafted For Your Calm Journey
            </h2>
            <Carousel cols={2} label="AI tools">
              <Link href="/tools/sample-journal" className="bg-[#F8EDE4] rounded-[22px] p-5 min-h-[210px] flex flex-col items-start text-left gap-2.5 no-underline">
                <span className="text-[#D4533B] text-[13px] font-semibold">01</span>
                <h4 className="font-head italic font-normal text-[21px] leading-[1.25] text-[#003366] m-0">Sample Journal Pages</h4>
                <p className="text-[#4B5563] text-[13px] leading-relaxed m-0">Experience how guided journaling feels before committing.</p>
              </Link>
              <Link href="/tools/reflection-prompts" className="bg-[#F8EDE4] rounded-[22px] p-5 min-h-[210px] flex flex-col items-start text-left gap-2.5 no-underline">
                <span className="text-[#D4533B] text-[13px] font-semibold">02</span>
                <h4 className="font-head italic font-normal text-[21px] leading-[1.25] text-[#003366] m-0">Journaling Companion</h4>
                <p className="text-[#4B5563] text-[13px] leading-relaxed m-0">Your mindful chat partner guiding you through emotions and helping you reflect without judgment.</p>
              </Link>
              <Link href="/tools/mood-mirror" className="bg-[#F8EDE4] rounded-[22px] p-5 min-h-[210px] flex flex-col items-start text-left gap-2.5 no-underline">
                <span className="text-[#D4533B] text-[13px] font-semibold">03</span>
                <h4 className="font-head italic font-normal text-[21px] leading-[1.25] text-[#003366] m-0">Mood Mirror</h4>
                <p className="text-[#4B5563] text-[13px] leading-relaxed m-0">A self-awareness tool to track emotions and spot patterns in your mental health journey.</p>
              </Link>
              <Link href="/therapy" className="bg-[#F8EDE4] rounded-[22px] p-5 min-h-[210px] flex flex-col items-start text-left gap-2.5 no-underline">
                <span className="text-[#D4533B] text-[13px] font-semibold">04</span>
                <h4 className="font-head italic font-normal text-[21px] leading-[1.25] text-[#003366] m-0">Therapy Matchmaker</h4>
                <p className="text-[#4B5563] text-[13px] leading-relaxed m-0">Answer a few gentle questions and let our AI guide you to the therapist who truly understands your needs.</p>
              </Link>
            </Carousel>
          </div>
        </div>
      </section>

      {/* 05 Products / Shop Section */}
      <section className="py-12 md:py-10 bg-[#F8EDE4] md:bg-white" id="shop">
        <div className="w-[88%] max-w-[1260px] mx-auto">
          <div className="text-center md:text-left">
            <h2 className="font-head font-bold text-[#003366] text-[28px] sm:text-[34px] md:text-[clamp(32px,3.4vw,48px)] leading-[1.24] md:leading-[1.33] capitalize m-0">
              Tools That Help You Heal
            </h2>
            <p className="mt-3 md:mt-6 max-w-[700px] mx-auto md:mx-0 text-[#4B5563] md:text-muted font-body text-[14.5px] sm:text-base md:text-lg leading-relaxed m-0">
              Explore mindful journals and affirmation cards crafted to support your journey.
            </p>
          </div>

          {/* Desktop & Tablet Alternating Rows (md+) */}
          <div className="hidden md:flex flex-col gap-12 lg:gap-16">
            {/* Product 1: Journal */}
            <article className="grid grid-cols-1 md:grid-cols-[370px_1fr] gap-10 md:gap-12 items-center sm:mt-6">
              <img
                src="/images/home/journal.webp"
                alt="Anxiety Management Journal"
                width="370"
                height="417"
                loading="lazy"
                className="w-full h-[380px] md:h-[417px] object-cover rounded-2xl shadow-md"
              />
              <div className="flex flex-col items-start max-w-[90%]">
                <h3 className="font-head font-bold text-[#003366] text-[clamp(26px,2.5vw,36px)] leading-[1.3] m-0">
                  Anxiety Management Journal
                </h3>
                <p className="mt-3 text-base text-muted font-body m-0">Turning panic into pages</p>
                <p className="mt-5 text-base text-muted font-body leading-relaxed m-0">
                  Do you find yourself constantly dwelling on the same thoughts or scenarios, even when they&apos;re not immediately relevant?
                </p>
                <Link
                  href="/shop/anxiety-management-journal"
                  className="inline-flex items-center gap-4 px-6 py-3 border border-[#003366] rounded-[30px] text-white bg-[#003366] hover:bg-[#164c80] font-medium text-base no-underline transition-colors mt-6"
                >
                  Buy Now <span className="grid place-items-center w-8 h-8 rounded-full bg-white text-[#003366] text-md" aria-hidden="true"><i className="fa-solid fa-arrow-right"></i></span>
                </Link>
              </div>
            </article>

            {/* Product 2: Care in a Box (Reverse) */}
            <article className="grid grid-cols-1 md:grid-cols-[1fr_370px] gap-10 md:gap-12 items-center  sm:mt-6">
              <div className="flex flex-col items-start max-w-[90%]">
                <h3 className="font-head font-bold text-[#003366] text-[clamp(26px,2.5vw,36px)] leading-[1.3] m-0">
                  Care In A Box
                </h3>
                <p className="mt-5 text-base text-muted font-body leading-relaxed m-0">
                  A pocket-sized bundle of love, created to brighten days and hearts. Whether it&apos;s a gift for someone special or a treat for yourself, Care in a Box is filled with mindful moments and cheerful keepsakes.
                </p>
                <Link
                  href="/shop/care-in-a-box"
                  className="inline-flex items-center gap-4 px-6 py-3 border border-[#003366] rounded-[30px] text-white bg-[#003366] hover:bg-[#164c80] font-medium text-base no-underline transition-colors mt-6"
                >
                  Buy Now <span className="grid place-items-center w-8 h-8 rounded-full bg-white text-[#003366] text-md" aria-hidden="true"><i className="fa-solid fa-arrow-right"></i></span>
                </Link>
              </div>
              <img
                src="/images/home/care-box.webp"
                alt="Care in a Box gift collection"
                width="370"
                height="417"
                loading="lazy"
                className="w-full h-[380px] md:h-[417px] object-cover rounded-2xl shadow-md"
              />
            </article>
          </div>

          {/* Mobile Peeking Product Carousel (< md, matches mobile Figma) */}
          <div className="md:hidden mt-7">
            <Carousel cols={2} label="Products">
              <article className="bg-white rounded-[22px] p-4 border border-[#EFE2D8] shadow-sm flex flex-col justify-between gap-2.5">
                <div>
                  <img src="/images/product/journal-t1.webp" alt="The Anxiety Management Journal" loading="lazy" className="w-full aspect-[4/3] object-cover rounded-[16px]" />
                  <h4 className="font-head font-bold text-[#003366] text-[19px] leading-snug mt-3.5 mb-1.5">Anxiety Management Journal</h4>
                  <p className="text-[#4B5563] text-[13px] leading-relaxed m-0">Turning panic into pages. A 90-day guided journal.</p>
                </div>
                <Link href="/shop/anxiety-management-journal" className="w-full inline-flex items-center justify-center h-[44px] rounded-full bg-[#003366] !text-white text-white text-[13.5px] font-medium no-underline mt-2">Buy Now</Link>
              </article>
              <article className="bg-white rounded-[22px] p-4 border border-[#EFE2D8] shadow-sm flex flex-col justify-between gap-2.5">
                <div>
                  <img src="/images/home/care-box.webp" alt="The Care in a Box gift box" loading="lazy" className="w-full aspect-[4/3] object-cover rounded-[16px]" />
                  <h4 className="font-head font-bold text-[#003366] text-[19px] leading-snug mt-3.5 mb-1.5">Care in a Box</h4>
                  <p className="text-[#4B5563] text-[13px] leading-relaxed m-0">A pocket-sized bundle of love, created to brighten days and hearts.</p>
                </div>
                <Link href="/shop/care-in-a-box" className="w-full inline-flex items-center justify-center h-[44px] rounded-full bg-[#003366] !text-white text-white text-[13.5px] font-medium no-underline mt-2">Buy Now</Link>
              </article>
            </Carousel>
          </div>
        </div>
      </section>

      {/* 06 Testimonials Section */}
      <section className="py-12 lg:pt-10 lg:py-32 bg-white" id="stories">
        <div className="w-[100%] mx-auto">
          <div className='w-[88%] max-w-[1260px] mx-auto text-center lg:text-left'>
            <h2 className="font-head font-bold text-[#003366] text-[28px] sm:text-[34px] lg:text-[clamp(32px,3.4vw,48px)] leading-[1.24] lg:leading-[1.33] capitalize m-0 lg:mt-10">
              Stories From Our<br className="hidden lg:inline" /> Calm Seekers
            </h2>
          </div>

          {/* Mobile & Tablet Story Card (< lg — stacked on mobile, clean 2-col card on tablet) */}
          <div className="lg:hidden w-[88%] max-w-[740px] mx-auto mt-6 md:mt-8">
            <article className="rounded-[24px] bg-[#F8EDE4] p-5 md:p-7 md:grid md:grid-cols-[260px_minmax(0,1fr)] md:gap-7 md:items-center">
              <img
                src="/images/home/story-main.webp"
                alt="A Paniquill community member"
                width="434"
                height="520"
                loading="lazy"
                className="w-full aspect-square md:aspect-[4/4.6] object-cover rounded-[18px] block"
              />
              <div className="min-w-0">
                <span
                  className="block font-head font-bold text-[44px] md:text-[56px] leading-none text-[#D4533B] select-none mt-4 md:mt-0 mb-1"
                  aria-hidden="true"
                >
                  “
                </span>
                <blockquote className="m-0 text-[#444444] font-body text-[13.5px] md:text-[14.5px] leading-[1.65] not-italic">
                  Lorem ipsum dolor sit amet consectetur. Dui lobortis donec nisl viverra quis scelerisque dui sed. Facilisi justo pellentesque elementum sapien ornare. Nec id nulla adipiscing eleifend. Vel lorem vestibulum sagittis nibh a consectetur.
                </blockquote>
                <div className="mt-4 text-[#003366] font-body font-semibold text-[14.5px] md:text-[15.5px]">
                  Shravani T
                </div>
                <div className="hidden md:flex items-baseline gap-1.5 mt-5 text-[#003366]">
                  <span className="font-bold text-[28px] leading-none">4.5</span>
                  <span className="font-light text-[30px] leading-none">/</span>
                  <span className="font-semibold text-[13.5px] leading-none">5 Satisfaction</span>
                </div>
              </div>
            </article>
          </div>

          {/* Desktop Story Showcase (lg+, untouched) */}
          <div className="hidden lg:block w-[88%] max-w-[1260px] mx-auto mt-8 sm:mt-10">
            <div className="flex flex-col md:flex-row justify-center items-center md:items-end gap-6 sm:gap-8 lg:gap-12">
              {/* Left: 2 Small Thumbnails */}
              <div className='flex flex-row gap-6'>
                <div className="hidden sm:flex gap-3 lg:gap-3.5 items-end self-center md:self-end flex-shrink-0">
                  <img
                    src="/images/home/story-small-1.webp"
                    alt="User story thumbnail"
                    width="100"
                    height="100"
                    loading="lazy"
                    className="w-20 h-20 sm:w-24 sm:h-24 lg:w-[98px] lg:h-[98px] object-cover rounded-xl shadow-sm aspect-square"
                  />
                  <img
                    src="/images/home/story-small-2.webp"
                    alt="User story thumbnail"
                    width="100"
                    height="100"
                    loading="lazy"
                    className="w-20 h-20 sm:w-24 sm:h-24 lg:w-[98px] lg:h-[98px] object-cover rounded-xl shadow-sm aspect-square"
                  />
                </div>

                {/* Center: Main Portrait */}
                <div className="flex-shrink-0">
                  <img
                    src="/images/home/story-main.webp"
                    alt="A Paniquill community member"
                    width="434"
                    height="520"
                    loading="lazy"
                    className="w-[270px] sm:w-[300px] md:w-[315px] lg:w-[400px] h-auto aspect-[311/371] object-cover rounded-2xl shadow-sm"
                  />
                </div>
              </div>
              {/* Right: Content */}
              <div className="flex flex-col items-start justify-between self-stretch max-w-[400px] lg:max-w-[430px] pt-4 md:pt-10">
                <div>
                  {/* Quote Icon */}
                  <span
                    className="font-head font-bold text-[128px] leading-[1] tracking-normal capitalize text-[#003366] select-none block"
                    aria-hidden="true"
                    style={{
                      fontFamily: "'Playfair Display', serif",
                      fontWeight: 700,
                      fontSize: '128px',
                      lineHeight: '100%',
                      letterSpacing: '0%',
                      textTransform: 'capitalize',
                    }}
                  >
                    “
                  </span>

                  {/* Paragraph */}
                  <blockquote className="m-0 text-[#444444] font-body text-[14.5px] leading-[1.62] not-italic">
                    Lorem ipsum dolor sit amet consectetur. Dui lobortis donec nisl viverra quis scelerisque dui sed. Facilisi justo pellentesque elementum sapien ornare. Nec id nulla adipiscing eleifend. Vel lorem vestibulum sagittis nibh a consectetur. Tincidunt interdum odio cursus nulla nunc venenatis. Felis non ornare sit semper.
                  </blockquote>

                  {/* Author Name */}
                  <div className="mt-5 text-black font-body font-semibold text-[15px] sm:text-base">
                    Shravani T
                  </div>
                </div>

                {/* Rating */}
                <div className="flex items-baseline gap-1.5 mt-8 md:mt-12 text-black">
                  <span className="font-bold text-3xl sm:text-[36px] leading-none">4.5</span>
                  <span className="font-light text-3xl sm:text-[42px] leading-none text-black">/</span>
                  <span className="font-semibold text-sm sm:text-[15px] leading-none text-black">5 Satisfaction</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      {/* 07 Mobile & Tablet Free Week CTA Band (< lg, matches mobile Figma) */}
      <section className="lg:hidden w-full bg-[#F8EDE4] py-11 px-6 text-center border-b border-[#EFE0D3]">
        <div className="max-w-[460px] mx-auto">
          <h2 className="font-head font-bold text-[#003366] text-[26px] sm:text-[30px] leading-[1.24] m-0">
            Your Free Week In Journal Hub
          </h2>
          <p className="mt-3 mb-6 text-[13.5px] sm:text-[14.5px] text-[#4B5563] leading-relaxed">
            Create an account and try Mood Mirror, Reflection Prompts, Sample Journal Pages and the Anxiety Meter free for 7 days.
          </p>
          <Link
            href="/signup"
            className="w-full sm:w-auto sm:px-9 h-[46px] rounded-full bg-[#003366] !text-white text-white text-[14px] font-medium inline-flex items-center justify-center hover:bg-[#164c80] transition-colors no-underline"
          >
            Create a free account
          </Link>
        </div>
      </section>
    </>
  );
}

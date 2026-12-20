'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Carousel from '../../components/Carousel';

const UI_IMG = '/images/journal-hub/ui/';

const UNDERSTANDING_CARDS = [
  {
    title: 'What Is Anxiety?',
    text: 'Anxiety is the mind and body’s natural response to stress or uncertainty not a flaw or failure.',
    img: UI_IMG + 'ua-what.png',
  },
  {
    title: 'How Anxiety Shows Up',
    text: 'Anxiety can affect your thoughts, body, and emotions in ways that aren’t always obvious.',
    img: UI_IMG + 'ua-shows.png',
  },
  {
    title: 'Why Awareness Matters',
    text: 'Noticing patterns without judgment helps reduce anxiety’s intensity and builds emotional clarity.',
    img: UI_IMG + 'ua-why.png',
  },
];

const MARQUEE_CARDS = [
  { title: 'Encourages emotional release', img: UI_IMG + 'slide-9-release.png' },
  { title: 'Slows racing thoughts', img: UI_IMG + 'slide-1-racing.png' },
  { title: 'Helps process emotions', img: UI_IMG + 'slide-7-process.png' },
  { title: 'Builds emotional clarity', img: UI_IMG + 'slide-3-clarity.png' },
  { title: 'Reduces mental clutter', img: UI_IMG + 'slide-5-clutter.png' },
  { title: 'Builds self-awareness without judgment', img: UI_IMG + 'slide-8-aware.png' },
  { title: 'Nurtures self-compassion', img: UI_IMG + 'slide-2-compassion.png' },
  { title: 'Creates space to breathe', img: UI_IMG + 'slide-4-freedom.png' },
  { title: 'Supports mindful grounding', img: UI_IMG + 'slide-6-mindful.png' },
];

const FREE_TOOLS = [
  {
    title: 'Anxiety Meter Test',
    subtitle: 'Understand your current anxiety levels and patterns.',
    href: '/tools/anxiety-meter',
  },
  {
    title: 'Sample Journal Pages',
    subtitle: 'Peek inside the 90-day journal and try a guided prompt.',
    href: '/tools/sample-journal',
  },
  {
    title: 'Reflection Prompts',
    subtitle: 'One gentle question a day with a private 5-minute space to write.',
    href: '/tools/reflection-prompts',
  },
  {
    title: 'Mood Mirror',
    subtitle: 'Track how your emotions shift across the week without judgment.',
    href: '/tools/mood-mirror',
  },
];

const SUPPORT_CARDS = [
  {
    title: 'Tailored Support',
    text: 'Every session adapts to your needs, comfort level, and personal journey.',
    img: UI_IMG + 'support-tailored.png',
    posClass: 'lg:left-[6%] lg:top-[29.2%]',
    enterY: 28,
    range: [0.02, 0.34],
  },
  {
    title: 'Ongoing Guidance',
    text: 'Consistent support to help you navigate emotions and patterns over time.',
    img: UI_IMG + 'support-guidance.png',
    posClass: 'lg:left-[59.4%] lg:top-[33.2%]',
    enterY: 28,
    range: [0.30, 0.64],
  },
  {
    title: 'Personalised Care',
    text: 'Support that feels aligned with you: gentle, flexible, and responsive.',
    img: UI_IMG + 'support-care.png',
    posClass: 'lg:left-[14.8%] lg:top-[64.2%]',
    enterY: 28,
    range: [0.58, 0.92],
  },
];

const RIBBON_ITEMS = [
  'Support emotional awareness',
  'Reduce overwhelm',
  'Build a regular journaling habit',
  'Help you feel more grounded over time',
];

export default function JournalHubMarketingPage() {
  const [toolProgress, setToolProgress] = useState(0); // continuous 0..3 float for smooth rolling
  const [freePin, setFreePin] = useState('before'); // 'before' | 'fixed' | 'after'
  const [supportProgress, setSupportProgress] = useState(0); // continuous 0..1 float for smooth card reveal
  const [supportPin, setSupportPin] = useState('before'); // 'before' | 'fixed' | 'after'
  const [supportDims, setSupportDims] = useState({
    isDesktop: true,
    stageH: 680,
    trackH: 1260,
    pinTop: 70,
  });

  const freeToolsTrackRef = useRef(null);
  const supportTrackRef = useRef(null);
  const targetToolRef = useRef(0);
  const currentToolRef = useRef(0);
  const targetSupportRef = useRef(0);
  const currentSupportRef = useRef(0);

  const jump = (e, id) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    const HEADER_H = 70;
    let rafId = null;

    const animateRoll = () => {
      const toolDiff = targetToolRef.current - currentToolRef.current;
      const supDiff = targetSupportRef.current - currentSupportRef.current;
      let keepRunning = false;

      if (Math.abs(toolDiff) > 0.002) {
        currentToolRef.current += toolDiff * 0.11;
        setToolProgress(currentToolRef.current);
        keepRunning = true;
      } else if (currentToolRef.current !== targetToolRef.current) {
        currentToolRef.current = targetToolRef.current;
        setToolProgress(targetToolRef.current);
      }

      if (Math.abs(supDiff) > 0.0015) {
        currentSupportRef.current += supDiff * 0.14;
        setSupportProgress(currentSupportRef.current);
        keepRunning = true;
      } else if (currentSupportRef.current !== targetSupportRef.current) {
        currentSupportRef.current = targetSupportRef.current;
        setSupportProgress(targetSupportRef.current);
      }

      if (keepRunning) {
        rafId = requestAnimationFrame(animateRoll);
      } else {
        rafId = null;
      }
    };

    const startRaf = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(animateRoll);
      }
    };

    const handleScroll = () => {
      const viewH = window.innerHeight;

      // 1. Scroll-pinned Free Tools Carousel smooth rolling progression
      if (freeToolsTrackRef.current) {
        const rect = freeToolsTrackRef.current.getBoundingClientRect();
        const stageH = viewH - HEADER_H;
        const scrollable = rect.height - stageH;

        if (rect.top > HEADER_H) {
          setFreePin('before');
          if (targetToolRef.current !== 0) {
            targetToolRef.current = 0;
            startRaf();
          }
        } else if (rect.bottom >= viewH) {
          setFreePin('fixed');
          if (scrollable > 0) {
            const scrolled = Math.min(Math.max(HEADER_H - rect.top, 0), scrollable);
            const ratio = scrolled / scrollable;
            const nextIdx = Math.min(
              FREE_TOOLS.length - 1,
              Math.floor(ratio * FREE_TOOLS.length)
            );
            if (targetToolRef.current !== nextIdx) {
              targetToolRef.current = nextIdx;
              startRaf();
            }
          }
        } else {
          setFreePin('after');
          if (targetToolRef.current !== FREE_TOOLS.length - 1) {
            targetToolRef.current = FREE_TOOLS.length - 1;
            startRaf();
          }
        }
      }

      // 2. "Need More Personalised Support?": full 1440:971 Figma section height (can exceed viewport),
      // 2. "Need More Personalised Support?": taller sunlit section (can exceed viewport),
      // pinning ONLY around the 3-card band so all 3 cards sit fully on screen while revealing
      if (supportTrackRef.current) {
        const viewW = window.innerWidth;
        const isDesktop = viewW >= 1024;
        const rawFigmaH = Math.round((viewW * 971) / 1440);
        // Cap stageH only if needed so the 3-card vertical band (29.2%..85%) always fits inside (viewH - HEADER_H)

        const rawTargetH = Math.max(Math.round((viewW * 1080) / 1440), viewH + 140);
        // Cap stageH only if needed so the 3-card vertical band (29.2%..82%) always fits inside (viewH - HEADER_H)
        const maxStageForCards = Math.round(Math.max(680, (viewH - HEADER_H - 24) / 0.535));
        const stageH = Math.min(rawTargetH, maxStageForCards);

        let pinTop;
        if (stageH <= viewH - HEADER_H) {
          pinTop = HEADER_H;
        } else {
          const cardsTop = stageH * 0.292;

          const cardsBot = stageH * 0.82;
          const cardsCenter = (cardsTop + cardsBot) / 2;
          const visCenter = HEADER_H + (viewH - HEADER_H) / 2;
          pinTop = Math.round(visCenter - cardsCenter);
          pinTop = Math.max(pinTop, Math.round(HEADER_H + 16 - cardsTop));
          pinTop = Math.max(viewH - stageH, Math.min(HEADER_H, pinTop));
        }


        const pinScrollSpan = 720;
        const trackH = stageH + pinScrollSpan;

        setSupportDims((prev) =>
          prev.isDesktop === isDesktop &&
            prev.stageH === stageH &&
            prev.trackH === trackH &&
            prev.pinTop === pinTop
            ? prev
            : { isDesktop, stageH, trackH, pinTop }
        );

        if (!isDesktop) {
          setSupportPin('before');
          targetSupportRef.current = 1;
          currentSupportRef.current = 1;
          setSupportProgress(1);
        } else {
          const rect = supportTrackRef.current.getBoundingClientRect();
          const pinScrollable = Math.max(1, trackH - stageH);

          if (rect.top > pinTop) {
            setSupportPin('before');
          } else if (rect.bottom >= pinTop + stageH) {
            setSupportPin('fixed');
          } else {
            setSupportPin('after');
          }

          const entryLead = 40;
          const totalRange = entryLead + pinScrollable;
          const rawScrolled = entryLead - (rect.top - pinTop);
          const nextProg = Math.min(1, Math.max(0, rawScrolled / totalRange));

          if (Math.abs(targetSupportRef.current - nextProg) > 0.001) {
            targetSupportRef.current = nextProg;
            startRaf();
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const stepTool = (delta) => {
    const next = Math.max(0, Math.min(FREE_TOOLS.length - 1, Math.round(targetToolRef.current + delta)));
    targetToolRef.current = next;
    // Gently nudge scroll position if pinned, or animate directly
    setToolProgress((prev) => prev + (next - prev) * 0.2);
  };

  const getPinStyle = (pinState) => {
    if (pinState === 'fixed') {
      return {
        position: 'fixed',
        top: '70px',
        left: 0,
        right: 0,
        height: 'calc(100vh - 70px)',
        zIndex: 20,
      };
    }
    if (pinState === 'after') {
      return {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: 'calc(100vh - 70px)',
        zIndex: 10,
      };
    }
    return {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 'calc(100vh - 70px)',
      zIndex: 10,
    };
  };

  const getSupportPinStyle = (pinState) => {
    if (!supportDims.isDesktop) {
      return { position: 'relative', height: 'auto', zIndex: 10 };
    }
    const h = `${supportDims.stageH}px`;
    if (pinState === 'fixed') {
      return {
        position: 'fixed',
        top: `${supportDims.pinTop}px`,
        left: 0,
        right: 0,
        height: h,
        zIndex: 20,
      };
    }
    if (pinState === 'after') {
      return {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: h,
        zIndex: 10,
      };
    }
    return {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: h,
      zIndex: 10,
    };
  };

  return (
    <div className="w-full bg-white text-[#003366] font-body antialiased selection:bg-[#f3e9e3] selection:text-[#003366]">
      {/* ── MOBILE VIEW (< md) ──────────────────────────────────────────────── */}
      <div className="md:hidden pt-[68px]">
        {/* 1. Mobile Hero */}
        <section className="bg-[#F8EDE4] px-5 pt-10 pb-9">
          <h1
            className="font-head font-bold text-[#003366] text-[30px] leading-[1.18] m-0"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Turn Panic Into Pages, One Journal at a Time.
          </h1>
          <p className="mt-3 text-[13.5px] leading-[1.58] text-[#5B6472] m-0">
            A gentle space to learn about anxiety, understand your inner world, and access tools that help.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <a
              href="#understanding-mobile"
              onClick={(e) => jump(e, 'understanding-mobile')}
              className="w-full h-[46px] rounded-full bg-[#003366] !text-white text-white text-[13.5px] font-semibold flex items-center justify-center no-underline"
            >
              Learn About Anxiety
            </a>
            <a
              href="#free-tools-mobile"
              onClick={(e) => jump(e, 'free-tools-mobile')}
              className="w-full h-[46px] rounded-full border border-[#003366] bg-white text-[#003366] text-[13.5px] font-semibold flex items-center justify-center no-underline"
            >
              Try Free Tools
            </a>
          </div>
        </section>

        {/* 2. Understanding Anxiety (Peeking Carousel) */}
        <section id="understanding-mobile" className="bg-white py-10">
          <h2
            className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] text-center m-0 mb-6 px-5"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Understanding Anxiety
          </h2>
          <div className="pl-5">
            <Carousel label="Understanding Anxiety cards" cols={1}>
              {UNDERSTANDING_CARDS.map((card) => (
                <article
                  key={card.title}
                  className="rounded-[20px] border border-[#E6DCD4] bg-white overflow-hidden flex flex-col"
                >
                  <div className="w-full aspect-[4/3.1] bg-[#F4E6DA] overflow-hidden">
                    <img src={card.img} alt={card.title} className="w-full h-full object-cover block" loading="lazy" />
                  </div>
                  <div className="p-4">
                    <h3
                      className="font-head font-bold text-[#003366] text-[18px] leading-[1.25] m-0"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#5B6472] m-0">{card.text}</p>
                  </div>
                </article>
              ))}
            </Carousel>
          </div>
        </section>

        {/* 3. How journaling helps (Overlay Photo Carousel) */}
        <section className="bg-[#F8EDE4] py-10" aria-label="How journaling helps">
          <h2
            className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] text-center m-0 mb-6 px-5"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            How journaling helps
          </h2>
          <div className="pl-5">
            <Carousel label="How journaling helps" cols={1}>
              {MARQUEE_CARDS.slice(0, 6).map((item) => (
                <div
                  key={item.title}
                  className="relative aspect-[4/3.6] rounded-[20px] overflow-hidden bg-[#003366]"
                >
                  <img
                    src={item.img}
                    alt={item.title}
                    className="absolute inset-0 w-full h-full object-cover block"
                    loading="lazy"
                  />
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(0,51,102,0) 48%, rgba(0,51,102,0.88) 100%)',
                    }}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-4">
                    <span
                      className="block font-head font-bold text-white text-[18px] leading-[1.22]"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {item.title}
                    </span>
                  </div>
                </div>
              ))}
            </Carousel>
          </div>
        </section>

        {/* 4. Free tools */}
        <section id="free-tools-mobile" className="bg-white py-10">
          <div className="px-5 text-center mb-6">
            <h2
              className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Free tools
            </h2>
            <p className="mt-2.5 text-[13px] leading-[1.55] text-[#5B6472] m-0">
              You do not need to buy anything to begin. These tools are here to help you check in with yourself.
            </p>
          </div>
          <div className="pl-5">
            <Carousel label="Free tools carousel" cols={1}>
              {FREE_TOOLS.map((tool, i) => (
                <div key={tool.title} className="rounded-[20px] bg-[#F8EDE4] p-5 flex flex-col justify-between">
                  <div>
                    <h3
                      className="font-head font-bold text-[#003366] text-[19px] leading-[1.25] m-0"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {tool.title}
                    </h3>
                    <p className="mt-2 text-[13px] leading-[1.55] text-[#5B6472] m-0">{tool.subtitle}</p>
                  </div>
                  <Link
                    href={tool.href}
                    className="mt-4 w-full h-[44px] rounded-full bg-[#003366] !text-white text-white text-[13.5px] font-semibold flex items-center justify-center no-underline"
                  >
                    {i === 0 ? 'Take the test' : 'Try this tool'}
                  </Link>
                </div>
              ))}
            </Carousel>
          </div>
        </section>

        {/* 5. Start Your Journaling Journey Today */}
        <section className="bg-[#F8EDE4] px-5 py-10">
          <h2
            className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] m-0"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Start Your Journaling Journey Today
          </h2>
          <p className="mt-2.5 text-[13px] leading-[1.58] text-[#5B6472] m-0">
            If free tools feel helpful and you are looking for deeper, consistent support, guided journals can help.
          </p>
          <div className="mt-5 w-full aspect-[4/3.6] rounded-[20px] overflow-hidden bg-white">
            <img
              src={UI_IMG + 'journal-cover.png'}
              alt="Anxiety Management Journal cover"
              className="w-full h-full object-cover block"
              loading="lazy"
            />
          </div>
          <Link
            href="/shop"
            className="mt-4 w-full h-[46px] rounded-full bg-[#003366] !text-white text-white text-[13.5px] font-semibold flex items-center justify-center no-underline"
          >
            Explore Journals
          </Link>
          <p className="mt-3 text-[11.5px] leading-[1.55] text-[#5B6472] m-0">
            Support emotional awareness · Reduce overwhelm · Build a regular journaling habit
          </p>
        </section>

        {/* 6. Need more personalised support? */}
        <section className="bg-white py-10">
          <div className="px-5 text-center mb-6">
            <h2
              className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Need more personalised support?
            </h2>
            <p className="mt-2.5 text-[13px] leading-[1.55] text-[#5B6472] m-0">
              Some people benefit from more customised guidance and ongoing support.
            </p>
          </div>
          <div className="pl-5">
            <Carousel label="Personalised support cards" cols={1}>
              {SUPPORT_CARDS.map((card) => (
                <article
                  key={card.title}
                  className="rounded-[20px] border border-[#E6DCD4] bg-white overflow-hidden flex flex-col"
                >
                  <div className="w-full aspect-[4/3] bg-[#F4E6DA] overflow-hidden">
                    <img src={card.img} alt={card.title} className="w-full h-full object-cover block" loading="lazy" />
                  </div>
                  <div className="p-4">
                    <h3
                      className="font-head font-bold text-[#003366] text-[18px] leading-[1.25] m-0"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#5B6472] m-0">{card.text}</p>
                  </div>
                </article>
              ))}
            </Carousel>
          </div>
          <div className="px-5 mt-5">
            <Link
              href="/therapy"
              className="w-full h-[46px] rounded-full bg-[#003366] !text-white text-white text-[13.5px] font-semibold flex items-center justify-center no-underline"
            >
              Find a Therapist
            </Link>
          </div>
        </section>

        {/* 7. Closing Navy Quote Band */}
        <section className="bg-[#003366] px-5 py-10">
          <p
            className="font-head font-bold text-white text-[22px] leading-[1.35] m-0"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            You don&rsquo;t have to understand everything today. You don&rsquo;t have to heal all at once.
          </p>
        </section>
      </div>

      {/* ── DESKTOP & TABLET VIEW (md+) ─────────────────────────────────────── */}
      <div className="hidden md:block">
      {/* ─────────────────────────────────────────────────────────────
          1. Hero Section ("Turn Panic Into Pages, One Journal At A Time.")
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-[#d9d9d9] min-h-[540px] md:min-h-[680px] lg:min-h-[720px] pt-[70px] flex items-center">
        <div className="max-w-[90%] w-full mx-auto px-6 sm:px-10 md:px-10 py-16 md:py-24">
          <h1
            className="font-head font-bold text-[#003366] text-[clamp(34px,4.2vw,60px)] leading-[1.28] capitalize max-w-[740px] mb-6"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Turn Panic Into Pages,
            <br />
            One Journal At A Time.
          </h1>
          <p className="font-body text-[#003366] text-sm sm:text-base md:text-[18px] leading-relaxed max-w-[900px] mb-10">
            A gentle space to learn about anxiety, understand your inner world, and access tools that support
            <br className="hidden md:inline" /> your mental well-being at your own pace.
          </p>
          <div className="flex flex-wrap items-center gap-5 sm:gap-12">
            <a
              href="#understanding"
              onClick={(e) => jump(e, 'understanding')}
              className="bg-white hover:bg-gray-50 text-[#003366] font-body text-xs sm:text-sm font-medium px-8 h-[48px] rounded-full inline-flex items-center justify-center shadow-sm transition-all no-underline"
            >
              Learn About Anxiety
            </a>
            <a
              href="#free-tools"
              onClick={(e) => jump(e, 'free-tools')}
              className="bg-white hover:bg-gray-50 text-[#003366] font-body text-xs sm:text-sm font-medium px-10 h-[48px] rounded-full inline-flex items-center justify-center shadow-sm transition-all no-underline"
            >
              Try Free Tools
            </a>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          2. Section 2: "Understanding Anxiety" (Staggered 3-Card Layout)
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white py-12 sm:py-16 md:py-20" id="understanding">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          {/* Mobile Heading */}
          <h2
            className="md:hidden font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.28] capitalize mb-8"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Understanding Anxiety
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-5 items-start">
            {/* Card 1: Top-Left */}
            <article className="relative w-full aspect-[379/372] overflow-hidden shadow-sm group">
              <img
                src={UNDERSTANDING_CARDS[0].img}
                alt={UNDERSTANDING_CARDS[0].title}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-black/55" />
              <div className="relative z-10 h-full p-6 sm:p-8 flex flex-col justify-between text-white">
                <div>
                  <h3
                    className="font-head font-bold !text-white text-white text-xl sm:text-2xl mb-3"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    {UNDERSTANDING_CARDS[0].title}
                  </h3>
                  <p className="font-body text-white/90 text-xs sm:text-sm leading-relaxed max-w-[280px] mb-0">
                    {UNDERSTANDING_CARDS[0].text}
                  </p>
                </div>
                <Link
                  href="/blog"
                  className="self-end text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:underline no-underline"
                >
                  View More <span aria-hidden="true">⟶</span>
                </Link>
              </div>
            </article>

            {/* Card 2: Middle-Center (Stepped down) */}
            <article className="relative w-full aspect-[379/372] overflow-hidden shadow-sm group md:mt-[115px]">
              <img
                src={UNDERSTANDING_CARDS[1].img}
                alt={UNDERSTANDING_CARDS[1].title}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-black/55" />
              <div className="relative z-10 h-full p-6 sm:p-8 flex flex-col justify-between text-white">
                <div>
                  <h3
                    className="font-head font-bold !text-white text-white text-xl sm:text-2xl mb-3"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    {UNDERSTANDING_CARDS[1].title}
                  </h3>
                  <p className="font-body text-white/90 text-xs sm:text-sm leading-relaxed max-w-[280px] mb-0">
                    {UNDERSTANDING_CARDS[1].text}
                  </p>
                </div>
                <Link
                  href="/blog"
                  className="self-end text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:underline no-underline"
                >
                  View More <span aria-hidden="true">⟶</span>
                </Link>
              </div>
            </article>

            {/* Column 3: Desktop Heading on top + Card 3 stepped down */}
            <div className="flex flex-col">
              <h2
                className="hidden md:block font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.25] capitalize mb-[105px] pl-4"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Understanding
                <br />
                Anxiety
              </h2>

              <article className="relative w-full aspect-[379/372] overflow-hidden shadow-sm group">
                <img
                  src={UNDERSTANDING_CARDS[2].img}
                  alt={UNDERSTANDING_CARDS[2].title}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/55" />
                <div className="relative z-10 h-full p-6 sm:p-8 flex flex-col justify-between text-white">
                  <div>
                    <h3
                      className="font-head font-bold !text-white text-white text-xl sm:text-2xl mb-3"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {UNDERSTANDING_CARDS[2].title}
                    </h3>
                    <p className="font-body text-white/90 text-xs sm:text-sm leading-relaxed max-w-[280px] mb-0">
                      {UNDERSTANDING_CARDS[2].text}
                    </p>
                  </div>
                  <Link
                    href="/blog"
                    className="self-end text-white text-xs sm:text-sm font-medium inline-flex items-center gap-2 hover:underline no-underline"
                  >
                    View More <span aria-hidden="true">⟶</span>
                  </Link>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. Section 3: Continuous 9-Card Sliding Strip ("How Journaling Helps")
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white py-8 sm:py-12 overflow-hidden" aria-label="How journaling helps">
        <div className="relative w-full overflow-hidden">
          <div className="jh-marquee-track flex items-start gap-2.5">
            {[...MARQUEE_CARDS, ...MARQUEE_CARDS].map((item, idx) => {
              const isOdd = idx % 2 === 1;
              return (
                <div
                  key={`${item.title}-${idx}`}
                  className={`relative w-[240px] sm:w-[286px] aspect-[286/229] shrink-0 overflow-hidden shadow-sm ${isOdd ? 'mt-5' : 'mt-0'
                    }`}
                >
                  <img
                    src={item.img}
                    alt={item.title}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 px-6">
                    <span
                      className="block font-head font-bold text-[#003366] text-lg sm:text-[22px] leading-[1.28] capitalize drop-shadow-[0_1px_2px_rgba(255,255,255,0.45)]"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {item.title}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. Section 4: "FREE TOOLS" (Fixed Scroll-Pinned Stacked Carousel)
         ───────────────────────────────────────────────────────────── */}
      <section
        ref={freeToolsTrackRef}
        id="free-tools"
        className="relative w-full h-[300vh]"
      >
        <div
          style={getPinStyle(freePin)}
          className="w-full flex items-center bg-white overflow-hidden"
        >
          <div className="max-w-[90%] w-full mx-auto px-6 sm:px-10 md:px-10 py-12">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,534px)_minmax(0,515px)] justify-between items-center gap-12 lg:gap-16">
              {/* Left: Rolling Drum Stacked Card Carousel */}
              <div className="relative w-full max-w-[534px] h-[380px] sm:h-[481px] mx-auto lg:mx-0 select-none">
                {FREE_TOOLS.map((tool, i) => {
                  const N = FREE_TOOLS.length;
                  let rawDiff = (i - toolProgress) % N;
                  if (rawDiff > N / 2) rawDiff -= N;
                  if (rawDiff < -N / 2) rawDiff += N;

                  const absDiff = Math.abs(rawDiff);
                  // Circular drum vertical position:
                  // rawDiff = -1 -> -54px (top backing slot, top: 0px)
                  // rawDiff =  0 ->   0px (center active slot, top: 54px)
                  // rawDiff = +1 -> +66px (bottom backing slot, top: 120px)
                  // |rawDiff| > 1 -> rolls smoothly around the back of the drum
                  const angle = (Math.max(-2, Math.min(2, rawDiff)) / 2) * Math.PI;
                  const sinVal = Math.sin(angle);
                  const translateY = sinVal < 0 ? sinVal * 54 : sinVal * 66;

                  // Width scale: 1.0 at center (0), 0.892 (exact 5.4% left/right inset) at |diff|=1, 0.80 behind
                  const scaleX =
                    absDiff <= 1
                      ? 1 - absDiff * 0.108
                      : Math.max(0.8, 0.892 - (absDiff - 1) * 0.09);
                  const scaleY =
                    absDiff <= 1
                      ? 1
                      : Math.max(0.86, 1 - (absDiff - 1) * 0.14);

                  // Smooth shade interpolation: #d9d9d9 (217) at center -> #c0c0c0 (192) at top/bottom
                  const shade = Math.round(217 - Math.min(1, absDiff) * 25);
                  const bgColor = `rgb(${shade}, ${shade}, ${shade})`;

                  const zIndex = Math.round(40 - absDiff * 15);
                  const cardOpacity = absDiff > 1.35 ? Math.max(0, 1 - (absDiff - 1.35) * 2.5) : 1;
                  const textOpacity = absDiff < 0.85 ? Math.max(0, 1 - absDiff * 1.15) : 0;
                  const isFront = absDiff < 0.45;

                  return (
                    <div
                      key={tool.title}
                      onClick={() => {
                        if (!isFront) {
                          stepTool(rawDiff > 0 ? 1 : -1);
                        }
                      }}
                      style={{
                        transform: `translate3d(0, ${translateY}px, 0) scale(${scaleX}, ${scaleY})`,
                        backgroundColor: bgColor,
                        zIndex,
                        opacity: cardOpacity,
                        transformOrigin: 'center center',
                        willChange: 'transform, background-color, opacity',
                      }}
                      className={`absolute left-0 right-0 top-[42px] sm:top-[54px] h-[296px] sm:h-[361px] p-7 sm:px-9 sm:pb-8 flex flex-col justify-end ${isFront
                        ? 'shadow-[0_10px_28px_rgba(0,0,0,0.08)] cursor-pointer'
                        : 'cursor-pointer'
                        }`}
                    >
                      <Link
                        href={tool.href}
                        onClick={(e) => {
                          if (!isFront) e.preventDefault();
                        }}
                        style={{
                          opacity: textOpacity,
                          transform: `translateY(${rawDiff * 10}px)`,
                        }}
                        className="block no-underline transition-none"
                      >
                        <h3
                          className="font-head font-bold text-[#003366] text-xl sm:text-[24px] mb-1.5"
                          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                        >
                          {tool.title}
                        </h3>
                        <p className="font-body text-[#003366] text-xs sm:text-sm leading-relaxed mb-0">
                          {tool.subtitle}
                        </p>
                      </Link>
                    </div>
                  );
                })}
              </div>

              {/* Right: FREE TOOLS Heading & Copy */}
              <div className="max-w-[515px]">
                <h2
                  className="font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.25] uppercase mb-5"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  FREE TOOLS
                </h2>
                <p className="font-body text-[#003366] text-sm sm:text-base md:text-[18px] leading-relaxed mb-0">
                  You don’t need to buy anything to begin.
                  <br />
                  These tools are here to help you check in with yourself gently and privately.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. Section 5: "Start Your Journaling Journey Today"
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white py-12 sm:py-16">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_282px_486px] gap-4 lg:gap-2.5 items-end">
            {/* Left Text + Button */}
            <div className="lg:col-start-1 lg:col-end-3 lg:row-start-1 self-start pt-2 lg:pt-8 max-w-[560px] z-10 mb-6 lg:mb-0">
              <h2
                className="font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.28] capitalize mb-5"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Start Your Journaling
                <br />
                Journey Today
              </h2>
              <p className="font-body text-[#003366] text-sm sm:text-base md:text-[17px] leading-relaxed mb-8 max-w-[510px]">
                If free tools feel helpful and you’re looking for deeper, consistent support, guided journaling can offer a steady framework.
              </p>
              <Link
                href="/shop"
                className="bg-[#eae9e9] hover:bg-[#dcdcdc] text-[#003366] font-body text-xs sm:text-sm font-medium px-8 h-[46px] rounded-full inline-flex items-center justify-center transition-all no-underline"
              >
                Explore Journals
              </Link>
            </div>

            {/* Middle Bottom Image: Open Journal Page */}
            <div className="lg:col-start-2 lg:row-start-1 self-end w-full max-w-[282px] aspect-[282/241] overflow-hidden shadow-sm">
              <img
                src={UI_IMG + 'journal-open.png'}
                alt="Open Anxiety Management Journal prompt page"
                className="w-full h-full object-cover"
              />
            </div>

            {/* Right Tall Image: Journal Cover */}
            <div className="lg:col-start-3 lg:row-start-1 w-full max-w-[486px] aspect-[486/559] overflow-hidden shadow-sm">
              <img
                src={UI_IMG + 'journal-cover.png'}
                alt="Anxiety Management Journal cover"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          6. Section 6: Continuous Navy Marquee Ribbon
         ───────────────────────────────────────────────────────────── */}
      <div className="w-full bg-[#003366] h-[66px] sm:h-[75px] overflow-hidden flex items-center my-6 sm:my-10">
        <div className="jh-ribbon-track flex items-center whitespace-nowrap">
          {[...RIBBON_ITEMS, ...RIBBON_ITEMS, ...RIBBON_ITEMS, ...RIBBON_ITEMS].map((text, i) => (
            <span
              key={`${text}-${i}`}
              className="inline-flex items-center text-white font-body font-medium text-base sm:text-xl md:text-[22px]"
            >
              <span className="px-6 sm:px-8">{text}</span>
              <span className="text-white/80 font-bold">.</span>
            </span>
          ))}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          7. Section 7: "Need More Personalised Support?" (1440:971 Figma canvas, sticky only on cards band)
         ───────────────────────────────────────────────────────────── */}
      <section
        ref={supportTrackRef}
        style={{ height: supportDims.isDesktop ? `${supportDims.trackH}px` : 'auto' }}
        className="relative w-full bg-white mt-6 sm:mt-8 mb-8 sm:mb-12"
      >
        <div
          style={{
            ...getSupportPinStyle(supportPin),
            backgroundImage: `url('${UI_IMG}support-bg.png')`,
          }}
          className="w-full bg-cover bg-center overflow-hidden py-12 sm:py-14 lg:py-0"

        >
          <div className="relative z-10 max-w-[90%] mx-auto px-6 sm:px-10 lg:max-w-none lg:w-full lg:px-0 h-full">
            {/* Heading (Figma: left 9.2%, top 5.6%) */}
            <h2
              className="lg:absolute lg:left-[9.2%] lg:top-[5.6%] font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.28] capitalize max-w-[515px] mb-8 lg:mb-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Need More
              <br />
              Personalised Support?
            </h2>

            {/* 3 Cards at exact Figma sizes & positions, pinned on screen while revealing */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:block">
              {SUPPORT_CARDS.map((card) => {
                const [rStart, rEnd] = card.range;
                const rawP = supportDims.isDesktop
                  ? Math.min(1, Math.max(0, (supportProgress - rStart) / (rEnd - rStart)))
                  : 1;
                const ease = 1 - Math.pow(1 - rawP, 3);
                const ty = supportDims.isDesktop ? (1 - ease) * card.enterY : 0;
                const sc = supportDims.isDesktop ? 0.96 + ease * 0.04 : 1;

                return (
                  <article
                    key={card.title}
                    style={{
                      opacity: ease,
                      transform: supportDims.isDesktop
                        ? `translate3d(0, ${ty.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`
                        : 'none',
                      willChange: 'transform, opacity',
                      pointerEvents: ease > 0.15 ? 'auto' : 'none',
                    }}
                    className={`lg:absolute ${card.posClass} lg:w-[29.4%] bg-[#e1c2a0]/95 rounded-[12px] shadow-[0_8px_28px_rgba(0,0,0,0.20)] p-3.5 sm:p-4 flex items-center gap-3.5 sm:gap-4`}
                  >
                    <img
                      src={card.img}
                      alt={card.title}
                      className="w-[41%] aspect-[179/169] object-cover rounded-[10px] shrink-0"
                    />
                    <div>
                      <h3
                        className="font-head font-bold text-[#003366] text-base sm:text-lg xl:text-[21px] leading-snug mb-1.5"
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                      >
                        {card.title}
                      </h3>
                      <p className="font-body text-[#003366] text-xs xl:text-[13px] leading-relaxed mb-0">
                        {card.text}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Bottom-Right Text & CTA Block (Figma: left 70%, top 71.7%) */}
            <div className="mt-10 lg:mt-0 lg:absolute lg:left-[70%] lg:top-[71.7%] lg:w-[320px] flex flex-col items-start gap-3.5">
              <p className="font-body text-[#003366] text-xs sm:text-[15px] leading-relaxed mb-1">
                Some people benefit from more customised guidance and ongoing support.
              </p>
              <Link
                href="/therapy"
                className="w-[220px] sm:w-[235px] h-[40px] rounded-full bg-[#003366] hover:bg-[#002244] text-white font-body text-xs sm:text-[13px] font-medium flex items-center justify-center shadow-sm transition-all no-underline"
              >
                Explore Support Plans
              </Link>
              <Link
                href="/contact"
                className="w-[220px] sm:w-[235px] h-[40px] rounded-full bg-[#003366] hover:bg-[#002244] text-white font-body text-xs sm:text-[13px] font-medium flex items-center justify-center shadow-sm transition-all no-underline"
              >
                Talk to Us
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          8. Section 8: Closing Quote
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white py-14 sm:py-20 text-center">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <p className="font-body italic font-medium text-[#003366] text-lg sm:text-2xl md:text-[28px] leading-[1.6] max-w-[980px] mx-auto mb-0">
            You Don’t Have To Understand Everything Today.
            <br />
            You Don’t Have To Heal All At Once.
            <br />
            <br />
            Learning, Noticing, And Writing
            <br />
            That’s Already A Meaningful Beginning.
          </p>
        </div>
      </section>
      </div>

      <style jsx>{`
        @keyframes jhMarquee {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }
        .jh-marquee-track {
          width: max-content;
          animation: jhMarquee 36s linear infinite;
        }
        .jh-marquee-track:hover {
          animation-play-state: paused;
        }
        .jh-ribbon-track {
          width: max-content;
          animation: jhMarquee 28s linear infinite;
        }
        @keyframes fadeIn {
          from {
            opacity: 0.4;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.35s ease-out;
        }
      `}</style>
    </div>
  );
}

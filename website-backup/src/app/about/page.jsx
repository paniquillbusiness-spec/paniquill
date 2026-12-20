'use client';
import Link from 'next/link';
import Carousel from '../../components/Carousel';

const MOBILE_TEAM = [
  { name: 'Roshini', img: '/images/about/roshini-clean.jpg', pos: 'object-[center_40%]' },
  { name: 'Keethai', img: '/images/about/keethai-upload.jpg', pos: 'object-center' },
  { name: 'Ashima', img: '/images/about/ashima-upload.jpg', pos: 'object-center' },
];

const PILLARS = [
  {
    title: 'Reflect',
    desc: 'Guided journaling tools for self-awareness',
  },
  {
    title: 'Reframe',
    desc: 'CBT-inspired prompts and reflections',
  },
  {
    title: 'Reconnect',
    desc: 'Therapy and AI companions for ongoing support',
  },
];

const APPROACH_TAGS = [
  'Anxiety',
  'Stress',
  'Depression',
  'Anxiety',
  'Stress',
  'Depression',
];

const ROW1_TILES = [
  { type: 'placeholder', id: 'r1-ph1' },
  { type: 'member', id: 'r1-keethai', name: 'Keethai', img: '/images/about/keethai-upload.jpg', pos: 'object-center' },
  { type: 'member', id: 'r1-roshini', name: 'Roshini', img: '/images/about/roshini-clean.jpg', pos: 'object-[center_52%]' },
  { type: 'placeholder', id: 'r1-ph2' },
  { type: 'placeholder', id: 'r1-ph3' },
];

const ROW2_TILES = [
  { type: 'placeholder', id: 'r2-ph1' },
  { type: 'member', id: 'r2-ashima', name: 'Ashima', img: '/images/about/ashima-upload.jpg', pos: 'object-center' },
  { type: 'placeholder', id: 'r2-ph2' },
  { type: 'placeholder', id: 'r2-ph3' },
  { type: 'placeholder', id: 'r2-ph4' },
];

export default function AboutPage() {
  const jump = (e, id) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const renderTile = (tile, idx) => {
    if (tile.type === 'placeholder') {
      return (
        <div
          key={`${tile.id}-${idx}`}
          className="w-[220px] sm:w-[270px] lg:w-[308px] aspect-square bg-[#d9d9d9] shrink-0"
          aria-hidden="true"
        />
      );
    }
    return (
      <div
        key={`${tile.id}-${idx}`}
        className="relative w-[220px] sm:w-[270px] lg:w-[308px] aspect-square shrink-0 overflow-hidden"
      >
        <img
          src={tile.img}
          alt={tile.name}
          className={`w-full h-full object-cover ${tile.pos}`}
        />
        <div className="absolute inset-x-0 bottom-0 h-[56px] sm:h-[64px] bg-black/45 flex items-center justify-center text-center">
          <span className="font-body font-semibold text-white text-lg sm:text-2xl lg:text-[28px] tracking-wide">
            {tile.name}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full bg-white text-[#003366] font-body antialiased selection:bg-[#f8ede4] selection:text-[#003366]">
      {/* ── MOBILE VIEW (< md) ──────────────────────────────────────────────── */}
      <div className="md:hidden pt-[68px]">
        {/* 1. Mobile Hero */}
        <section className="bg-[#F8EDE4] px-5 pt-10 pb-8">
          <h1
            className="font-head font-bold text-[#003366] text-[30px] leading-[1.18] m-0"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Turning Panic into Pages, and Pages into Peace
          </h1>
          <p className="mt-3 text-[13.5px] leading-[1.58] text-[#5B6472] m-0">
            Paniquill blends gentle technology, human understanding, and mindful journaling to help you slow down, reflect, and breathe a little easier.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-4">
            <div>
              <span
                className="block font-head font-bold text-[#003366] text-[24px] leading-tight"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                80+
              </span>
              <span className="text-[11.5px] text-[#5B6472]">Real life experience</span>
            </div>
            <div>
              <span
                className="block font-head font-bold text-[#003366] text-[24px] leading-tight"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Stories
              </span>
              <span className="text-[11.5px] text-[#5B6472]">inspiring stories</span>
            </div>
          </div>

          <Link
            href="/therapy"
            className="mt-5 w-full h-[46px] rounded-full bg-[#003366] !text-white text-white text-[13.5px] font-semibold flex items-center justify-center no-underline"
          >
            Explore therapy
          </Link>

          <div className="mt-5 flex flex-col gap-3.5">
            <div className="w-full aspect-[16/10] rounded-[20px] overflow-hidden bg-white">
              <img
                src="/images/about/hero-top.webp"
                alt="Paniquill workshop session"
                className="w-full h-full object-cover block"
              />
            </div>
            <div className="w-full aspect-[16/10] rounded-[20px] overflow-hidden bg-white">
              <img
                src="/images/about/hero-bottom.webp"
                alt="Paniquill community gathering"
                className="w-full h-full object-cover block"
              />
            </div>
          </div>
        </section>

        {/* 2. Our Story */}
        <section id="story-mobile" className="bg-white px-5 py-10">
          <h2
            className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] m-0"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Our Story
          </h2>
          <p className="mt-3 text-[13.5px] leading-[1.6] text-[#5B6472] m-0">
            Paniquill began as a heartfelt attempt to make anxiety management feel gentler, more personal, and more human. It is more than just journaling, it is about slowing down and reconnecting with yourself.
          </p>
          <div className="mt-5 w-full aspect-[4/4.2] rounded-[20px] overflow-hidden bg-[#F4E6DA]">
            <img
              src="/images/about/story.webp"
              alt="Founder holding the Paniquill Anxiety Management Journal"
              className="w-full h-full object-cover object-[center_58%] block"
              loading="lazy"
            />
          </div>
          <p className="mt-5 text-[13.5px] leading-[1.62] text-[#5B6472] m-0">
            Through guided prompts and mindful exercises, Paniquill helps you: understand your emotional triggers, build self-awareness and acceptance, and track your moods and patterns.
          </p>
          <p className="mt-3.5 text-[13.5px] leading-[1.62] text-[#5B6472] m-0">
            In a world where millions silently struggle with stress and anxiety, Paniquill aims to be your safe space where you can turn panic into pages, and reflection into peace.
          </p>
        </section>

        {/* 3. Mission */}
        <section className="bg-[#F8EDE4] px-5 py-10">
          <h2
            className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] m-0"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Mission
          </h2>
          <p className="mt-3 text-[13.5px] leading-[1.62] text-[#5B6472] m-0">
            At Paniquill, our mission is to provide a structured and supportive journaling experience that empowers individuals to build lasting habits of mindfulness, reflection, and emotional resilience.
          </p>
        </section>

        {/* 4. Our Approach */}
        <section className="bg-white py-10">
          <div className="px-5 text-center mb-5">
            <h2
              className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Our Approach
            </h2>
            <p className="mt-1.5 text-[13px] text-[#5B6472] m-0">Science Meets Soul</p>
          </div>
          <div className="px-5">
            <div className="w-full aspect-[4/3.6] rounded-[20px] overflow-hidden bg-[#1e293b]">
              <img
                src="/images/about/approach.webp"
                alt="Silhouette profile representing mindful clarity"
                className="w-full h-full object-cover block"
                loading="lazy"
              />
            </div>
          </div>
          <div className="pl-5 mt-4">
            <Carousel label="Our Approach pillars" cols={1}>
              {PILLARS.map((p) => (
                <div key={p.title} className="rounded-[20px] bg-[#F8EDE4] p-5">
                  <h3
                    className="font-head font-bold text-[#003366] text-[20px] leading-[1.2] m-0"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    {p.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-[1.55] text-[#5B6472] m-0">{p.desc}</p>
                </div>
              ))}
            </Carousel>
          </div>
        </section>

        {/* 5. Our Therapists */}
        <section className="bg-[#F8EDE4] py-10">
          <div className="px-5 text-center mb-6">
            <h2
              className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Our Therapists
            </h2>
            <p className="mt-1.5 text-[13px] text-[#5B6472] m-0">
              The minds and hearts behind Paniquill
            </p>
          </div>
          <div className="pl-5">
            <Carousel label="Our Therapists" cols={1}>
              {MOBILE_TEAM.map((m) => (
                <div key={m.name} className="flex flex-col">
                  <div className="w-full aspect-[4/4.2] rounded-[20px] overflow-hidden bg-white">
                    <img
                      src={m.img}
                      alt={m.name}
                      className={`w-full h-full object-cover ${m.pos} block`}
                      loading="lazy"
                    />
                  </div>
                  <span
                    className="mt-2.5 font-head font-bold text-[#003366] text-[18px] leading-tight"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    {m.name}
                  </span>
                </div>
              ))}
            </Carousel>
          </div>
          <div className="px-5 mt-5">
            <Link
              href="/contact?topic=collaboration"
              className="w-full h-[46px] rounded-full border border-[#003366] bg-white text-[#003366] text-[13.5px] font-semibold flex items-center justify-center no-underline"
            >
              Join as a Therapist
            </Link>
          </div>
        </section>

        {/* 6. Begin your calm journey today */}
        <section className="relative w-full min-h-[290px] flex flex-col justify-center overflow-hidden bg-[#003366] px-5 py-10">
          <div
            className="absolute inset-0 bg-cover bg-center pointer-events-none"
            style={{ backgroundImage: "url('/images/about/cta.webp')" }}
          />
          <div className="absolute inset-0 bg-[#003366]/65 pointer-events-none" />
          <div className="relative z-10">
            <h2
              className="font-head font-bold !text-white text-white text-[28px] leading-[1.18] m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Begin your calm
              <br />
              journey today
            </h2>
            <div className="mt-5 flex flex-col gap-3">
              <Link
                href="/journal-hub"
                className="w-full h-[46px] rounded-full bg-[#003366] !text-white text-white text-[13.5px] font-semibold flex items-center justify-center no-underline"
              >
                Start Journaling
              </Link>
              <Link
                href="/therapy"
                className="w-full h-[46px] rounded-full bg-white text-[#003366] text-[13.5px] font-semibold flex items-center justify-center no-underline"
              >
                Book a Therapy Session
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* ── DESKTOP & TABLET VIEW (md+) ─────────────────────────────────────── */}
      <div className="hidden md:block">
      {/* ─────────────────────────────────────────────────────────────
          1. Hero Section ("Turning Panic Into Pages, And Pages Into Peace")
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white pt-[80px] pb-12 sm:pb-16 px-4 sm:px-[24px]">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 lg:h-[728px]">
          {/* Left Peach Hero Card (exact 1440w Figma coordinates: pl-68px, pt-170px, pb-38px) */}
          <div className="bg-[#f8ede4] rounded-[6px] px-7 sm:px-12 lg:pl-[68px] lg:pr-10 pt-12 sm:pt-20 lg:pt-[170px] pb-8 lg:pb-[38px] flex flex-col justify-between h-full">
            <div>
              <h1
                className="font-head font-bold text-[#003366] text-[30px] sm:text-[38px] lg:text-[45px] leading-[1.32] capitalize mb-6 sm:whitespace-nowrap"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Turning Panic Into Pages,
                <br />
                And Pages Into Peace
              </h1>
              <p className="font-body text-[#003366] text-sm sm:text-base lg:text-[17px] leading-[1.6] max-w-[520px] mb-8">
                Paniquill blends gentle technology, human understanding,
                <br className="hidden sm:inline" /> and mindful journaling to help you slow down, reflect,
                <br className="hidden sm:inline" /> and breathe a little easier.
              </p>
              <Link
                href="/therapy"
                className="bg-[#003366] hover:bg-[#002244] text-white font-body text-xs sm:text-[15px] font-medium w-[180px] sm:w-[192px] h-[46px] sm:h-[48px] rounded-full inline-flex items-center justify-center shadow-sm transition-all no-underline"
              >
                Explore Therapy
              </Link>

              {/* Community / 80+ Healing Stories Badge */}
              <div className="mt-10 sm:mt-14">
                <p className="font-body text-[#003366] text-xs font-semibold mb-3">
                  Positive Experiences
                </p>
                <div className="flex items-center gap-4">
                  <div className="flex -space-x-2">
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <span
                        key={idx}
                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#d9d9d9] border border-[#e8dcd2] inline-block"
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-body font-bold text-[#003366] text-xl sm:text-[26px] leading-none">
                      80+
                    </span>
                    <span className="font-body text-[#003366] text-[11px] sm:text-xs leading-tight font-medium">
                      Healing
                      <br />
                      Stories
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Scroll Indicator */}
            <div className="pt-6">
              <a
                href="#story"
                onClick={(e) => jump(e, 'story')}
                className="inline-flex items-center gap-3 text-[#003366] text-xs sm:text-sm font-normal hover:opacity-80 transition-opacity no-underline"
              >
                <svg
                  className="ab-scroll-arrow w-3 h-7 text-[#003366]"
                  viewBox="0 0 12 28"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M6 1V26M6 26L1.5 21.5M6 26L10.5 21.5"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Scroll</span>
              </a>
            </div>
          </div>

          {/* Right Stacked Workshop / Community Photos */}
          <div className="grid grid-rows-2 gap-4 sm:gap-5 h-[440px] sm:h-[540px] lg:h-[728px] min-h-0">
            <div className="w-full h-full min-h-0 overflow-hidden rounded-[6px]">
              <img
                src="/images/about/hero-top.webp"
                alt="Paniquill workshop session"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="w-full h-full min-h-0 overflow-hidden rounded-[6px]">
              <img
                src="/images/about/hero-bottom.webp"
                alt="Paniquill community gathering"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          2. Section 2: "Our Story"
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white py-12 sm:py-16" id="story">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)] gap-8 lg:gap-11 items-center">
            {/* Left Image */}
            <div className="w-full aspect-[600/622] overflow-hidden rounded-[8px] shadow-sm">
              <img
                src="/images/about/story.webp"
                alt="Founder holding the Paniquill Anxiety Management Journal"
                className="w-full h-full object-cover object-[center_64%]"
              />
            </div>

            {/* Right Story Copy (exact 1440w Figma 17.5px/27px typography & line wrapping) */}
            <div className="max-w-[560px]">
              <h2
                className="font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.33] capitalize mb-6"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Our Story
              </h2>
              <p className="font-body text-[#606060] text-sm sm:text-base lg:text-[17.5px] leading-[1.58] mb-5">
                Paniquill began as a heartfelt attempt to make anxiety management feel gentler, more personal, and more human. It&apos;s more than just journaling. It&apos;s about slowing down, reflecting, and finding calm amid chaos.
              </p>
              <p className="font-body text-[#606060] text-sm sm:text-base lg:text-[17.5px] leading-[1.58] mb-2">
                Through guided prompts and mindful exercises, Paniquill helps you:
              </p>
              <ul className="list-disc pl-6 mb-5 space-y-1 font-body text-[#606060] text-sm sm:text-base lg:text-[17.5px] leading-[1.58]">
                <li>Understand your emotional triggers</li>
                <li>Build self-awareness and acceptance</li>
                <li>Track your moods and patterns over time</li>
                <li>Cultivate mindfulness and emotional balance</li>
              </ul>
              <p className="font-body text-[#606060] text-sm sm:text-base lg:text-[17.5px] leading-[1.58] mb-0">
                In a world where millions silently struggle with stress and anxiety, Paniquill aims to be your safe space where you can turn panic into pages, and reflection into healing.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. Section 3: "Mission"
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white py-12 sm:py-16">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <h2
            className="font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.33] capitalize mb-6"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Mission
          </h2>
          <p className="font-body text-[#606060] text-sm sm:text-base lg:text-[18px] leading-[1.6] max-w-[1180px] mb-0">
            At Paniquill, our mission is to provide a structured and supportive journaling experience that empowers individuals to build lasting habits of mindfulness, reflection, and emotional regulation. Through simple yet powerful tools, we aim to help people understand their emotions, manage stress, and cultivate a balanced, mindful life while spreading awareness about the importance of mental health and holistic well-being.
          </p>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. Section 4: "Our Approach"
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white py-12 sm:py-16">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,660px)_minmax(0,1fr)] gap-8 lg:gap-12 items-start">
            {/* Left Image + Bottom Translucent Strip */}
            <div className="relative w-full aspect-[690/596] overflow-hidden shadow-sm">
              <img
                src="/images/about/approach.webp"
                alt="Silhouette profile representing mindful clarity"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-white/35 backdrop-blur-[2px] py-3 sm:py-3.5 overflow-hidden">
                <div className="ab-marquee-track flex items-center whitespace-nowrap">
                  {[...APPROACH_TAGS, ...APPROACH_TAGS, ...APPROACH_TAGS].map((tag, i) => (
                    <span
                      key={`${tag}-${i}`}
                      className="text-white font-body font-semibold text-lg sm:text-2xl md:text-[26px] px-5 sm:px-7 drop-shadow-[0_1px_4px_rgba(0,0,0,0.25)]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Heading + 3 Pillars */}
            <div className="lg:pt-2">
              <h2
                className="font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.28] capitalize mb-2"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Our Approach
              </h2>
              <p className="font-body italic text-[#606060] text-xs sm:text-sm mb-8">
                Science Meets Soul
              </p>

              <ul className="list-none p-0 m-0 space-y-6 sm:space-y-8">
                {PILLARS.map((p) => (
                  <li key={p.title}>
                    <h3 className="font-body font-semibold text-[#003366] text-xl sm:text-2xl md:text-[28px] leading-snug mb-1.5">
                      {p.title}
                    </h3>
                    <p className="font-body text-[#606060] text-sm sm:text-base lg:text-[17px] leading-relaxed mb-0">
                      {p.desc}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. Section 5: "Our Therapists" (Opposite-Direction Infinite Sliders)
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white py-12 sm:py-16 overflow-hidden">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10 mb-10">
          <div className="lg:pl-[6%]">
            <h2
              className="font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.33] capitalize mb-2"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Our Therapists
            </h2>
            <p className="font-body text-[#003366] text-sm sm:text-base mb-0">
              The minds and hearts behind Paniquill
            </p>
          </div>
        </div>

        {/* 2-Row Infinite Opposite-Direction Sliders */}
        <div className="w-full overflow-hidden space-y-6 sm:space-y-9 lg:space-y-[42px]">
          {/* Row 1: Slides continuously Left */}
          <div className="w-full overflow-hidden">
            <div className="ab-wall-left flex items-center gap-6 sm:gap-9 lg:gap-[42px]">
              {[...ROW1_TILES, ...ROW1_TILES].map((tile, idx) => renderTile(tile, idx))}
            </div>
          </div>

          {/* Row 2: Slides continuously Right (Opposite Direction) */}
          <div className="w-full overflow-hidden">
            <div className="ab-wall-right flex items-center gap-6 sm:gap-9 lg:gap-[42px]">
              {[...ROW2_TILES, ...ROW2_TILES].map((tile, idx) => renderTile(tile, idx))}
            </div>
          </div>
        </div>

        {/* Join As A Therapist Button */}
        <div className="flex justify-center mt-10 sm:mt-12">
          <Link
            href="/contact?topic=collaboration"
            className="bg-[#eae9e9] hover:bg-[#dcdcdc] text-[#003366] font-body text-xs sm:text-sm font-medium px-8 h-[44px] rounded-full inline-flex items-center justify-center transition-all no-underline"
          >
            Join As A Therapist
          </Link>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          6. Section 6: "Begin Your Calm Journey Today" Banner
             (mt-12 sm:mt-16 gives the exact same 128px inter-section gap as all sections above)
         ───────────────────────────────────────────────────────────── */}
      <section className="relative w-full min-h-[260px] sm:min-h-[300px] md:h-[320px] mt-12 sm:mt-16 mb-16 sm:mb-28 flex items-center overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: "url('/images/about/cta.webp')",
          }}
        />
        <div className="relative z-10 max-w-[90%] w-full mx-auto px-6 sm:px-10 md:px-10 py-12">
          <h2
            className="font-head font-bold text-[#003366] text-[clamp(28px,3.4vw,48px)] leading-[1.33] capitalize mb-6"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Begin Your Calm Journey Today
          </h2>
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <Link
              href="/journal-hub"
              className="bg-white hover:bg-[#f8ede4] text-[#003366] font-body text-xs sm:text-sm font-medium px-8 h-[44px] rounded-full inline-flex items-center justify-center shadow-sm transition-all no-underline"
            >
              Start Journaling
            </Link>
            <Link
              href="/therapy"
              className="bg-white hover:bg-[#f8ede4] text-[#003366] font-body text-xs sm:text-sm font-medium px-8 h-[44px] rounded-full inline-flex items-center justify-center shadow-sm transition-all no-underline"
            >
              Book A Therapy Session
            </Link>
          </div>
        </div>
      </section>
      </div>

      <style jsx>{`
        @keyframes abMarquee {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-33.333%);
          }
        }
        .ab-marquee-track {
          width: max-content;
          animation: abMarquee 18s linear infinite;
        }
        @keyframes wallSlideLeft {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(calc(-50% - 21px));
          }
        }
        @keyframes wallSlideRight {
          0% {
            transform: translateX(calc(-50% - 21px));
          }
          100% {
            transform: translateX(0);
          }
        }
        .ab-wall-left {
          width: max-content;
          animation: wallSlideLeft 32s linear infinite;
        }
        .ab-wall-right {
          width: max-content;
          animation: wallSlideRight 32s linear infinite;
        }
        .ab-wall-left:hover,
        .ab-wall-right:hover {
          animation-play-state: paused;
        }
        @keyframes scrollArrowDown {
          0%,
          100% {
            transform: translateY(-4px);
            opacity: 0.75;
          }
          50% {
            transform: translateY(6px);
            opacity: 1;
          }
        }
        .ab-scroll-arrow {
          animation: scrollArrowDown 1.6s ease-in-out infinite;
          will-change: transform, opacity;
        }
      `}</style>
    </div>
  );
}

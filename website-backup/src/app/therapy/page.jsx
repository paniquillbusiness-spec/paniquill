'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import PaniquillLoader from '../../components/PaniquillLoader';
import Carousel from '../../components/Carousel';
import { SITE } from '../../lib/site';

const MOBILE_STEPS = [
  {
    num: '01',
    title: 'Tell us how you feel',
    desc: 'Answer a few mindful questions to help our system understand you.',
    img: '/images/therapy/step-1.webp',
  },
  {
    num: '02',
    title: 'Find your match',
    desc: 'We help you find the right expert based on your goals and comfort level.',
    img: '/images/therapy/step-2.webp',
  },
  {
    num: '03',
    title: 'Begin your sessions',
    desc: 'Connect securely and start finding calm one session at a time.',
    img: '/images/therapy/step-3.webp',
  },
];

const MOBILE_TRUST_CARDS = [
  {
    title: 'Certified Experts',
    desc: 'Handpicked therapists specializing in anxiety and more.',
    img: '/images/therapy/trust-1.webp',
  },
  {
    title: 'Safe & Confidential',
    desc: 'Private, end-to-end encrypted sessions always safe.',
    img: '/images/therapy/trust-2.webp',
  },
  {
    title: 'Flexible Online Sessions',
    desc: 'Connect from the comfort and privacy of your home.',
    img: '/images/therapy/trust-3.webp',
  },
  {
    title: 'Holistic Healing',
    desc: 'We blend mindfulness, journaling, and therapy for deep clarity.',
    img: '/images/therapy/trust-4.webp',
  },
];

const FALLBACK_THERAPISTS = [
  {
    id: '1',
    name: 'Dr. Sarah Malik',
    slug: 'dr-sarah-malik',
    credentials: 'Clinical Psychologist, Ph.D.',
    yearsExperience: 8,
    expertise: ['Anxiety', 'Depression', 'CBT'],
    languages: ['English', 'Hindi'],
    sessionMode: 'Online',
    feePaise: 150000,
    sessionMinutes: 50,
    shortBio: 'Specializes in CBT, mindfulness, and evidence-based healing for anxiety disorders and stress management.',
    active: true,
  },
  {
    id: '2',
    name: 'Dr. Aarav Mehta',
    slug: 'dr-aarav-mehta',
    credentials: 'Counseling Psychologist, M.Phil',
    yearsExperience: 6,
    expertise: ['Stress', 'Burnout', 'Mindfulness'],
    languages: ['English', 'Hindi'],
    sessionMode: 'Online',
    feePaise: 120000,
    sessionMinutes: 50,
    shortBio: 'Focuses on workplace burnout, high stress, and mindfulness techniques for emotional regulation.',
    active: true,
  },
  {
    id: '3',
    name: 'Dr. Ananya Roy',
    slug: 'dr-ananya-roy',
    credentials: 'Trauma & Somatic Specialist',
    yearsExperience: 10,
    expertise: ['Trauma', 'PTSD', 'Anxiety'],
    languages: ['English', 'Hindi', 'Bengali'],
    sessionMode: 'Online',
    feePaise: 180000,
    sessionMinutes: 50,
    shortBio: 'Integrative therapist specializing in trauma resolution, inner-child work, and somatic grounding.',
    active: true,
  },
  {
    id: '4',
    name: 'Dr. Rohan Verma',
    slug: 'dr-rohan-verma',
    credentials: 'Clinical Psychologist, M.Sc',
    yearsExperience: 7,
    expertise: ['Anxiety', 'OCD', 'CBT'],
    languages: ['English', 'Hindi'],
    sessionMode: 'Online',
    feePaise: 150000,
    sessionMinutes: 50,
    shortBio: 'Specializes in behavioral therapy, intrusive thoughts, and generalized anxiety management.',
    active: true,
  },
  {
    id: '5',
    name: 'Dr. Meera Sen',
    slug: 'dr-meera-sen',
    credentials: 'Integrative Psychotherapist',
    yearsExperience: 9,
    expertise: ['Relationships', 'Depression', 'Self-Esteem'],
    languages: ['English', 'Hindi', 'Telugu'],
    sessionMode: 'Online',
    feePaise: 160000,
    sessionMinutes: 50,
    shortBio: 'Gentle, client-centered therapist specializing in interpersonal relationships, depressive patterns, and confidence building.',
    active: true,
  },
  {
    id: '6',
    name: 'Dr. Kabir Kapoor',
    slug: 'dr-kabir-kapoor',
    credentials: 'Wellness & Mindfulness Consultant',
    yearsExperience: 5,
    expertise: ['Stress', 'Anxiety', 'Sleep Issues'],
    languages: ['English', 'Hindi'],
    sessionMode: 'Online',
    feePaise: 140000,
    sessionMinutes: 50,
    shortBio: 'Combines breathwork, CBT, and sleep architecture hygiene for restful mind-body wellness.',
    active: true,
  },
];

export default function TherapyPage() {
  const [therapists, setTherapists] = useState(FALLBACK_THERAPISTS);
  const [loading, setLoading] = useState(false);

  // Filters
  const [concern, setConcern] = useState('');
  const [mode, setMode] = useState('');
  const [lang, setLang] = useState('');
  const [price, setPrice] = useState('');

  useEffect(() => {
    fetch(`${SITE.apiBase}/therapists`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setTherapists(data);
        }
        setLoading(false);
      })
      .catch(() => {
        setTherapists(FALLBACK_THERAPISTS);
        setLoading(false);
      });
  }, []);

  const filtered = therapists.filter((t) => {
    if (concern && !t.expertise?.some((e) => e.toLowerCase().includes(concern.toLowerCase()))) return false;
    if (mode && !t.sessionMode?.toLowerCase().includes(mode.toLowerCase())) return false;
    if (lang && !t.languages?.some((l) => l.toLowerCase().includes(lang.toLowerCase()))) return false;
    if (price === 'under1500' && t.feePaise > 150000) return false;
    if (price === '1500to2000' && (t.feePaise < 150000 || t.feePaise > 200000)) return false;
    if (price === 'over2000' && t.feePaise <= 200000) return false;
    return true;
  });

  const jump = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="w-full bg-white text-navy font-body antialiased selection:bg-peach selection:text-navy">
      {/* ── MOBILE VIEW (< md) ──────────────────────────────────────────────── */}
      <div className="md:hidden pt-[68px]">
        {/* 1. Mobile Hero */}
        <section className="relative w-full min-h-[430px] flex flex-col justify-end overflow-hidden bg-[#003366]">
          <div
            className="absolute inset-0 bg-cover bg-center pointer-events-none"
            style={{ backgroundImage: "url('/images/therapy/hero.webp')" }}
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(0,30,66,0.22) 0%, rgba(0,40,85,0.48) 52%, rgba(0,51,102,0.92) 100%)',
            }}
          />
          <div className="relative z-10 px-5 pt-28 pb-7">
            <h1
              className="font-head !text-white text-white text-[30px] font-bold leading-[1.16] tracking-tight m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Therapy that listens
              <br />
              and understands
            </h1>
            <p className="mt-3 text-white/95 text-[13.5px] leading-[1.5] max-w-[300px] m-0">
              Healing starts when you feel safe and supported.
            </p>
            <button
              type="button"
              onClick={() => jump('therapists-mobile')}
              className="mt-5 h-[44px] px-7 rounded-full bg-white text-[#003366] text-[13.5px] font-semibold border-0 cursor-pointer active:scale-[0.98] transition-all"
            >
              Find My Therapist
            </button>
          </div>
        </section>

        {/* Navy Feature Pills Strip */}
        <div className="bg-[#003366] px-5 py-4 flex flex-wrap gap-2">
          {['Verified Professionals', '100% Confidential Sessions', 'Personalized Care Plans'].map((pill) => (
            <span
              key={pill}
              className="inline-flex items-center rounded-full bg-[#164A7E] text-white text-[11.5px] font-medium px-3.5 py-1.5 leading-none"
            >
              {pill}
            </span>
          ))}
        </div>

        {/* 2. Your path to healing, simplified (Peeking Carousel) */}
        <section className="bg-white py-10" aria-label="Your path to healing, simplified">
          <h2
            className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] text-center m-0 mb-6 px-5"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Your path to healing,
            <br />
            simplified
          </h2>
          <div className="pl-5">
            <Carousel label="Path to healing steps" cols={1}>
              {MOBILE_STEPS.map((st) => (
                <article
                  key={st.num}
                  className="rounded-[20px] border border-[#E6DCD4] bg-white overflow-hidden flex flex-col"
                >
                  <div className="w-full aspect-[4/3.4] bg-[#F4E6DA] overflow-hidden">
                    <img src={st.img} alt={st.title} className="w-full h-full object-cover block" loading="lazy" />
                  </div>
                  <div className="p-4">
                    <span className="text-[11px] font-bold text-[#D96B43] block mb-1">{st.num}</span>
                    <h3
                      className="font-head font-bold text-[#003366] text-[18px] leading-[1.25] m-0"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {st.title}
                    </h3>
                    <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#5B6472] m-0">{st.desc}</p>
                  </div>
                </article>
              ))}
            </Carousel>
          </div>
        </section>

        {/* 3. Find the help you need today (Warm Peach Filter Band) */}
        <section className="bg-[#F8EDE4] px-5 py-10" id="matching-mobile">
          <h2
            className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] m-0"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Find the help you need today
          </h2>
          <p className="mt-2.5 text-[13px] leading-[1.55] text-[#5B6472] m-0">
            Our certified therapists specialize in anxiety, stress, and emotional resilience.
          </p>

          <div className="mt-5 flex flex-col gap-3">
            {/* Concern */}
            <div className="relative h-[48px] rounded-[14px] border border-[#E5DDD5] bg-white px-4 flex items-center justify-between">
              <span className="text-[13.5px] text-[#4B5563] truncate">{concern || 'Concern'}</span>
              <svg className="w-4 h-4 text-[#003366] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
              <select
                value={concern}
                onChange={(e) => setConcern(e.target.value)}
                aria-label="Filter by Concern"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                <option value="">Concern</option>
                <option value="Anxiety">Anxiety</option>
                <option value="Depression">Depression</option>
                <option value="Stress">Stress &amp; Burnout</option>
                <option value="Trauma">Trauma &amp; PTSD</option>
                <option value="Relationships">Relationships</option>
              </select>
            </div>

            {/* Mode */}
            <div className="relative h-[48px] rounded-[14px] border border-[#E5DDD5] bg-white px-4 flex items-center justify-between">
              <span className="text-[13.5px] text-[#4B5563] truncate">{mode || 'Mode'}</span>
              <svg className="w-4 h-4 text-[#003366] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                aria-label="Filter by Mode"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                <option value="">Mode</option>
                <option value="Online">Online</option>
                <option value="In-Person">In-Person</option>
              </select>
            </div>

            {/* Language */}
            <div className="relative h-[48px] rounded-[14px] border border-[#E5DDD5] bg-white px-4 flex items-center justify-between">
              <span className="text-[13.5px] text-[#4B5563] truncate">{lang || 'Language'}</span>
              <svg className="w-4 h-4 text-[#003366] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                aria-label="Filter by Language"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                <option value="">Language</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Telugu">Telugu</option>
                <option value="Bengali">Bengali</option>
                <option value="Gujarati">Gujarati</option>
              </select>
            </div>

            {/* Price */}
            <div className="relative h-[48px] rounded-[14px] border border-[#E5DDD5] bg-white px-4 flex items-center justify-between">
              <span className="text-[13.5px] text-[#4B5563] truncate">
                {price === 'under1500'
                  ? 'Under ₹1,500'
                  : price === '1500to2000'
                    ? '₹1,500 – ₹2,000'
                    : price === 'over2000'
                      ? 'Over ₹2,000'
                      : 'Price'}
              </span>
              <svg className="w-4 h-4 text-[#003366] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
              <select
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                aria-label="Filter by Price"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              >
                <option value="">Price</option>
                <option value="under1500">Under ₹1,500</option>
                <option value="1500to2000">₹1,500 – ₹2,000</option>
                <option value="over2000">Over ₹2,000</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => jump('therapists-mobile')}
            className="mt-4 w-full h-[46px] rounded-full bg-[#003366] text-white text-[13.5px] font-semibold border-0 cursor-pointer active:scale-[0.99] transition-all"
          >
            Match Me With a Therapist
          </button>
        </section>

        {/* 4. Why people trust Paniquill (Overlay Photo Carousel) */}
        <section className="bg-white py-10" aria-label="Why people trust Paniquill">
          <h2
            className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] text-center m-0 mb-6 px-5"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Why people trust
            <br />
            Paniquill
          </h2>
          <div className="pl-5">
            <Carousel label="Why people trust Paniquill" cols={1}>
              {MOBILE_TRUST_CARDS.map((card) => (
                <div
                  key={card.title}
                  className="relative aspect-[3/3.45] rounded-[20px] overflow-hidden bg-[#003366]"
                >
                  <img
                    src={card.img}
                    alt={card.title}
                    className="absolute inset-0 w-full h-full object-cover block"
                    loading="lazy"
                  />
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(0,51,102,0) 42%, rgba(0,51,102,0.88) 82%, rgba(0,51,102,0.96) 100%)',
                    }}
                  />
                  <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                    <h3
                      className="font-head font-bold !text-white text-white text-[18px] leading-[1.2] m-0"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {card.title}
                    </h3>
                    <p className="mt-1 text-[12px] leading-[1.45] text-white/90 m-0">{card.desc}</p>
                  </div>
                </div>
              ))}
            </Carousel>
          </div>
        </section>

        {/* 5. Meet the minds and hearts behind your healing (Therapist Carousel) */}
        <section className="bg-[#F8EDE4] py-10" id="therapists-mobile">
          <h2
            className="font-head font-bold text-[#003366] text-[26px] leading-[1.2] text-center m-0 mb-6 px-5"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Meet the minds and hearts behind your healing
          </h2>

          {loading ? (
            <div className="py-12 flex items-center justify-center">
              <PaniquillLoader variant="inline" showBrand={false} label="" size={64} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="mx-5 rounded-[20px] bg-white p-6 text-center">
              <h3 className="font-serif text-[#003366] text-[18px] font-bold m-0 mb-2">
                No Therapists Match Your Criteria
              </h3>
              <p className="text-[#5B6472] text-[13px] mb-4">
                Try loosening your filters to discover other licensed practitioners.
              </p>
              <button
                type="button"
                onClick={() => {
                  setConcern('');
                  setMode('');
                  setLang('');
                  setPrice('');
                }}
                className="h-[42px] px-6 rounded-full bg-[#003366] text-white text-[13px] font-semibold border-0 cursor-pointer"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="pl-5">
              <Carousel label="Therapists carousel" cols={1}>
                {filtered.map((t) => {
                  const tags =
                    Array.isArray(t.expertise) && t.expertise.length > 0
                      ? t.expertise.slice(0, 3)
                      : ['Anxiety', 'Stress', 'Trauma'];
                  const expYears = t.yearsExperience || 5;
                  const displayPrice = t.feePaise
                    ? Math.round(t.feePaise / 100).toLocaleString('en-IN')
                    : '1,500';
                  return (
                    <article
                      key={t.id}
                      className="rounded-[22px] bg-white p-5 flex flex-col"
                    >
                      <div className="flex items-center gap-3.5">
                        <div className="w-14 h-14 rounded-full bg-[#E8CFC4] overflow-hidden shrink-0 flex items-center justify-center text-[#003366] font-head font-bold text-[18px]">
                          {t.photoUrl ? (
                            <img
                              src={t.photoUrl}
                              alt={t.name}
                              className="w-full h-full object-cover object-top block"
                              loading="lazy"
                            />
                          ) : (
                            t.name?.replace(/^Dr\.\s*/i, '').charAt(0) || 'T'
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3
                            className="font-head font-bold text-[#003366] text-[18px] leading-[1.2] m-0 truncate"
                            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                          >
                            {t.name}
                          </h3>
                          <p className="mt-0.5 text-[12px] text-[#5B6472] m-0">{expYears}+ Years</p>
                        </div>
                      </div>

                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[#F8EDE4] text-[#003366] text-[11px] font-medium px-3 py-1 leading-none"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      <p className="mt-3 text-[12px] text-[#5B6472] m-0 leading-[1.45]">
                        Expertise: {t.credentials || 'Clinical Psychologist'}
                      </p>
                      <p className="mt-1 text-[12px] text-[#5B6472] m-0 leading-[1.45]">
                        Speaks: {t.languages?.join(', ') || 'English, Hindi'}
                      </p>

                      <p
                        className="mt-3 font-head font-bold text-[#003366] text-[15px] m-0"
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                      >
                        ₹{displayPrice} ({t.sessionMinutes || 50} min)
                      </p>

                      <div className="mt-4 flex flex-col gap-2">
                        <Link
                          href={`/therapy/${t.slug}#pick-slot-mobile`}
                          className="w-full h-[42px] rounded-full bg-[#003366] !text-white text-white text-[13px] font-semibold flex items-center justify-center no-underline"
                        >
                          Book Session
                        </Link>
                        <Link
                          href={`/therapy/${t.slug}`}
                          className="w-full h-[42px] rounded-full border border-[#003366] bg-white text-[#003366] text-[13px] font-semibold flex items-center justify-center no-underline"
                        >
                          View Profile
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </Carousel>
            </div>
          )}
        </section>

        {/* 6. Take the first step toward calm (Full-Bleed Banner) */}
        <section className="relative w-full min-h-[340px] flex flex-col justify-center overflow-hidden bg-[#003366] px-5 py-12">
          <div
            className="absolute inset-0 bg-cover bg-center pointer-events-none"
            style={{ backgroundImage: "url('/images/therapy/cta.webp')" }}
          />
          <div className="absolute inset-0 bg-[#003366]/65 pointer-events-none" />
          <div className="relative z-10">
            <h2
              className="font-head font-bold !text-white text-white text-[28px] leading-[1.18] m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Take the first step
              <br />
              toward calm
            </h2>
            <p className="mt-3 text-white/90 text-[13px] leading-[1.55] max-w-[300px] m-0">
              Your story deserves to be heard and healed. Start your therapy journey with Paniquill today.
            </p>
            <button
              type="button"
              onClick={() => jump('therapists-mobile')}
              className="mt-5 h-[44px] px-7 rounded-full bg-white text-[#003366] text-[13.5px] font-semibold border-0 cursor-pointer active:scale-[0.98] transition-all"
            >
              Book My Session
            </button>
          </div>
        </section>
      </div>

      {/* ── DESKTOP & TABLET VIEW (md+) ─────────────────────────────────────── */}
      <div className="hidden md:block">
      {/* ─────────────────────────────────────────────────────────────
          1. Hero Section ("Therapy That Listens / And Understands")
         ───────────────────────────────────────────────────────────── */}
      <section className="relative w-full min-h-[660px] lg:min-h-[860px] flex flex-col justify-between bg-navy pt-[70px]">
        {/* Full-bleed Hero Background */}
        <div
          className="absolute inset-0 bg-cover bg-center md:bg-[center_top] pointer-events-none"
          style={{
            backgroundImage: "url('/images/therapy/hero.webp')",
          }}
        />
        {/* Soft Vignette Overlay for Crisp Contrast */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/45 via-black/20 to-black/35 pointer-events-none" />

        {/* Hero Top Content */}
        <div className="relative z-10 max-w-[90%] w-full mx-auto px-6 sm:px-10 md:px-14 pt-12 lg:pt-24 pb-24 lg:pb-6 flex-1 flex flex-col justify-between">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 flex-1 items-stretch">
            {/* Left: Heading at top, Subtext + White Button at bottom */}
            <div className="flex flex-col justify-between lg:h-[85%] max-w-xl">
              <div>
                <h1
                  className="font-head !text-white text-white text-[40px] lg:text-[54px] font-bold leading-tight tracking-tight lg:whitespace-nowrap m-0"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  Therapy That Listens
                </h1>
                {/* Tablet-only continuation line so it never collides with paragraph */}
                <h2
                  className="lg:hidden font-head !text-white text-white text-[40px] font-bold leading-tight tracking-tight mt-1 m-0"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  And Understands
                </h2>
              </div>
              <div className="mt-auto pt-12 lg:pt-28 pb-4">
                <p className="text-white/95 text-[15px] lg:text-[16px] leading-relaxed max-w-[460px] lg:max-w-[500px] font-body font-light">
                  Healing starts when you feel safe and supported. <br />
                  Paniquill connects you with certified therapists and gentle tools to ease anxiety and stress at your pace.
                </p>
                <button
                  type="button"
                  onClick={() => jump('therapists')}
                  className="mt-5 sm:mt-7 px-7 py-2.5 sm:py-3 rounded-full bg-white text-black font-body font-medium text-xs sm:text-[13px] hover:bg-white/90 shadow-md transition-all cursor-pointer border-0"
                >
                  Find My Therapist
                </button>
              </div>
            </div>

            {/* Right: Desktop-only "And Understands" (Single Line, positioned vertically around girl's shoulder) */}
            <div className="hidden lg:flex justify-end items-center lg:pt-36">
              <h2
                className="font-head !text-white text-white text-[54px] font-bold leading-tight tracking-tight text-right whitespace-nowrap"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                And Understands
              </h2>
            </div>
          </div>
        </div>

        {/* Inset Navy Banner Bar with Exact 3 PNG Icons Provided by User */}
        <div className="absolute z-10 -bottom-24 w-full px-6 sm:px-10 md:px-14 pb-5 sm:pb-7">
          <div className="max-w-[1180px] mx-auto bg-[#003366]  px-6 sm:px-12 py-5 sm:py-6 shadow-2xl border border-white/10 grid grid-cols-3 gap-4 sm:gap-8 text-center">
            {/* Item 1: Person with dot icon (media_1794667290796_99724577.png) */}
            <div className="flex flex-col items-center justify-center">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white flex items-center justify-center shadow-md mb-2 sm:mb-2.5">
                <img
                  src="/images/therapy/bar-icon-2.png"
                  alt="Confidential & Safe"
                  className="w-6 h-6 sm:w-10 sm:h-10 object-contain"
                />
              </div>
              <span className="font-body text-white text-xs sm:text-sm font-light tracking-wide">
                Verified Professionals
              </span>
            </div>

            {/* Item 2: Person with briefcase icon (media_1794667290796_7fbe858a.png) */}
            <div className="flex flex-col items-center justify-center">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white flex items-center justify-center shadow-md mb-2 sm:mb-2.5">
                <img
                  src="/images/therapy/bar-icon-1.png"
                  alt="Licensed Therapists"
                  className="w-6 h-6 sm:w-10 sm:h-10 object-contain"
                />
              </div>
              <span className="font-body text-white text-xs sm:text-sm font-light tracking-wide">
                Licensed Therapists
              </span>
            </div>

            {/* Item 3: Calculator / Receipt icon (media_1794667290796_458ab36d.png) */}
            <div className="flex flex-col items-center justify-center">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white flex items-center justify-center shadow-md mb-2 sm:mb-2.5">
                <img
                  src="/images/therapy/bar-icon-3.png"
                  alt="Flexible Sessions"
                  className="w-6 h-6 sm:w-10 sm:h-10 object-contain"
                />
              </div>
              <span className="font-body text-white text-xs sm:text-sm font-light tracking-wide">
                Flexible Sessions
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          2. Section 2: "Your Path To Healing, Simplified"
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white pt-16 sm:pt-44 pb-12 sm:pb-16">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <h2 className="font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.33] capitalize mb-10">
            Your Path To Healing,
            <br />
            Simplified
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10 lg:gap-12">
            {/* Step 1 */}
            <div className="flex flex-col">
              <h3 className="font-head font-bold text-black text-lg sm:text-[24px] mb-5">
                Tell Us What You Feel
              </h3>
              <p className="text-gray-500 font-body text-xs sm:text-[13px] leading-relaxed mb-4 max-w-[280px]">
                Answer a few mindful questions so we can understand your needs.
              </p>
              <div className="w-[80%] aspect-[4/5] bg-gray-100 overflow-hidden shadow-sm">
                <img
                  src="/images/therapy/step-1.webp"
                  alt="Tell Us What You Feel"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex flex-col">
              <h3 className="font-head font-bold text-black text-lg sm:text-[24px] mb-5">
                Choose Your Therapist
              </h3>
              <p className="text-gray-500 font-body text-xs sm:text-[13px] leading-relaxed mb-4 max-w-[280px]">
                We help you find the right expert based on your goals and comfort level.
              </p>
              <div className="w-[80%] aspect-[4/5] bg-gray-100 overflow-hidden shadow-sm">
                <img
                  src="/images/therapy/step-2.webp"
                  alt="Choose Your Therapist"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex flex-col">
              <h3 className="font-head font-bold text-black text-lg sm:text-[24px] mb-5">
                Begin Your Sessions
              </h3>
              <p className="text-gray-500 font-body text-xs sm:text-[13px] leading-relaxed mb-4 max-w-[280px]">
                Connect securely and start finding calm one session at a time.
              </p>
              <div className="w-[80%] aspect-[4/5] bg-gray-100 overflow-hidden shadow-sm">
                <img
                  src="/images/therapy/step-3.webp"
                  alt="Begin Your Sessions"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. Section 3: "Find The Help You Need Today" (Filter Bar)
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white py-12 sm:py-16 border-t border-gray-100" id="matching">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <div className="">
            <h2
              className="font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.33] capitalize mb-10"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Find The Help You Need Today
            </h2>
            <p className="text-[#003366] font-body text-xs sm:text-sm md:text-[15px] mt-2.5 leading-relaxed font-normal">
              Our certified therapists specialize in anxiety, stress,
              <br className="hidden sm:inline" /> and emotional resilience.
            </p>
          </div>

          {/* 4 Filter Dropdowns matching Figma design */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-10 mt-8 ">
            {/* Filter 1: Concern */}
            <div className="relative flex items-center justify-center bg-[#ececec] hover:bg-[#e4e4e4] rounded-xl h-[46px] sm:h-[56px] px-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all">
              <div className="flex items-center justify-center gap-2.5 pointer-events-none text-[#003366] font-body text-[14px] sm:text-[20px] font-normal truncate">
                <span className="truncate">{concern || 'Concern'}</span>
                <svg className="w-3.5 h-3.5 flex-shrink-0 text-[#003366]" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
              <select
                value={concern}
                onChange={(e) => setConcern(e.target.value)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 "
                aria-label="Filter by Concern"
              >
                <option value="">Concern</option>
                <option value="Anxiety">Anxiety</option>
                <option value="Depression">Depression</option>
                <option value="Stress">Stress &amp; Burnout</option>
                <option value="Trauma">Trauma &amp; PTSD</option>
                <option value="Relationships">Relationships</option>
              </select>
            </div>

            {/* Filter 2: Mode */}
            <div className="relative flex items-center justify-center bg-[#ececec] hover:bg-[#e4e4e4] rounded-xl h-[46px] sm:h-[56px] px-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all">
              <div className="flex items-center justify-center gap-2.5 pointer-events-none text-[#003366] font-body text-[14px] sm:text-[20px] font-normal truncate">
                <span className="truncate">{mode || 'Mode'}</span>
                <svg className="w-3.5 h-3.5 flex-shrink-0 text-[#003366]" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                aria-label="Filter by Mode"
              >
                <option value="">Mode</option>
                <option value="Online">Online</option>
                <option value="In-Person">In-Person</option>
              </select>
            </div>

            {/* Filter 3: Language */}
            <div className="relative flex items-center justify-center bg-[#ececec] hover:bg-[#e4e4e4] rounded-xl h-[46px] sm:h-[56px] px-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all">
              <div className="flex items-center justify-center gap-2.5 pointer-events-none text-[#003366] font-body text-[14px] sm:text-[20px] font-normal truncate">
                <span className="truncate">{lang || 'Language'}</span>
                <svg className="w-3.5 h-3.5 flex-shrink-0 text-[#003366]" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                aria-label="Filter by Language"
              >
                <option value="">Language</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Telugu">Telugu</option>
                <option value="Bengali">Bengali</option>
                <option value="Gujarati">Gujarati</option>
              </select>
            </div>

            {/* Filter 4: Price */}
            <div className="relative flex items-center justify-center bg-[#ececec] hover:bg-[#e4e4e4] rounded-xl h-[46px] sm:h-[56px] px-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition-all">
              <div className="flex items-center justify-center gap-2.5 pointer-events-none text-[#003366] font-body text-[14px] sm:text-[20px] font-normal truncate">
                <span className="truncate">
                  {price === 'under1500'
                    ? 'Under ₹1,500'
                    : price === '1500to2000'
                      ? '₹1,500 – ₹2,000'
                      : price === 'over2000'
                        ? 'Over ₹2,000'
                        : 'Price'}
                </span>
                <svg className="w-3.5 h-3.5 flex-shrink-0 text-[#003366]" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
              <select
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                aria-label="Filter by Price"
              >
                <option value="">Price</option>
                <option value="under1500">Under ₹1,500</option>
                <option value="1500to2000">₹1,500 – ₹2,000</option>
                <option value="over2000">Over ₹2,000</option>
              </select>
            </div>
          </div>

          {/* Action Button: Match Me With A Therapist */}
          <div className="flex justify-center mt-12">
            <button
              type="button"
              onClick={() => jump('therapists')}
              className="px-8 py-2.5 sm:py-3 rounded-full bg-[#003366] text-white font-body font-normal text-xs sm:text-[15px] hover:bg-[#002244] shadow-sm transition-all"
            >
              Match Me With A Therapist
            </button>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. Section 4: "Why People Trust Paniquill"
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white py-12 sm:py-16 border-t border-gray-100">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <h2
            className="font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.33] capitalize mb-10 text-center"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Why People Trust Paniquill
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-10">
            {/* Trust Card 1 */}
            <div className="flex flex-col overflow-hidden shadow-sm h-full">
              <div className="w-full aspect-square bg-gray-100 overflow-hidden">
                <img
                  src="/images/therapy/trust-1.webp"
                  alt="Certified Experts"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="bg-[#003366] text-white p-3 sm:p-4 flex flex-col flex-1 h-[80px]">
                <h3 className="font-head font-semibold text-sm sm:text-2xl text-white mb-1.5">
                  Certified Experts
                </h3>
                <p className="font-body text-[11px] sm:text-sm text-white/90 font-normal leading-relaxed px-1 mb-0">
                  Handpicked therapists specializing in anxiety and emotional regulation.
                </p>
              </div>
            </div>

            {/* Trust Card 2 */}
            <div className="flex flex-col overflow-hidden shadow-sm h-full">
              <div className="w-full aspect-square bg-gray-100 overflow-hidden">
                <img
                  src="/images/therapy/trust-2.webp"
                  alt="Safe & Confidential"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="bg-[#003366] text-white p-3 sm:p-4 flex flex-col flex-1 h-[80px]">
                <h3 className="font-head font-semibold text-sm sm:text-2xl text-white mb-1.5">
                  Safe &amp; Confidential
                </h3>
                <p className="font-body text-[11px] sm:text-sm text-white/90 font-normal leading-relaxed px-1 mb-0">
                  Private, end-to-end encrypted sessions always safe.
                </p>
              </div>
            </div>

            {/* Trust Card 3 */}
            <div className="flex flex-col overflow-hidden shadow-sm h-full">
              <div className="w-full aspect-square bg-gray-100 overflow-hidden">
                <img
                  src="/images/therapy/trust-3.webp"
                  alt="Flexible Online Sessions"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="bg-[#003366] text-white p-3 sm:p-4 flex flex-col flex-1 h-[80px]">
                <h3 className="font-head font-semibold text-sm sm:text-2xl text-white mb-1.5">
                  Flexible Online Sessions
                </h3>
                <p className="font-body text-[11px] sm:text-sm text-white/90 font-normal leading-relaxed px-1 mb-0">
                  Connect from the comfort and privacy of your home.
                </p>
              </div>
            </div>

            {/* Trust Card 4 */}
            <div className="flex flex-col overflow-hidden shadow-sm h-full">
              <div className="w-full aspect-square bg-gray-100 overflow-hidden">
                <img
                  src="/images/therapy/trust-4.webp"
                  alt="Holistic Healing"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="bg-[#003366] text-white p-3 sm:p-4 flex flex-col flex-1 h-[80px]">
                <h3 className="font-head font-semibold text-sm sm:text-2xl text-white mb-1.5">
                  Holistic Healing
                </h3>
                <p className="font-body text-[11px] sm:text-sm text-white/90 font-normal leading-relaxed px-1 mb-0">
                  We blend mindfulness, journaling, and therapy for deep emotional clarity.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          5. Section 5: "Meet The Minds And Hearts Behind Your Healing"
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full bg-white py-12 sm:py-16 border-t border-gray-100" id="therapists">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <h2
            className="font-head font-bold text-[#003366] text-[clamp(32px,3.4vw,48px)] leading-[1.33] capitalize mb-10"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Meet The Minds And Hearts Behind Your Healing
          </h2>

          {loading ? (
            <div className="py-16 flex items-center justify-center">
              <PaniquillLoader variant="inline" showBrand={false} label="" size={72} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-[#d9d9d9] rounded-2xl p-8 sm:p-12 text-center max-w-lg mx-auto">
              <h3 className="font-serif text-[#003366] text-xl font-bold mb-2">No Therapists Match Your Criteria</h3>
              <p className="text-gray-600 text-sm mb-6">
                Try loosening your filters to discover other licensed practitioners.
              </p>
              <button
                type="button"
                onClick={() => {
                  setConcern('');
                  setMode('');
                  setLang('');
                  setPrice('');
                }}
                className="px-6 py-2.5 rounded-full bg-[#003366] text-white text-xs font-medium hover:bg-[#002244]"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {filtered.map((t) => {
                const tags = Array.isArray(t.expertise) && t.expertise.length > 0 ? t.expertise.slice(0, 3) : ['Anxiety', 'Depression', 'CBT'];
                const expYears = t.yearsExperience || 8;
                const displayPrice = t.feePaise ? Math.round(t.feePaise / 100).toLocaleString('en-IN') : '1,500';

                return (
                  <article
                    key={t.id}
                    className="flex flex-col overflow-hidden"
                  >
                    {/* Upper White Card Box (matches exact Figma mockup with top-right View Profile badge) */}
                    <div className="relative w-full h-[220px] sm:h-[234px] bg-white border-l border-[#e2e2e2] shadow-[-2px_0_6px_rgba(0,0,0,0.03)]">
                      {/* Top Right "View Profile" Badge */}
                      <Link
                        href={`/therapy/${t.slug}`}
                        className="absolute top-0 right-0 w-[165px] sm:w-[188px] h-[36px] sm:h-[38px] bg-[#2e5880] hover:bg-[#003366] text-white text-xs sm:text-[13px] font-medium rounded-[7px] flex items-center justify-center shadow-sm transition-colors no-underline"
                      >
                        View Profile
                      </Link>
                    </div>

                    {/* Lower Grey Card Body */}
                    <div className="px-4 sm:px-5 pt-3.5 pb-4 flex flex-col flex-1 bg-[#d9d9d9] rounded-b-[10px] shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
                      {/* 3 Reddish-Brown Tags */}
                      <div className="flex items-center gap-2 sm:gap-3 mb-4">
                        {tags.map((tag) => (
                          <span
                            key={tag}
                            className="bg-[#513c3b] text-white text-[10px] sm:text-[11px] font-medium w-[92px] sm:w-[100px] h-[23px] rounded-full flex items-center justify-center truncate px-2"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>

                      {/* Name + Experience Pill */}
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h3
                          className="font-head text-[#003366] text-lg sm:text-[20px] font-bold tracking-tight mb-0 leading-tight"
                          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                        >
                          {t.name}
                        </h3>
                        <span className="bg-[#513c3b] text-white text-[10px] font-medium w-[58px] sm:w-[62px] h-[22px] rounded-full flex items-center justify-center shrink-0">
                          {expYears}+ Yrs
                        </span>
                      </div>

                      {/* Experience and Languages (Navy Label + Grey Value) */}
                      <p className="font-body text-xs leading-snug mb-0">
                        <span className="text-[#003366] font-bold">Experience : </span>
                        <span className="text-gray-600 font-normal">{expYears}+ Years</span>
                      </p>
                      <p className="font-body text-xs leading-snug mt-0.5 mb-0">
                        <span className="text-[#003366] font-bold">Speaks : </span>
                        <span className="text-gray-600 font-normal">{t.languages?.join(', ') || 'English, Hindi'}</span>
                      </p>

                      {/* Bio */}
                      <p className="font-body text-[#3a3a3a] text-[11.5px] sm:text-xs leading-[1.45] mt-3 mb-4 line-clamp-4">
                        {t.shortBio || 'Specializes in CBT, mindfulness, and evidence-based healing for anxiety disorders and stress management.'}
                      </p>

                      {/* Bottom Fee & Actions (No divider line) */}
                      <div className="flex items-center justify-between mt-auto pt-1">
                        <div className="font-body text-[#003366] text-xs sm:text-[13px] font-bold pl-1">
                          ₹ {displayPrice}/-
                        </div>
                        <div className="flex items-center gap-2 sm:gap-3">
                          <Link
                            href={`/therapy/${t.slug}`}
                            className="bg-[#513c3b] hover:bg-[#3d2c2b] text-white text-[10px] sm:text-[11px] font-medium w-[92px] sm:w-[100px] h-[24px] rounded-full flex items-center justify-center transition-colors no-underline"
                          >
                            View Profile
                          </Link>
                          <Link
                            href={`/therapy/${t.slug}#book`}
                            className="bg-[#513c3b] hover:bg-[#3d2c2b] text-white text-[10px] sm:text-[11px] font-medium w-[92px] sm:w-[100px] h-[24px] rounded-full flex items-center justify-center transition-colors no-underline"
                          >
                            Book Now
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Load More Button */}
          <div className="flex justify-center mt-10 sm:mt-12">
            <button
              type="button"
              className="font-body text-black text-base sm:text-lg font-medium hover:underline tracking-wide"

            >
              View More
            </button>
          </div>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          6. Section 6: Banner ("Take The First Step / Toward Calm")
         ───────────────────────────────────────────────────────────── */}
      <section className="relative w-full min-h-[500px] sm:min-h-[560px] md:h-[640px] flex items-stretch overflow-hidden my-12 sm:my-16">
        {/* User-provided background image (natural brightness matching Figma) */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: "url('/images/therapy/cta.webp')",
          }}
        />

        {/* Content Overlay */}
        <div className="relative z-10 max-w-[90%] w-full mx-auto px-6 sm:px-10 md:px-10 pt-14 sm:pt-20 md:pt-[150px] pb-12 sm:pb-14 md:pb-[72px] flex flex-col md:flex-row justify-between items-start md:items-stretch gap-8">
          {/* Left: Top Heading + Bottom Subtext & Navy Button */}
          <div className="max-w-md flex flex-col justify-between h-full">
            <h2
              className="font-head font-bold !text-white text-white text-[clamp(32px,3.4vw,48px)] leading-[1.33] capitalize mb-0 sm:whitespace-nowrap"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Take The First Step
            </h2>

            <div className="mt-24 md:mt-auto">
              <p className="font-body text-white text-xs sm:text-[15px] leading-relaxed mb-6 max-w-[400px]">
                Your story deserves to be heard and healed.
                <br className="hidden sm:inline" /> Start your therapy journey with Paniquill today.
              </p>
              <button
                type="button"
                onClick={() => jump('therapists')}
                className="w-[240px] sm:w-[284px] h-[44px] rounded-[12px] bg-[#003366] text-white font-body text-xs sm:text-sm font-medium hover:bg-[#002244] shadow-md transition-all flex items-center justify-center"
              >
                Book A Session Now
              </button>
            </div>
          </div>

          {/* Right: "Toward Calm" */}
          <div className="self-end md:self-start md:mt-[215px]">
            <h2
              className="font-head font-bold !text-white text-white text-[clamp(32px,3.4vw,48px)] leading-[1.33] capitalize text-right sm:whitespace-nowrap"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Toward Calm
            </h2>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}

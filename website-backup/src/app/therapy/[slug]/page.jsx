'use client';
import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PaniquillLoader from '../../../components/PaniquillLoader';
import { useAuth } from '../../../lib/auth';
import { SITE, rupees } from '../../../lib/site';

const WEEKDAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function formatTime12h(hhmm) {
  if (!hhmm) return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

function formatDayHeading(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0));
  const weekday = dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
  return `${weekday} ${d}`;
}

function buildCalendarWeeks(year, monthIndex) {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstOfMonth.getUTCDay() + 6) % 7;

  const cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const mm = String(monthIndex + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    cells.push({ day, iso: `${year}-${mm}-${dd}` });
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export default function TherapistDetailPage({ params }) {
  const router = useRouter();
  const { loggedIn } = useAuth();

  const [therapist, setTherapist] = useState(null);
  const [slotsData, setSlotsData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [bookingType, setBookingType] = useState('session'); // 'session' | 'discovery'
  const [selectedDay, setSelectedDay] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingFeedback, setBookingFeedback] = useState(null); // { ok, text, googleCalendarUrl }

  // Load therapist profile
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`${SITE.apiBase}/therapists/${encodeURIComponent(params.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((t) => {
        if (active) {
          setTherapist(t);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.slug]);

  // Load available slots (synced with Google Calendar when configured)
  useEffect(() => {
    let active = true;
    setSlotsLoading(true);
    fetch(`${SITE.apiBase}/therapists/${encodeURIComponent(params.slug)}/slots?type=${bookingType}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (!active) return;
        setSlotsData(s);
        if (s?.days?.length) {
          const keep = s.days.find((d) => d.date === selectedDay);
          const nextDay = keep ? keep : s.days[0];
          setSelectedDay(nextDay.date);
          setSelectedSlot(nextDay.times?.[0] || null);
          const [y, m] = nextDay.date.split('-').map(Number);
          setViewMonth({ year: y, month: m - 1 });
        } else {
          setSelectedDay(null);
          setSelectedSlot(null);
        }
        setSlotsLoading(false);
      })
      .catch(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [params.slug, bookingType]);

  const availableByDate = useMemo(() => {
    const map = new Map();
    (slotsData?.days || []).forEach((d) => {
      map.set(d.date, d.times || []);
    });
    return map;
  }, [slotsData]);

  const calendarCells = useMemo(
    () => buildCalendarWeeks(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month]
  );

  const monthLabel = useMemo(() => {
    const dt = new Date(Date.UTC(viewMonth.year, viewMonth.month, 1, 12));
    return dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }, [viewMonth.year, viewMonth.month]);

  const currentDaySlots = selectedDay ? availableByDate.get(selectedDay) || [] : [];

  const focusScheduler = (mode) => {
    setBookingType(mode);
    setBookingFeedback(null);
    const el = document.getElementById('pick-slot');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const shiftMonth = (delta) => {
    setViewMonth((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  };

  const handleBook = async (overrideType) => {
    const activeType = overrideType || bookingType;
    if (overrideType && overrideType !== bookingType) {
      setBookingType(overrideType);
    }

    if (!selectedSlot) {
      focusScheduler(activeType);
      setBookingFeedback({ ok: false, text: 'Please select a date and time slot first.' });
      return;
    }

    if (!loggedIn) {
      router.push(`/login?redirect=/therapy/${encodeURIComponent(params.slug)}`);
      return;
    }

    setBookingBusy(true);
    setBookingFeedback(null);
    try {
      const res = await fetch(`${SITE.apiBase}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          therapistSlug: params.slug,
          startsAt: selectedSlot.startsAt,
          type: activeType,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setBookingFeedback({
          ok: true,
          text:
            activeType === 'discovery'
              ? 'Your free 15-minute discovery call is confirmed!'
              : 'Session slot reserved! You can manage and join it from My Sessions.',
          googleCalendarUrl: data.googleCalendarUrl || null,
        });
      } else {
        setBookingFeedback({
          ok: false,
          text: data.message || 'Could not complete booking. Please try another slot.',
        });
      }
    } catch (_) {
      setBookingFeedback({ ok: false, text: 'Something went wrong. Please try again.' });
    } finally {
      setBookingBusy(false);
    }
  };

  if (loading) {
    return <PaniquillLoader variant="section" surface="light" label="Loading therapist profile…" />;
  }

  if (!therapist) {
    return (
      <div className="w-full bg-white pt-[124px] pb-[96px]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10">
          <nav className="flex items-center gap-2 text-[13px] text-[#606060] font-body mb-6" aria-label="Breadcrumb">
            <Link href="/therapy" className="text-[#606060] hover:text-[#003366]">Therapy</Link>
            <span className="text-[#9a9a9a]">/</span>
            <span>Therapist profile</span>
          </nav>
          <h1
            className="font-head font-bold text-[#003366] text-[34px] sm:text-[42px] mb-4"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Therapist Not Found
          </h1>
          <p className="font-body text-[#1f2a44] text-[15.5px] mb-7">
            This therapist profile is no longer available.
          </p>
          <Link
            href="/therapy"
            className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white px-7 py-2.5 text-[14px] font-medium hover:bg-[#002244] transition-all"
          >
            Back to Therapists
          </Link>
        </div>
      </div>
    );
  }

  const t = therapist;

  const focusSchedulerMobile = (mode) => {
    setBookingType(mode);
    setBookingFeedback(null);
    const el = document.getElementById('pick-slot-mobile') || document.getElementById('pick-slot');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const mobileDays = (slotsData?.days || []).slice(0, 6);

  return (
    <div className="w-full bg-white text-[#1f2a44] font-body antialiased">
      {/* ── MOBILE VIEW (< md) ──────────────────────────────────────────────── */}
      <div className="md:hidden pt-[76px]">
        <div className="px-5 pb-9">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-1.5 text-[11.5px] text-[#6B7280] mb-3.5" aria-label="Breadcrumb">
            <Link href="/therapy" className="text-[#4B5563] hover:text-[#003366] no-underline">
              Therapy
            </Link>
            <span aria-hidden="true">›</span>
            <span className="text-[#4B5563] truncate">{t.name}</span>
          </nav>

          {/* Rounded Portrait */}
          <div className="w-full aspect-square rounded-[22px] overflow-hidden bg-[#F4E6DC] relative">
            {t.photoUrl ? (
              <img
                src={t.photoUrl}
                alt={t.photoAlt || t.name}
                className="w-full h-full object-cover object-top block"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center relative overflow-hidden">
                <div className="w-32 h-32 rounded-full bg-[#DFD7B8]/70" />
                <span className="mt-3 text-[12px] text-[#003366]/70 font-medium">{t.name}</span>
              </div>
            )}
          </div>

          {/* Name, Qualifications, Expertise Pills */}
          <h1
            className="mt-5 font-head font-bold text-[#003366] text-[28px] leading-[1.18] m-0"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            {t.name}
          </h1>
          {(t.qualifications || t.credentials) && (
            <p className="mt-1.5 text-[13px] text-[#5B6472] leading-[1.45] m-0">
              {t.qualifications || t.credentials}
            </p>
          )}
          {t.expertise?.length > 0 && (
            <div className="mt-3.5 flex flex-wrap gap-2">
              {t.expertise.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center rounded-full bg-[#F8EDE4] text-[#003366] px-3.5 py-1.5 text-[12px] font-medium leading-none"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Key Info Summary Card */}
          <div className="mt-4 rounded-[20px] border border-[#E5DDD5] bg-white p-4 space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#6B7280]">Languages</span>
              <span className="font-semibold text-[#003366] text-right">
                {t.languages?.length ? t.languages.join(', ') : 'English, Hindi'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#6B7280]">Experience</span>
              <span className="font-semibold text-[#003366] text-right">
                {t.yearsExperience ? `${t.yearsExperience}+ Years` : 'Certified'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#6B7280]">Session</span>
              <span className="font-semibold text-[#003366] text-right">
                {t.sessionMode || 'Video call'} · {t.sessionMinutes || 50} min
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#6B7280]">Fee</span>
              <span className="font-semibold text-[#003366] text-right">
                {rupees(t.feePaise || 120000)} per session
              </span>
            </div>
          </div>

          {/* Primary Book Button */}
          <button
            type="button"
            onClick={() => focusSchedulerMobile('session')}
            className="mt-4 w-full h-[46px] rounded-full bg-[#003366] text-white text-[14px] font-semibold border-0 cursor-pointer active:scale-[0.99] transition-all"
          >
            Book a session
          </button>

          {/* About */}
          <section className="mt-7">
            <h2
              className="font-head font-bold text-[#003366] text-[20px] leading-[1.25] m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              About
            </h2>
            <p className="mt-2.5 text-[13.5px] leading-[1.65] text-[#5B6472] m-0">
              {t.fullBio || t.shortBio}
            </p>
          </section>

          {/* Pick a slot Card */}
          <section
            id="pick-slot-mobile"
            className="mt-6 rounded-[22px] border border-[#E5DDD5] bg-white p-5"
          >
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h2
                className="font-head font-bold text-[#003366] text-[20px] leading-[1.25] m-0"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Pick a slot
              </h2>
              {bookingType === 'discovery' && (
                <span className="rounded-full bg-[#F0CCA0] text-[#003366] text-[11px] font-semibold px-3 py-1">
                  15-min Free Call
                </span>
              )}
            </div>

            {slotsLoading ? (
              <div className="py-6 flex items-center justify-center">
                <PaniquillLoader variant="inline" showBrand={false} label="" size={48} />
              </div>
            ) : mobileDays.length > 0 ? (
              <>
                {/* Day Pills */}
                <div className="flex flex-wrap gap-2 mb-3">
                  {mobileDays.map((d) => {
                    const isPicked = selectedDay === d.date;
                    return (
                      <button
                        key={d.date}
                        type="button"
                        onClick={() => {
                          setSelectedDay(d.date);
                          setSelectedSlot(d.times?.[0] || null);
                          setBookingFeedback(null);
                        }}
                        aria-pressed={isPicked}
                        className={`h-[36px] px-4 rounded-full text-[12.5px] font-medium border transition-colors cursor-pointer ${
                          isPicked
                            ? 'bg-[#F0CCA0] border-[#003366] text-[#003366] font-semibold'
                            : 'bg-white border-[#003366] text-[#003366]'
                        }`}
                      >
                        {formatDayHeading(d.date)}
                      </button>
                    );
                  })}
                </div>

                {/* Time Pills */}
                <div className="flex flex-wrap gap-2 mb-4">
                  {currentDaySlots.map((slot) => {
                    const isPicked = selectedSlot?.startsAt === slot.startsAt;
                    return (
                      <button
                        key={slot.startsAt}
                        type="button"
                        onClick={() => {
                          setSelectedSlot(slot);
                          setBookingFeedback(null);
                        }}
                        aria-pressed={isPicked}
                        className={`h-[36px] px-4 rounded-full text-[12.5px] font-medium border transition-colors cursor-pointer ${
                          isPicked
                            ? 'bg-[#F0CCA0] border-[#003366] text-[#003366] font-semibold'
                            : 'bg-white border-[#003366] text-[#003366]'
                        }`}
                      >
                        {formatTime12h(slot.time)}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-[13px] text-[#5B6472] mb-4">
                No open slots right now. Please check back shortly or book a discovery call.
              </p>
            )}

            {bookingFeedback && (
              <div
                role="status"
                className={`mb-3.5 rounded-[12px] px-3.5 py-2.5 text-[12.5px] ${
                  bookingFeedback.ok
                    ? 'bg-[#e7f4ec] text-[#1f5132] border border-[#b9dfc7]'
                    : 'bg-[#fdecec] text-[#8f1d18] border border-[#f5c2c0]'
                }`}
              >
                <p className="m-0 font-medium">{bookingFeedback.text}</p>
              </div>
            )}

            <button
              type="button"
              disabled={!selectedSlot || bookingBusy}
              onClick={() => handleBook(bookingType)}
              className="w-full h-[44px] rounded-full bg-[#003366] text-white text-[13.5px] font-semibold border-0 disabled:opacity-50 cursor-pointer"
            >
              {bookingType === 'discovery' ? 'Book discovery call' : 'Book this slot'}
            </button>
          </section>

          {/* Free 15-minute discovery call Warm Gold Card */}
          {t.discoveryEnabled !== false && (
            <section className="mt-5 rounded-[22px] bg-[#F0CCA0] p-5">
              <h2
                className="font-head font-bold text-[#003366] text-[19px] leading-[1.25] m-0"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Free 15-minute discovery call
              </h2>
              <p className="mt-2 text-[13px] leading-[1.55] text-[#1f2a44] m-0">
                A short, no-pressure video chat to see if you and this therapist feel like a good fit.
              </p>
              <button
                type="button"
                disabled={bookingBusy}
                onClick={() => {
                  if (bookingType === 'discovery' && selectedSlot) {
                    handleBook('discovery');
                  } else {
                    focusSchedulerMobile('discovery');
                  }
                }}
                className="mt-4 w-full h-[44px] rounded-full bg-[#003366] text-white text-[13.5px] font-semibold border-0 cursor-pointer"
              >
                Book discovery call
              </button>
            </section>
          )}

          {/* What to expect */}
          <section className="mt-7">
            <h2
              className="font-head font-bold text-[#003366] text-[20px] leading-[1.25] m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              What to expect
            </h2>
            <p className="mt-2 text-[13.5px] leading-[1.6] text-[#5B6472] m-0">
              1. Pick a time that suits you. 2. Pay securely online. 3. Join the video call from your
              account. Free cancellation up to 24 hours before.
            </p>
            <Link
              href="/therapy"
              className="mt-4 w-full h-[46px] rounded-full border border-[#003366] bg-white text-[#003366] text-[13.5px] font-semibold flex items-center justify-center no-underline"
            >
              Back to all therapists
            </Link>
          </section>

          {/* What clients say */}
          <section className="mt-7">
            <h2
              className="font-head font-bold text-[#003366] text-[20px] leading-[1.25] m-0 mb-3"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              What clients say
            </h2>
            <div className="rounded-[18px] bg-[#F8EDE4] p-4">
              <p className="text-[13px] leading-[1.6] text-[#1f2a44] m-0">
                &ldquo;Feeling heard without judgment made every session a calm anchor in my week.&rdquo;
              </p>
              <p className="mt-2 text-[12px] font-medium text-[#5B6472] m-0">Verified Paniquill Client</p>
            </div>
          </section>
        </div>

        {/* Bottom Session Fee & CTA Bar */}
        <div className="bg-white border-t border-[#E5E7EB] px-5 py-3.5 flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-[11px] text-[#6B7280] leading-tight">Session fee</span>
            <span
              className="font-head text-[19px] font-bold text-[#003366] leading-tight"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              {rupees(t.feePaise || 120000)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => focusSchedulerMobile('session')}
            className="h-[44px] px-7 rounded-full bg-[#003366] text-white text-[13.5px] font-semibold border-0 cursor-pointer"
          >
            Book a session
          </button>
        </div>
      </div>

      {/* ── DESKTOP & TABLET VIEW (md+) ─────────────────────────────────────── */}
      <div className="hidden md:block pt-[108px] sm:pt-[118px] pb-[72px] sm:pb-[88px]">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-10">
        {/* Breadcrumb */}
        <nav
          className="flex items-center gap-2 text-[13px] text-[#606060] font-body mb-6"
          aria-label="Breadcrumb"
        >
          <Link href="/therapy" className="text-[#606060] hover:text-[#003366] transition-colors no-underline">
            Therapy
          </Link>
          <span className="text-[#9a9a9a]" aria-hidden="true">/</span>
          <span className="text-[#606060]">Therapist profile</span>
        </nav>

        {/* ─────────────────────────────────────────────────────────────
            1. Top Profile Split (Portrait + Therapist Details)
           ───────────────────────────────────────────────────────────── */}
        <section className="grid grid-cols-1 lg:grid-cols-[440px_1fr] gap-8 lg:gap-12 items-start">
          {/* Portrait */}
          <div className="w-full aspect-[4/4.35] rounded-[28px] overflow-hidden bg-[#FAF1EA]">
            {t.photoUrl ? (
              <img
                src={t.photoUrl}
                alt={t.photoAlt || t.name}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-[#FAF1EA] text-[#003366]/40 font-head text-4xl">
                {t.name?.charAt(0) || 'T'}
              </div>
            )}
          </div>

          {/* Info Column */}
          <div className="pt-1">
            <h1
              className="font-head font-bold text-[#003366] text-[34px] sm:text-[42px] leading-[1.18] tracking-[-0.01em] mb-2"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              {t.name}
            </h1>

            {(t.qualifications || t.credentials) && (
              <p className="font-body text-[#606060] text-[15px] leading-[1.5] mb-4">
                {t.qualifications || t.credentials}
              </p>
            )}

            {/* Expertise Pills */}
            {t.expertise?.length > 0 && (
              <div className="flex flex-wrap gap-2.5 mb-5">
                {t.expertise.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center rounded-full bg-[#F3EAE4] text-[#1f2a44] px-4 py-1.5 text-[13px] font-medium leading-none"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Bio */}
            <p className="font-body text-[#1f2a44] text-[15px] sm:text-[15.5px] leading-[1.7] max-w-[640px] mb-6">
              {t.fullBio || t.shortBio}
            </p>

            {/* 3 Stat Cards: Languages, Session length, Fee */}
            <div className="flex flex-wrap gap-4 mb-7">
              <div className="rounded-[18px] bg-[#FAF1EA] px-6 py-4 min-w-[155px]">
                <p className="font-body text-[12px] text-[#606060] mb-1">Languages</p>
                <p className="font-body text-[15px] font-semibold text-[#003366] mb-0">
                  {t.languages?.length ? t.languages.join(', ') : 'English, Hindi'}
                </p>
              </div>

              <div className="rounded-[18px] bg-[#FAF1EA] px-6 py-4 min-w-[155px]">
                <p className="font-body text-[12px] text-[#606060] mb-1">Session length</p>
                <p className="font-body text-[15px] font-semibold text-[#003366] mb-0">
                  {t.sessionMinutes || 50} minutes
                </p>
              </div>

              <div className="rounded-[18px] bg-[#FAF1EA] px-6 py-4 min-w-[155px]">
                <p className="font-body text-[12px] text-[#606060] mb-1">Fee</p>
                <p className="font-body text-[15px] font-semibold text-[#003366] mb-0">
                  {rupees(t.feePaise || 120000)}
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => focusScheduler('session')}
                className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white border-[1.5px] border-[#003366] px-7 py-2.5 text-[14px] font-medium hover:bg-[#002244] hover:shadow-[0_6px_16px_rgba(0,51,102,0.18)] transition-all cursor-pointer"
              >
                Book a session
              </button>

              {t.discoveryEnabled !== false && (
                <button
                  type="button"
                  onClick={() => focusScheduler('discovery')}
                  className="inline-flex items-center justify-center rounded-full bg-transparent text-[#003366] border-[1.5px] border-[#003366] px-7 py-2.5 text-[14px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-all cursor-pointer"
                >
                  Free 15-min discovery call
                </button>
              )}
            </div>
          </div>
        </section>

        {/* ─────────────────────────────────────────────────────────────
            2. Scheduling Split ("Pick a date and time" + "15-minute discovery call")
           ───────────────────────────────────────────────────────────── */}
        <section
          id="pick-slot"
          className="mt-10 sm:mt-12 grid grid-cols-1 lg:grid-cols-[1.78fr_1fr] gap-6 lg:gap-7 items-start"
        >
          {/* Left Card: Pick a date and time */}
          <div className="rounded-[24px] bg-[#FAF1EA] p-7 sm:p-10">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-1.5">
              <h2
                className="font-head font-bold text-[#003366] text-[24px] sm:text-[26px] leading-[1.25] mb-0"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Pick a date and time
              </h2>

              {slotsData?.calendarSynced && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[11.5px] font-medium text-[#2e6b3f]">
                  <span className="w-2 h-2 rounded-full bg-[#2e6b3f]" aria-hidden="true" />
                  Google Calendar synced
                </span>
              )}
            </div>

            {/* Month Header + Navigation */}
            <div className="flex items-center justify-between max-w-[380px] mb-5">
              <p className="font-body text-[13.5px] text-[#606060] mb-0">
                {monthLabel} <span aria-hidden="true">·</span> times shown in IST
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="w-7 h-7 rounded-full flex items-center justify-center bg-white/75 text-[#003366] hover:bg-white transition-colors border-0 p-0 cursor-pointer text-sm leading-none"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  className="w-7 h-7 rounded-full flex items-center justify-center bg-white/75 text-[#003366] hover:bg-white transition-colors border-0 p-0 cursor-pointer text-sm leading-none"
                >
                  ›
                </button>
              </div>
            </div>

            {/* Monthly Calendar Grid (M T W T F S S) */}
            <div className="max-w-[380px]">
              <div className="grid grid-cols-7 gap-x-2 gap-y-2 text-center mb-2">
                {WEEKDAY_HEADERS.map((wd, idx) => (
                  <span key={idx} className="text-[12px] font-medium text-[#9a9a9a]">
                    {wd}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-x-2 gap-y-2 text-center">
                {calendarCells.map((cell, idx) => {
                  if (!cell) {
                    return <div key={`empty-${idx}`} className="h-[42px] sm:h-[44px]" />;
                  }
                  const daySlots = availableByDate.get(cell.iso);
                  const hasSlots = Boolean(daySlots && daySlots.length > 0);
                  const isSelected = selectedDay === cell.iso;

                  return (
                    <div key={cell.iso} className="flex items-center justify-center">
                      <button
                        type="button"
                        disabled={!hasSlots}
                        onClick={() => {
                          setSelectedDay(cell.iso);
                          setSelectedSlot(daySlots[0] || null);
                          setBookingFeedback(null);
                        }}
                        className={`w-[42px] h-[42px] sm:w-[44px] sm:h-[44px] aspect-square shrink-0 p-0 leading-none rounded-full text-[13.5px] font-body flex items-center justify-center border-0 transition-all ${
                          isSelected
                            ? 'bg-[#003366] text-white font-semibold shadow-sm cursor-pointer'
                            : hasSlots
                            ? 'bg-[#F0CCA0] text-[#003366] font-semibold hover:bg-[#e5be8d] cursor-pointer'
                            : 'bg-transparent text-[#b8aba2] font-normal cursor-default'
                        }`}
                        aria-label={`${cell.iso}${hasSlots ? `, ${daySlots.length} slots available` : ', unavailable'}`}
                        aria-pressed={isSelected}
                      >
                        {cell.day}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Slots for Selected Day */}
            <div className="mt-6">
              <p className="font-body text-[13.5px] font-semibold text-[#003366] mb-3">
                {selectedDay
                  ? `Slots on ${formatDayHeading(selectedDay)}`
                  : slotsLoading
                  ? 'Checking available slots…'
                  : 'Select an available date'}
              </p>

              {slotsLoading ? (
                <div className="py-6 flex items-center justify-center">
                  <PaniquillLoader variant="inline" showBrand={false} label="" size={56} />
                </div>
              ) : currentDaySlots.length > 0 ? (
                <div className="flex flex-wrap gap-2.5">
                  {currentDaySlots.map((slot) => {
                    const isPicked = selectedSlot?.startsAt === slot.startsAt;
                    return (
                      <button
                        key={slot.startsAt}
                        type="button"
                        onClick={() => {
                          setSelectedSlot(slot);
                          setBookingFeedback(null);
                        }}
                        className={`rounded-full px-5 py-2 text-[13.5px] font-body border transition-all cursor-pointer ${
                          isPicked
                            ? 'bg-[#F0CCA0] border-[#F0CCA0] text-[#003366] font-semibold'
                            : 'bg-white border-transparent text-[#003366] font-medium hover:border-[#003366]/30'
                        }`}
                        aria-pressed={isPicked}
                      >
                        {formatTime12h(slot.time)}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="font-body text-[13.5px] text-[#606060] mb-0">
                  {slotsLoading
                    ? 'Loading live availability…'
                    : 'No open slots on this date. Pick any highlighted date on the calendar.'}
                </p>
              )}
            </div>

            {/* Sync / Availability Note */}
            <p className="font-body text-[12px] text-[#606060] mt-5 mb-5">
              {slotsData?.calendarSynced
                ? 'Live availability synced directly with the therapist’s Google Calendar.'
                : 'Real availability comes directly from the therapist’s linked Google Calendar schedule.'}
            </p>

            {/* Booking Feedback Banner */}
            {bookingFeedback && (
              <div
                role="status"
                className={`mb-5 rounded-[12px] px-4 py-3 text-[13.5px] ${
                  bookingFeedback.ok
                    ? 'bg-[#e7f4ec] text-[#1f5132] border border-[#b9dfc7]'
                    : 'bg-[#fdecec] text-[#8f1d18] border border-[#f5c2c0]'
                }`}
              >
                <p className="mb-0 font-medium">{bookingFeedback.text}</p>
                {bookingFeedback.ok && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-3">
                    {bookingFeedback.googleCalendarUrl && (
                      <a
                        href={bookingFeedback.googleCalendarUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#003366] !text-white text-white px-4 py-1.5 text-[12.5px] font-medium no-underline hover:bg-[#002244]"
                      >
                        Add to Google Calendar ↗
                      </a>
                    )}
                    <Link
                      href="/account/sessions"
                      className="text-[13px] font-semibold text-[#003366] underline"
                    >
                      View in My Sessions →
                    </Link>
                  </div>
                )}
              </div>
            )}

            {/* Primary CTA Button */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!selectedSlot || bookingBusy}
                onClick={() => handleBook(bookingType)}
                className={`inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white border-[1.5px] border-[#003366] px-7 py-2.5 text-[14px] font-medium hover:bg-[#002244] hover:shadow-[0_6px_16px_rgba(0,51,102,0.18)] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer ${
                  bookingBusy ? 'is-loading' : ''
                }`}
              >
                {bookingType === 'discovery' ? 'Book discovery call' : 'Book full session'}
              </button>

              {bookingType === 'discovery' && (
                <button
                  type="button"
                  onClick={() => setBookingType('session')}
                  className="bg-transparent border-0 text-[13px] font-medium text-[#003366] underline cursor-pointer px-2 py-1"
                >
                  Switch to full session ({rupees(t.feePaise || 120000)})
                </button>
              )}
            </div>
          </div>

          {/* Right Card: 15-minute discovery call */}
          {t.discoveryEnabled !== false && (
            <aside className="rounded-[24px] bg-[#F4ECE6] p-7 sm:p-10">
              <span className="inline-flex items-center rounded-full bg-[#F0CCA0] text-[#003366] px-3.5 py-1 text-[12px] font-semibold leading-none mb-4">
                Free
              </span>

              <h2
                className="font-head font-bold text-[#003366] text-[22px] sm:text-[24px] leading-[1.25] mb-3"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                15-minute discovery call
              </h2>

              <p className="font-body text-[13.5px] sm:text-[14px] text-[#1f2a44] leading-[1.62] mb-4">
                A short, no-pressure video chat to see if you and this therapist feel like a good fit
                before booking a full session.
              </p>

              <ul className="font-body text-[13.5px] text-[#1f2a44] space-y-1.5 list-disc pl-4 mb-6">
                <li>15 minutes, free</li>
                <li>Video call from your account</li>
                <li>No payment needed</li>
                <li>Cancel free up to 24 hours before</li>
              </ul>

              <button
                type="button"
                disabled={bookingBusy}
                onClick={() => {
                  if (bookingType === 'discovery' && selectedSlot) {
                    handleBook('discovery');
                  } else {
                    focusScheduler('discovery');
                  }
                }}
                className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white border-[1.5px] border-[#003366] px-7 py-2.5 text-[14px] font-medium hover:bg-[#002244] hover:shadow-[0_6px_16px_rgba(0,51,102,0.18)] transition-all cursor-pointer"
              >
                Book discovery call
              </button>
            </aside>
          )}
        </section>

        {/* ─────────────────────────────────────────────────────────────
            3. "What to expect" Bottom Banner
           ───────────────────────────────────────────────────────────── */}
        <section className="mt-7 sm:mt-8 rounded-[24px] bg-[#F4ECE6] px-7 py-7 sm:px-10 sm:py-8">
          <h2
            className="font-head font-bold text-[#003366] text-[20px] sm:text-[22px] leading-[1.25] mb-2"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            What to expect
          </h2>
          <p className="font-body text-[14px] sm:text-[14.5px] text-[#1f2a44] leading-[1.65] mb-0">
            1. Pick a time that suits you.&nbsp;&nbsp; 2. Pay securely online.&nbsp;&nbsp; 3. Join the
            video call from your account. Free cancellation up to 24 hours before.
          </p>
        </section>
      </div>
      </div>
    </div>
  );
}

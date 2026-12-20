'use client';
import Link from 'next/link';

const TOOL_LINKS = [
  {
    id: 'anxiety-meter',
    title: 'Anxiety Meter Test',
    subtitle: 'Check in on how you feel.',
    href: '/tools/anxiety-meter',
  },
  {
    id: 'sample-journal',
    title: 'Sample Journal Pages',
    subtitle: 'Peek inside the journal.',
    href: '/tools/sample-journal',
  },
  {
    id: 'reflection-prompts',
    title: 'Reflection Prompts',
    subtitle: 'One question a day.',
    href: '/tools/reflection-prompts',
  },
  {
    id: 'mood-mirror',
    title: 'Mood Mirror',
    subtitle: 'Name how you feel.',
    href: '/tools/mood-mirror',
  },
];

export default function FreeToolShell({
  activeToolId,
  eyebrow,
  title,
  subtitle,
  badges = [],
  heroImage,
  heroAlt,
  children,
}) {
  return (
      <div className="w-full bg-[#FAF1EA] md:bg-white text-[#003366] font-body antialiased selection:bg-[#f8ede4] selection:text-[#003366] pt-[68px]">
        {/* ─────────────────────────────────────────────────────────────
          1. Shared Peach Hero Section (1280px inner width matching Header)
         ───────────────────────────────────────────────────────────── */}
              <section className="w-full bg-[#FAF1EA] pt-5 pb-6 md:py-[72px]">
                <div className="max-w-[1440px] mx-auto px-5 sm:px-10 md:px-14 lg:px-20">
                  <Link
                    href="/journal-hub"
                    className="md:hidden inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#003366] mb-3 no-underline"
                  >
                    <span aria-hidden="true">←</span> Back to Hub
                  </Link>
                  <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-5 lg:gap-16 items-center">
                    {/* Left Copy */}
                    <div>
                        <p className="hidden md:block font-body text-[11.5px] font-semibold uppercase tracking-[0.14em] text-[#003366] mb-3.5">
                          {eyebrow}
                        </p>
                        <h1
                          className="font-head font-bold text-[#003366] text-[30px] sm:text-[46px] lg:text-[52px] leading-[1.14] tracking-[-0.01em] mb-3 md:mb-4"
                          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                        >
                          {title}
                        </h1>
                          <p className="font-body text-[#1f2a44] text-[13.5px] sm:text-[16px] leading-[1.6] max-w-[520px] mb-4 md:mb-6">
                            {subtitle}
                          </p>

                          {badges.length > 0 && (
                            <div className="flex flex-wrap gap-2 md:gap-2.5">
                              {badges.map((badge) => (
                                <span
                                  key={badge}
                                  className="inline-flex items-center rounded-full border border-[#003366]/60 md:border-[#003366]/45 bg-white px-3.5 md:px-4 py-1.5 text-[12px] md:text-[12.5px] font-medium text-[#003366] leading-none"
                                >
                                  {badge}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Right Visual Card */}
                          <div className="w-full aspect-[16/10] rounded-[20px] md:rounded-[24px] overflow-hidden bg-[#DDE1E4] shadow-[0_6px_22px_rgba(0,0,0,0.05)]">
                            {heroImage ? (
                              <img
                                src={heroImage}
                                alt={heroAlt || title}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#003366]/60 text-sm">
                                Paniquill Free Tool
                              </div>
                            )}
                          </div>
                        </div>
                    </div>
                  </section>

                  {/* ─────────────────────────────────────────────────────────────
          2. Tool-Specific Interactive Content (1280px aligned container)
         ───────────────────────────────────────────────────────────── */}
                    <div className="max-w-[1440px] mx-auto px-5 sm:px-10 md:px-14 lg:px-20 pt-3 md:pt-[72px] pb-12 sm:pb-[96px]">
                      {children}

                      {/* ───────────────────────────────────────────────────────────
            3. Shared "Where to go from here" Section (128px gap)
           ─────────────────────────────────────────────────────────── */}
                        <section className="mt-10 sm:mt-[128px]">
                          <h2
                            className="font-head font-bold text-[#003366] text-[24px] sm:text-[34px] leading-[1.2] mb-5 sm:mb-7"
                            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                          >
                            Where to go from here
                          </h2>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-7">
                              {/* Left Navy Card */}
                                <div className="rounded-[20px] sm:rounded-[22px] bg-[#003366] text-white p-6 sm:p-11 flex flex-col justify-between min-h-[200px] sm:min-h-[238px]">
                                  <div>
                                    <h3
                                      className="font-head font-bold !text-white text-white text-[21px] sm:text-[26px] leading-[1.25] mb-2.5 sm:mb-3"
                                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                                    >
                                      Keep writing with the journal
                                    </h3>
                                      <p className="font-body text-white/85 text-[13.5px] sm:text-[15px] leading-[1.6] max-w-[460px] mb-5 sm:mb-7">
                                        A 90-day guided journal with prompts, worksheets and grounding exercises.
                                      </p>
                                  </div>
                                  <Link
                                    href="/shop"
                                    className="inline-flex items-center justify-center self-start rounded-full bg-white !text-[#003366] text-[#003366] px-6 sm:px-7 py-2.5 text-[13.5px] sm:text-[14px] font-medium hover:bg-[#f8ede4] transition-colors no-underline"
                                  >
                                    Explore the journal
                                  </Link>
                                </div>

                                {/* Right Peach Card */}
                                  <div className="rounded-[20px] sm:rounded-[22px] bg-white md:bg-[#FAF1EA] text-[#003366] p-6 sm:p-11 flex flex-col justify-between min-h-[200px] sm:min-h-[238px]">
                                    <div>
                                      <h3
                                        className="font-head font-bold text-[#003366] text-[21px] sm:text-[26px] leading-[1.25] mb-2.5 sm:mb-3"
                                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                                      >
                                        Talk to a therapist
                                      </h3>
                                        <p className="font-body text-[#1f2a44] text-[13.5px] sm:text-[15px] leading-[1.6] max-w-[460px] mb-5 sm:mb-7">
                                          Get matched with a certified therapist in your language and budget.
                                        </p>
                                    </div>
                                    <Link
                                      href="/therapy"
                                      className="inline-flex items-center justify-center self-start rounded-full bg-[#003366] !text-white text-white px-6 sm:px-7 py-2.5 text-[13.5px] sm:text-[14px] font-medium hover:bg-[#002244] transition-colors no-underline"
                                    >
                                      Match me with a therapist
                                    </Link>
                                  </div>
                                </div>
                              </section>

                              {/* ───────────────────────────────────────────────────────────
            4. Shared "More free tools" 4-Card Switcher (112px gap)
           ─────────────────────────────────────────────────────────── */}
                                <section className="mt-10 sm:mt-[112px]">
                                  <h2
                                    className="font-head font-bold text-[#003366] text-[22px] sm:text-[28px] leading-[1.25] mb-4 sm:mb-6"
                                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                                  >
                                    More free tools
                                  </h2>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6">
                                      {TOOL_LINKS.map((tool) => {
                                        const isCurrent = tool.id === activeToolId;
                                        if (isCurrent) {
                                          return (
                                            <div
                                              key={tool.id}
                                              aria-current="page"
                                              className="rounded-[18px] bg-[#F3CFA0] px-5 sm:px-7 py-4 sm:py-6 sm:min-h-[116px] flex flex-col justify-center"
                                            >
                                              <p
                                                className="font-head font-bold text-[#003366] text-[17px] sm:text-[19px] leading-[1.28] mb-1"
                                                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                                              >
                                                {tool.title}
                                              </p>
                                                <p className="font-body text-[12.5px] sm:text-[13.5px] text-[#003366]/80 mb-0">
                                                  You are here
                                                </p>
                                            </div>
                                          );
                                        }
                                        return (
                                          <Link
                                            key={tool.id}
                                            href={tool.href}
                                            className="rounded-[18px] bg-white md:bg-[#FAF1EA] hover:bg-[#f2e4d8] px-5 sm:px-7 py-4 sm:py-6 sm:min-h-[116px] flex flex-col justify-center transition-colors no-underline"
                                          >
                                            <p
                                              className="font-head font-bold text-[#003366] text-[17px] sm:text-[19px] leading-[1.28] mb-1"
                                              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                                            >
                                              {tool.title}
                                            </p>
                                              <p className="font-body text-[12.5px] sm:text-[13.5px] text-[#606060] mb-0">
                                                {tool.subtitle}
                                              </p>
                                          </Link>
                                        );
                                      })}
                                    </div>
                                </section>
                            </div>
                          </div>
                          );
}

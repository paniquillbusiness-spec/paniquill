'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import AccountShell from '../../../components/AccountShell';

const MOOD_BARS = [
  { day: 'Mon', pct: 46 },
  { day: 'Tue', pct: 74 },
  { day: 'Wed', pct: 34 },
  { day: 'Thu', pct: 92 },
  { day: 'Fri', pct: 64 },
  { day: 'Sat', pct: 80 },
  { day: 'Sun', pct: 54 },
];

export default function AccountProgressPage() {
  return (
    <AccountShell activeTab="progress" title="My progress">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 items-stretch">
        {/* Card 1: Mood, last 7 days */}
        <article className="rounded-[22px] bg-[#F8EDE4] p-6 sm:p-7 flex flex-col justify-between md:col-span-2 lg:col-span-1">
          <div>
            <h2 className="font-serif font-bold text-[22px] sm:text-[24px] text-[#003366] m-0 mb-5 [font-family:'Playfair_Display',serif]">
              Mood, last 7 days
            </h2>

            <div className="flex items-end justify-between gap-2.5 h-[126px] mb-3.5 px-1">
              {MOOD_BARS.map((bar, idx) => (
                <div key={bar.day} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5">
                  <motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{
                      delay: idx * 0.05,
                      duration: 0.42,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ height: `${bar.pct}%`, transformOrigin: 'bottom' }}
                    className="w-full max-w-[34px] rounded-[8px] bg-[#003366]"
                    title={`${bar.day}: ${bar.pct}%`}
                  />
                </div>
              ))}
            </div>
          </div>

          <p className="text-[12.5px] text-[#6B7280] m-0">Sample chart. Private to you.</p>
        </article>

        {/* Card 2: Anxiety Meter */}
        <article className="rounded-[22px] bg-[#F8EDE4] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-serif font-bold text-[22px] sm:text-[24px] text-[#003366] m-0 mb-3 [font-family:'Playfair_Display',serif]">
              Anxiety Meter
            </h2>
            <p className="text-[14.5px] font-medium text-[#003366] m-0 mb-1.5">
              Last result: Mild (sample)
            </p>
            <p className="text-[13.5px] text-[#4B5563] leading-relaxed m-0">
              This is a self-check, not a diagnosis.
            </p>
          </div>

          <Link
            href="/tools/anxiety-meter"
            className="self-start inline-flex items-center justify-center rounded-full bg-white border border-[#003366] text-[#003366] px-5 h-[40px] text-[13px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
          >
            Take check-in
          </Link>
        </article>

        {/* Card 3: Journaling Streak */}
        <article className="rounded-[22px] bg-[#F3CFA0] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-serif font-bold text-[22px] sm:text-[24px] text-[#003366] m-0 mb-3 [font-family:'Playfair_Display',serif]">
              Journaling
            </h2>
            <p className="text-[15px] font-medium text-[#003366] m-0">
              5-day streak (sample)
            </p>
          </div>

          <Link
            href="/tools/reflection-prompts"
            className="self-start inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white px-5 h-[40px] text-[13px] font-medium hover:bg-[#002244] transition-colors no-underline"
          >
            Write today&apos;s prompt
          </Link>
        </article>
      </div>
    </AccountShell>
  );
}

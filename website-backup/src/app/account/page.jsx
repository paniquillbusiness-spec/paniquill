'use client';

import Link from 'next/link';
import AccountShell from '../../components/AccountShell';
import { useAuth } from '../../lib/auth';

const MINI_BARS = [42, 68, 35, 86, 60, 74, 52];

export default function AccountOverviewPage() {
  const { user, loggedIn } = useAuth();
  const displayName = user?.name || 'Calm Seeker';
  const firstName = displayName.split(' ')[0];

  return (
    <AccountShell
      activeTab="overview"
      title={`Welcome back, ${firstName}`}
      subtitle="A quiet snapshot of your plan, orders, progress, and privacy settings."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
        {/* 1. Current Plan Card */}
        <article className="rounded-[22px] bg-[#F8EDE4] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#6B7280] m-0 mb-1.5">
              Current plan
            </p>
            <h2 className="font-serif font-bold text-[24px] sm:text-[26px] text-[#003366] m-0 mb-1 [font-family:'Playfair_Display',serif]">
              Free trial
            </h2>
            <p className="text-[14px] font-medium text-[#003366] m-0 mb-3">
              5 days left of your 7-day trial
            </p>
            <div className="w-full h-[7px] rounded-full bg-white overflow-hidden">
              <div className="h-full w-[30%] rounded-full bg-[#003366]" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/account/plan"
              className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white px-6 h-[40px] text-[13px] font-medium hover:bg-[#002244] transition-colors no-underline"
            >
              Manage plan
            </Link>
            <Link
              href="/hub"
              className="inline-flex items-center justify-center rounded-full bg-white border border-[#003366] text-[#003366] px-5 h-[40px] text-[13px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
            >
              Open Journal Hub
            </Link>
          </div>
        </article>

        {/* 2. Progress Snapshot Card */}
        <article className="rounded-[22px] bg-[#F8EDE4] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="font-serif font-bold text-[22px] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
                My progress
              </h2>
              <span className="px-3 py-1 rounded-full bg-[#F3CFA0] text-[#003366] text-[11.5px] font-semibold">
                5-day streak
              </span>
            </div>
            <div className="flex items-end gap-2 h-[74px] mb-2" aria-hidden="true">
              {MINI_BARS.map((h, i) => (
                <div
                  key={i}
                  style={{ height: `${h}%` }}
                  className="flex-1 rounded-[7px] bg-[#003366]"
                />
              ))}
            </div>
            <p className="text-[12.5px] text-[#4B5563] m-0">
              Anxiety Meter last result: Mild (sample) · Private to you.
            </p>
          </div>

          <Link
            href="/account/progress"
            className="self-start inline-flex items-center justify-center rounded-full bg-white border border-[#003366] text-[#003366] px-5 h-[40px] text-[13px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
          >
            View progress
          </Link>
        </article>

        {/* 3. Recent Orders Card */}
        <article className="rounded-[22px] bg-[#F8EDE4] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-serif font-bold text-[22px] text-[#003366] m-0 mb-3 [font-family:'Playfair_Display',serif]">
              Recent orders
            </h2>
            <div className="space-y-2.5">
              <div className="rounded-[14px] bg-white px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#003366] m-0 truncate">
                    Order #PQ-1001
                  </p>
                  <p className="text-[12px] text-[#6B7280] m-0 truncate">
                    Anxiety Management Journal
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#F3CFA0] text-[#003366] text-[11.5px] font-semibold shrink-0">
                  Shipped
                </span>
              </div>
            </div>
          </div>

          <Link
            href="/account/orders"
            className="self-start inline-flex items-center justify-center rounded-full bg-white border border-[#003366] text-[#003366] px-5 h-[40px] text-[13px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
          >
            View all orders
          </Link>
        </article>

        {/* 4. Profile & Privacy Card */}
        <article className="rounded-[22px] bg-[#F8EDE4] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-serif font-bold text-[22px] text-[#003366] m-0 mb-2 [font-family:'Playfair_Display',serif]">
              Profile &amp; privacy
            </h2>
            <p className="text-[13.5px] text-[#003366] font-medium m-0">{displayName}</p>
            <p className="text-[13px] text-[#4B5563] m-0 mt-0.5">
              {user?.email || (loggedIn ? 'Verified account' : 'Sign in to sync your personal data')}
            </p>
            <p className="text-[12.5px] text-[#6B7280] m-0 mt-2">
              Your journal entries, moods, and companion chats remain private to you.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/account/profile"
              className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white px-5 h-[40px] text-[13px] font-medium hover:bg-[#002244] transition-colors no-underline"
            >
              Edit profile
            </Link>
            <Link
              href="/account/data"
              className="inline-flex items-center justify-center rounded-full bg-white border border-[#003366] text-[#003366] px-5 h-[40px] text-[13px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
            >
              My data
            </Link>
          </div>
        </article>
      </div>
    </AccountShell>
  );
}

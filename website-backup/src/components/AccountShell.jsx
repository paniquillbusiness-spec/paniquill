'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';

export const ACCOUNT_TABS = [
  { id: 'overview', label: 'Overview', mobileLabel: 'Overview', href: '/account' },
  { id: 'progress', label: 'My progress', mobileLabel: 'Progress', href: '/account/progress' },
  { id: 'plan', label: 'My plan', mobileLabel: 'Plan', href: '/account/plan' },
  { id: 'orders', label: 'My orders', mobileLabel: 'Orders', href: '/account/orders' },
  { id: 'profile', label: 'My profile', mobileLabel: 'Profile', href: '/account/profile' },
  { id: 'data', label: 'My data', mobileLabel: 'Data', href: '/account/data' },
];

export default function AccountShell({ activeTab, title, subtitle, children }) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      className="w-full bg-white text-[#111827] [font-family:'Poppins',sans-serif] pt-[96px] sm:pt-[112px] pb-[72px] sm:pb-[96px]"
      aria-labelledby="account-page-heading"
    >
      <div className="max-w-[90%] mx-auto px-2 sm:px-6 md:px-10">
        <h1
          id="account-page-heading"
          className="font-serif font-bold text-[30px] sm:text-[36px] lg:text-[42px] leading-[1.18] text-[#003366] m-0 mb-4 sm:mb-5 [font-family:'Playfair_Display',serif]"
        >
          {title}
        </h1>

        {/* Responsive Pill Tab Bar */}
        <nav aria-label="Account sections" className="mb-6 sm:mb-7">
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {ACCOUNT_TABS.map((tab) => {
              const isActive = tab.id === activeTab;
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center justify-center rounded-full px-4 sm:px-5 h-[36px] text-[12.5px] sm:text-[13px] transition-all no-underline ${
                    isActive
                      ? 'bg-[#F3CFA0] text-[#003366] font-semibold shadow-[0_2px_8px_rgba(0,51,102,0.06)]'
                      : 'bg-[#F8EDE4] text-[#003366]/85 font-medium hover:bg-[#EFE0D2] hover:text-[#003366]'
                  }`}
                >
                  <span className="sm:hidden">{tab.mobileLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {subtitle && (
          <p className="text-[13.5px] sm:text-[14px] text-[#4B5563] leading-relaxed m-0 mb-6">
            {subtitle}
          </p>
        )}

        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      </div>
    </section>
  );
}

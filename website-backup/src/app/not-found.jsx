import Link from 'next/link';

export const metadata = {
  title: 'Page Not Found — Paniquill',
};

export default function NotFound() {
  return (
    <div className="w-full pt-[68px]">
      <section className="w-full bg-[#F8EDE4] min-h-[560px] sm:min-h-[594px] flex flex-col items-center justify-center text-center px-6 py-20">
        <p
          className="font-head font-bold text-[#003366] text-[88px] sm:text-[116px] leading-none tracking-[-0.02em] mb-5"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          404
        </p>

        <h1
          className="font-head font-bold text-[#003366] text-[26px] sm:text-[32px] leading-[1.25] max-w-[820px] mb-3.5"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          This page took a deep breath and wandered off
        </h1>

        <p className="font-body text-[#606060] text-[15.5px] sm:text-[16.5px] leading-[1.6] mb-8">
          Let us help you find your way back.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white border-[1.5px] border-[#003366] px-8 py-3 text-[14.5px] font-medium hover:bg-[#002244] hover:shadow-[0_6px_16px_rgba(0,51,102,0.18)] transition-all no-underline"
          >
            Back to home
          </Link>
          <Link
            href="/shop"
            className="inline-flex items-center justify-center rounded-full bg-transparent text-[#003366] border-[1.5px] border-[#003366] px-8 py-3 text-[14.5px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-all no-underline"
          >
            Shop
          </Link>
        </div>
      </section>
    </div>
  );
}

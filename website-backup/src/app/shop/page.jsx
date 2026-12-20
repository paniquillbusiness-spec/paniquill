'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Carousel from '../../components/Carousel';
import { useCart } from '../../lib/cart';
import { SITE } from '../../lib/site';

const MOBILE_REVIEWS = [
  {
    quote:
      'This journal has helped me understand my anxiety in ways I never could. It’s like a safe space I carry with me.',
    author: 'Ananya, Bengaluru',
  },
  {
    quote:
      'Five minutes before sleep with these prompts calms my racing thoughts better than anything else I’ve tried.',
    author: 'Rohan, Mumbai',
  },
  {
    quote:
      'Gifted the Care in a Box to my sister during exam season — the cards and keepsakes made her week.',
    author: 'Meera, Hyderabad',
  },
  {
    quote:
      'The daily grounding worksheets feel like sitting with a kind therapist. I finally look forward to my evening check-in.',
    author: 'Kavya, Pune',
  },
  {
    quote:
      'Thoughtful paper quality and gentle structure that never feels overwhelming, even on hard days.',
    author: 'Siddharth, Delhi',
  },
];

const MOBILE_TRUST_PILLS = [
  'Thoughtfully designed',
  'Therapist approved',
  'Pan India delivery',
  'Loved by 100+ journalers',
];

const TRUST_ITEMS = [
  {
    icon: '/images/product/ui/trust-designed.png',
    lines: ['Thoughtfully', 'Designed'],
  },
  {
    icon: '/images/product/ui/trust-therapist.png',
    lines: ['Therapist', 'Approved'],
  },
  {
    icon: '/images/product/ui/trust-loved.png',
    lines: ['Loved By', '100+ Journalers'],
  },
  {
    icon: '/images/product/ui/trust-delivery.png',
    lines: ['Pan India', 'Delivery'],
  },
];

const defaultJournal = {
  id: 'prod-journal',
  slug: 'anxiety-management-journal',
  name: 'Anxiety Management Journal',
  tagline: 'Turning Panic into Pages',
  pricePaise: 170000,
  mrpPaise: 250000,
  stock: 10,
  image: '/images/shop-journal.jpg',
};

const defaultBox = {
  id: 'prod-box',
  slug: 'care-in-a-box',
  name: 'Care In A Box',
  tagline: 'A Gentle Hug in a Box',
  pricePaise: 29900,
  mrpPaise: 49900,
  stock: 10,
  image: '/images/shop-care-box.jpg',
};

const defaultBundle = {
  id: 'prod-bundle',
  slug: 'complete-healing-bundle',
  name: 'Complete Healing Bundle',
  tagline: 'Journal + Care Box',
  pricePaise: 249900,
  mrpPaise: 349900,
  stock: 10,
  image: '/images/shop-bundle.png',
};

export default function ShopPage() {
  const router = useRouter();
  const { add } = useCart();
  const [products, setProducts] = useState([]);
  const [addedSlug, setAddedSlug] = useState('');
  const [reviewDot, setReviewDot] = useState(0);
  const reviewTrackRef = useRef(null);

  const scrollReviewsTo = (idx) => {
    const el = reviewTrackRef.current;
    if (!el || !el.firstElementChild) return;
    const gap = window.innerWidth >= 1024 ? 36 : 24;
    const step = el.firstElementChild.offsetWidth + gap;
    el.scrollTo({ left: idx * step, behavior: 'smooth' });
    setReviewDot(idx);
  };

  const handleReviewsScroll = () => {
    const el = reviewTrackRef.current;
    if (!el || !el.firstElementChild) return;
    const gap = window.innerWidth >= 1024 ? 36 : 24;
    const step = el.firstElementChild.offsetWidth + gap;
    if (step <= 0) return;
    const next = Math.min(2, Math.max(0, Math.round(el.scrollLeft / step)));
    setReviewDot(next);
  };

  useEffect(() => {
    fetch(`${SITE.apiBase}/products`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setProducts(data);
        }
      })
      .catch(() => { });
  }, []);

  const journalItem = products.find((p) => p.slug.includes('journal') && !p.slug.includes('bundle')) || defaultJournal;
  const boxItem = products.find((p) => p.slug.includes('box') && !p.slug.includes('bundle')) || defaultBox;
  const bundleItem = products.find((p) => p.slug.includes('bundle')) || defaultBundle;
  const featuredSlugs = new Set([journalItem.slug, boxItem.slug, bundleItem.slug]);
  const extraProducts = products.filter((p) => p.active !== false && !featuredSlugs.has(p.slug));

  const handleBuyNow = (product) => {
    add(product);
    router.push('/cart');
  };

  const handleAddToCart = (product) => {
    add(product);
    setAddedSlug(product.slug);
    setTimeout(() => setAddedSlug((prev) => (prev === product.slug ? '' : prev)), 1500);
  };

  return (
    <div className="w-full bg-white [font-family:'Poppins',sans-serif]">

      {/* ── MOBILE SHOP LAYOUT (< md, matches Shop/Mobile.png exactly) ── */}
      <div className="md:hidden">
        {/* 01 Mobile Hero + Stacked Product Cards */}
        <section className="w-full bg-[#F8EDE4] pt-[84px] pb-8 px-5" aria-labelledby="shop-title-mobile">
          <p className="text-[11.5px] font-semibold tracking-[0.06em] uppercase text-[#D4533B] m-0">
            CHOOSE WHAT YOU NEED TODAY
          </p>
          <h1
            id="shop-title-mobile"
            className="font-serif font-bold text-[32px] leading-[1.16] text-[#003366] mt-1.5 mb-5 [font-family:'Playfair_Display',serif]"
          >
            Your Healing. Your Way
          </h1>

          <div className="flex flex-col gap-5">
            {[
              {
                item: journalItem,
                badge: 'BEST SELLER',
                img: '/images/product/journal-main.webp',
                tagline: 'Turning Panic into Pages',
                title: 'Anxiety Management Journal',
                price: '₹1,700',
                mrp: '₹2,500',
                tag: '32% Off',
              },
              {
                item: boxItem,
                badge: 'PERFECT GIFT',
                img: '/images/product/care-box/care-box-1.jpg',
                tagline: 'A Gentle Hug in a Box',
                title: 'Care in a Box',
                price: '₹299',
                mrp: '₹499',
                tag: 'Save ₹200',
              },
            ].map((card) => (
              <article
                key={card.title}
                className="rounded-[24px] bg-white border border-[#EFE2D8] overflow-hidden shadow-[0_6px_22px_rgba(0,51,102,0.04)]"
              >
                <Link
                  href={`/shop/${card.item.slug}`}
                  className="relative block w-full aspect-[4/3.6] bg-[#FAF3EB] overflow-hidden"
                >
                  <img
                    src={card.img}
                    alt={card.title}
                    className="w-full h-full object-cover block"
                  />
                  <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#F3CFA0] text-[#003366] text-[10.5px] font-semibold uppercase tracking-[0.04em]">
                    {card.badge}
                  </span>
                </Link>

                <div className="p-5">
                  <p className="text-[12px] text-[#6B7280] m-0 mb-1">{card.tagline}</p>
                  <h2 className="font-serif font-bold text-[22px] leading-[1.2] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
                    <Link href={`/shop/${card.item.slug}`} className="text-[#003366] no-underline hover:underline">
                      {card.title}
                    </Link>
                  </h2>

                  <div className="flex items-center gap-3 mt-2.5 mb-4">
                    <strong className="font-serif font-bold text-[22px] text-[#003366] leading-none [font-family:'Playfair_Display',serif]">
                      {card.price}
                    </strong>
                    <del className="text-[14px] text-[#6B7280] leading-none">{card.mrp}</del>
                    <span className="inline-flex items-center px-3 h-[26px] rounded-full bg-[#F8EDE4] text-[#003366] text-[11.5px] font-medium">
                      {card.tag}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleBuyNow(card.item)}
                      className="w-full h-[46px] rounded-full bg-[#003366] text-white text-[14px] font-medium border-0 hover:bg-[#002244] active:scale-[0.99] transition-all cursor-pointer"
                    >
                      Buy Now
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddToCart(card.item)}
                      className="w-full h-[44px] rounded-full bg-white text-[#003366] text-[14px] font-medium border border-[#003366] hover:bg-[#F8EDE4] active:scale-[0.99] transition-all cursor-pointer"
                    >
                      {addedSlug === card.item.slug ? 'Added to Cart ✓' : 'Add to Cart'}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 02 Mobile Trust Pills */}
        <section className="w-full bg-white py-6 px-5" aria-label="Paniquill quality highlights">
          <div className="flex flex-wrap gap-2.5">
            {MOBILE_TRUST_PILLS.map((label) => (
              <span
                key={label}
                className="inline-flex items-center px-4 h-[38px] rounded-full border border-[#003366] bg-white text-[#003366] text-[12.5px] font-medium"
              >
                {label}
              </span>
            ))}
          </div>
        </section>

        {/* 03 Mobile Testimonials Peeking Carousel */}
        <section className="w-full bg-[#F8EDE4] py-10 px-5" aria-labelledby="reviews-title-mobile">
          <h2
            id="reviews-title-mobile"
            className="font-serif font-bold text-[28px] leading-[1.2] text-[#003366] text-center m-0 mb-6 [font-family:'Playfair_Display',serif]"
          >
            Loved by hundreds of journalers
          </h2>
          <Carousel cols={1} label="Customer reviews">
            {MOBILE_REVIEWS.map((rev) => (
              <article
                key={rev.author}
                className="rounded-[22px] bg-white p-6 min-h-[220px] flex flex-col justify-between"
              >
                <div>
                  <span
                    className="block font-serif font-bold text-[38px] leading-none text-[#D4533B] mb-2"
                    aria-hidden="true"
                  >
                    “
                  </span>
                  <p className="text-[14px] leading-[1.6] text-[#4B5563] m-0">{rev.quote}</p>
                </div>
                <p className="text-[14px] font-semibold text-[#003366] mt-5 mb-0">{rev.author}</p>
              </article>
            ))}
          </Carousel>
        </section>

        {/* 04 Mobile Complete Healing Bundle */}
        <section className="w-full bg-white py-10 px-5" aria-labelledby="bundle-title-mobile">
          <div className="w-full flex items-center justify-center mb-5">
            <img
              src="/images/shop-bundle.png"
              alt="Journal and care box healing bundle"
              className="w-full max-w-[330px] h-auto object-contain block"
            />
          </div>
          <p className="text-[13px] font-semibold text-[#D4533B] m-0 mb-1.5">Journal + care box</p>
          <h2
            id="bundle-title-mobile"
            className="font-serif font-bold text-[28px] leading-[1.2] text-[#003366] m-0 mb-2 [font-family:'Playfair_Display',serif]"
          >
            Complete Healing Bundle
          </h2>
          <p className="text-[14px] text-[#4B5563] leading-relaxed m-0 mb-4">
            The perfect combination for your healing journey
          </p>

          <div className="flex items-center gap-3 mb-5">
            <strong className="font-serif font-bold text-[26px] text-[#003366] leading-none [font-family:'Playfair_Display',serif]">
              ₹2,499
            </strong>
            <del className="text-[15px] text-[#6B7280] leading-none">₹3,499</del>
            <span className="inline-flex items-center px-3.5 h-[28px] rounded-full bg-[#F8EDE4] text-[#003366] text-[12px] font-medium">
              Save ₹1,000
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleBuyNow(bundleItem)}
            className="w-full h-[46px] rounded-full bg-[#003366] text-white text-[14.5px] font-medium border-0 hover:bg-[#002244] active:scale-[0.99] transition-all cursor-pointer"
          >
            Shop Bundle
          </button>
        </section>
      </div>

      {/* ── DESKTOP & TABLET SHOP LAYOUT (md+, untouched) ── */}
      <div className="hidden md:block">

      {/* ── 01 Hero Section ── */}
      <section className="relative w-full overflow-hidden" aria-labelledby="shop-title">

        {/* Floating Top Eyebrow and Main Title */}
        <div className="absolute top-[74px] lg:top-[100px] left-1/2 -translate-x-1/2 z-20 text-center w-[90%] max-w-[578px] pointer-events-none">
          <p className="font-medium text-[12px] lg:text-[16px] leading-[18px] lg:leading-[24px] tracking-[0.05em] text-[#003366] uppercase m-0 [font-family:'Poppins',sans-serif]">
            CHOOSE WHAT YOU NEED TODAY
          </p>
          <h1 id="shop-title" className="font-serif font-bold text-[30px] lg:text-[42px] leading-[38px] lg:leading-[56px] text-[#003366] mt-1 lg:mt-2 m-0 [font-family:'Playfair_Display',serif]">
            Your Healing. Your Way
          </h1>
        </div>

        {/* 2-Column Split Hero */}
        <div className="grid grid-cols-1 md:grid-cols-2 w-full gap-0">

          {/* Left Column: Anxiety Management Journal */}
          <div className="group relative w-full h-[620px] lg:h-[780px] overflow-hidden bg-[#faf3eb]">
            <Link
              href={`/shop/${journalItem.slug}`}
              aria-label={`View ${journalItem.name}`}
              className="absolute inset-0 z-10 block"
            >
              <img
                src="/images/shop-journal.jpg"
                alt="Anxiety Management Journal"
                className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]"
              />
            </Link>

            {/* BEST SELLER Badge */}
            <div className="pointer-events-none absolute left-[18px] lg:left-[61px] top-[150px] lg:top-[178px] z-20 w-[82px] h-[82px] lg:w-[120px] lg:h-[120px] rounded-full bg-[#faf3eb] shadow-md flex items-center justify-center text-center font-medium text-[12px] lg:text-[16px] leading-[16px] lg:leading-[24px] text-black [font-family:'Poppins',sans-serif]">
              BEST<br />SELLER
            </div>

            {/* Product Info */}
            <div className="pointer-events-none absolute bottom-[22px] lg:bottom-[32px] left-0 right-0 z-20 flex flex-col items-center text-center px-4">
              <h2 className="font-serif font-bold text-[21px] lg:text-[26px] leading-[28px] lg:leading-[35px] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
                <Link
                  href={`/shop/${journalItem.slug}`}
                  className="pointer-events-auto text-[#003366] hover:underline no-underline"
                >
                  Anxiety Management Journal
                </Link>
              </h2>
              <p className="text-[11.5px] lg:text-[12px] leading-[18px] text-[#003366] mt-[2px] m-0 [font-family:'Poppins',sans-serif]">
                Turning Panic into Pages
              </p>

              <div className="flex items-center justify-center gap-3 lg:gap-[17px] mt-[5px] h-[36px] lg:h-[39px] text-black">
                <strong className="text-[19px] lg:text-[22px] font-medium leading-none">₹1,700</strong>
                <del className="text-[13.5px] lg:text-[15px] text-[#555] leading-none">₹2,500</del>
                <span className="inline-flex items-center justify-center h-[26px] lg:h-[28px] px-3 lg:px-[15px] rounded-full bg-[#f7e3d2] text-[11.5px] lg:text-[12px] text-black leading-none whitespace-nowrap">
                  32% Off
                </span>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleBuyNow(journalItem);
                }}
                className="pointer-events-auto relative z-30 py-2 px-10 lg:px-12 mt-[5px] rounded-full bg-[#003366] text-white text-[13.5px] lg:text-[14px] font-base flex items-center justify-center hover:bg-[#00264d] active:scale-95 transition-all shadow-sm cursor-pointer"
              >
                Buy Now
              </button>
            </div>
          </div>

          {/* Right Column: Care In A Box */}
          <div className="group relative w-full h-[620px] lg:h-[780px] overflow-hidden bg-[#e5dad2]">
            <Link
              href={`/shop/${boxItem.slug}`}
              aria-label={`View ${boxItem.name}`}
              className="absolute inset-0 z-10 block"
            >
              <img
                src="/images/shop-care-box.jpg"
                alt="Care in a Box gift set"
                className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]"
              />
            </Link>

            {/* PERFECT GIFT Badge */}
            <div className="pointer-events-none absolute right-[18px] lg:right-[60px] top-[156px] lg:top-[248px] z-20 w-[82px] h-[82px] lg:w-[120px] lg:h-[120px] rounded-full bg-[#faf3eb] shadow-md flex items-center justify-center text-center font-medium text-[12px] lg:text-[16px] leading-[16px] lg:leading-[24px] text-black [font-family:'Poppins',sans-serif]">
              PERFECT<br />GIFT
            </div>

            {/* Product Info */}
            <div className="pointer-events-none absolute bottom-[22px] lg:bottom-[32px] left-0 right-0 z-20 flex flex-col items-center text-center px-4">
              <h2 className="font-serif font-bold text-[21px] lg:text-[26px] leading-[28px] lg:leading-[35px] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
                <Link
                  href={`/shop/${boxItem.slug}`}
                  className="pointer-events-auto text-[#003366] hover:underline no-underline"
                >
                  Care In A Box
                </Link>
              </h2>
              <p className="text-[11.5px] lg:text-[12px] leading-[18px] text-[#003366] mt-[2px] m-0 [font-family:'Poppins',sans-serif]">
                A Gentle Hug in a Box
              </p>

              <div className="flex items-center justify-center gap-3 lg:gap-[17px] mt-[5px] h-[36px] lg:h-[39px] text-black">
                <strong className="text-[19px] lg:text-[22px] font-medium leading-none">₹299</strong>
                <del className="text-[13.5px] lg:text-[15px] text-[#555] leading-none">₹499</del>
                <span className="inline-flex items-center justify-center h-[26px] lg:h-[28px] px-3 lg:px-[15px] rounded-full bg-[#f7e3d2] text-[11.5px] lg:text-[12px] text-black leading-none whitespace-nowrap">
                  Save ₹200
                </span>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleBuyNow(boxItem);
                }}
                className="pointer-events-auto relative z-30 py-2 px-10 lg:px-12 mt-[5px] lg:mt-[10px] rounded-full bg-[#003366] text-white text-[13.5px] lg:text-[14px] font-base flex items-center justify-center hover:bg-[#00264d] active:scale-95 transition-all shadow-sm cursor-pointer"
              >
                Buy Now
              </button>
            </div>
          </div>

        </div>
      </section>

      {/* ── 02 Trust Feature Strip (Edge-to-edge, 4-col single row on tablet & desktop) ── */}
      <section
        className="w-full rounded-none bg-[#FAF0E8] border-y border-[#D9A79B]"
        aria-label="Paniquill quality highlights"
      >
        <div className="max-w-[94%] lg:max-w-[90%] mx-auto px-4 md:px-6 lg:px-10 py-5 lg:py-7">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 lg:gap-8 items-center">
            {TRUST_ITEMS.map((item) => (
              <div
                key={item.lines.join(' ')}
                className="flex items-center justify-center gap-2.5 lg:gap-4"
              >
                <img
                  src={item.icon}
                  alt=""
                  className="w-[30px] h-[28px] lg:w-[44px] lg:h-[42px] object-contain shrink-0 block"
                  loading="lazy"
                />
                <span className="text-[12.5px] lg:text-[16px] font-medium leading-[1.3] lg:leading-[1.35] text-[#111827] whitespace-nowrap">
                  {item.lines[0]}
                  <br />
                  {item.lines[1]}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 03 Testimonials Carousel (Smooth snap-scroll: 2-up on tablet, 3-up on desktop) ── */}
      <section className="w-full bg-white pt-[64px] lg:pt-[100px] pb-[60px] lg:pb-[80px]" aria-labelledby="reviews-title">
        <div className="max-w-[1440px] mx-auto px-6 lg:px-[68px]">
          <h2 id="reviews-title" className="font-serif font-bold text-[32px] lg:text-[42px] leading-[42px] lg:leading-[56px] text-[#003366] text-center mb-[36px] lg:mb-[58px] [font-family:'Playfair_Display',serif]">
            Loved By Hundreds Of Journalers
          </h2>

          <div
            ref={reviewTrackRef}
            onScroll={handleReviewsScroll}
            role="region"
            aria-label="Customer testimonials carousel"
            tabIndex={0}
            className="flex gap-6 lg:gap-9 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {MOBILE_REVIEWS.map((rev, idx) => (
              <article
                key={idx}
                className="snap-start shrink-0 w-[calc(50%-12px)] lg:w-[calc((100%-72px)/3)] rounded-[12px] bg-[#f8ede5] text-black p-6 lg:p-7 flex items-start gap-4 lg:gap-5 min-h-[250px] lg:min-h-[290px]"
              >
                <div className="w-[50px] h-[50px] lg:w-[63px] lg:h-[63px] rounded-full bg-white shadow-sm shrink-0 mt-1" aria-hidden="true" />
                <div className="flex flex-col justify-between h-full min-w-0 flex-1">
                  <p className="text-[14.5px] lg:text-[17px] xl:text-[18px] font-medium leading-[1.55] text-black m-0 [font-family:'Poppins',sans-serif]">
                    “{rev.quote}”
                  </p>
                  <div className="mt-5">
                    <p className="text-[14.5px] lg:text-[17px] font-medium leading-[1.4] text-black m-0 [font-family:'Poppins',sans-serif]">
                      {rev.author}
                    </p>
                    <div className="mt-3 flex gap-[2px] text-black" aria-label="5 out of 5 stars">
                      {[...Array(5)].map((_, i) => (
                        <svg key={i} className="w-[21px] h-[22px] lg:w-[26px] lg:h-[27px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
                        </svg>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Interactive Dots Indicator */}
          <div className="mt-[34px] lg:mt-[44px] flex items-center justify-center gap-2.5" role="tablist" aria-label="Testimonials pages">
            {[0, 1, 2].map((dotIdx) => {
              const active = reviewDot === dotIdx;
              return (
                <button
                  key={dotIdx}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Show testimonial group ${dotIdx + 1}`}
                  onClick={() => scrollReviewsTo(dotIdx)}
                  className={`h-[8px] rounded-full border-0 p-0 cursor-pointer transition-all duration-300 ${
                    active ? 'w-[24px] bg-[#003366]' : 'w-[8px] bg-[#d9d9d9] hover:bg-[#003366]/45'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 04 Complete Healing Bundle Section ── */}
      <section className="w-full bg-white pb-[72px] lg:pb-[100px]" aria-labelledby="bundle-title">
        <div className="max-w-[1290px] mx-auto px-6">
          <div className="relative rounded-[12px] bg-[#f3eee7] overflow-hidden grid grid-cols-1 md:grid-cols-[1fr_1.05fr] lg:grid-cols-[620px_1fr] xl:grid-cols-[659px_1fr] items-center">

            {/* Left Image Panel */}
            <div className="w-full h-full min-h-[260px] lg:min-h-[427px] bg-[rgba(217,217,217,0.2)] p-4 lg:p-[14px] flex items-center justify-center">
              <img
                src="/images/shop-bundle.png"
                alt="Journal and care box healing bundle"
                className="w-full max-w-[340px] lg:max-w-[631px] max-h-[300px] lg:max-h-[401px] object-contain"
              />
            </div>

            {/* Right Content Panel */}
            <div className="p-7 lg:pl-[44px] lg:pr-[40px] flex flex-col items-start">
              <h2 id="bundle-title" className="font-serif font-bold text-[26px] lg:text-[36px] leading-[1.2] lg:leading-[48px] text-[#003366] m-0 xl:whitespace-nowrap [font-family:'Playfair_Display',serif]">
                Complete Healing Bundle
              </h2>
              <p className="text-[17px] lg:text-[24px] leading-[1.4] lg:leading-[36px] text-[#003366] font-normal mt-2.5 lg:mt-[18px] m-0 [font-family:'Poppins',sans-serif]">
                Journal + Care Box
              </p>
              <p className="text-[14.5px] lg:text-[18px] leading-[1.55] lg:leading-[27px] text-[#003366] font-normal mt-2 lg:mt-[18px] m-0 [font-family:'Poppins',sans-serif]">
                The Perfect Combination For Your Healing Journey
              </p>

              {/* Price row */}
              <div className="flex flex-wrap items-center gap-4 lg:gap-[26px] mt-5 lg:mt-[32px] text-black">
                <strong className="text-[26px] lg:text-[36px] font-medium leading-none">₹2,499</strong>
                <del className="text-[17px] lg:text-[24px] text-[#555] leading-none">₹3,499</del>
                <span className="inline-flex items-center justify-center h-[32px] lg:h-[41px] px-3.5 lg:px-[18px] rounded-full bg-[#f7e3d2] text-[14px] lg:text-[20px] text-black leading-none whitespace-nowrap">
                  Save ₹1,000
                </span>
              </div>

              {/* Shop Bundle Button */}
              <button
                type="button"
                onClick={() => handleBuyNow(bundleItem)}
                className="w-[200px] lg:w-[240px] h-[46px] lg:h-[53px] mt-6 lg:mt-[37px] rounded-full bg-[#003366] text-white text-[14px] lg:text-[16px] font-medium uppercase flex items-center justify-center hover:bg-[#00264d] active:scale-95 transition-all shadow-md cursor-pointer border-0"
              >
                SHOP BUNDLE
              </button>
            </div>

          </div>
        </div>
      </section>
      </div>

      {/* ── 05 Dynamic Catalog Grid (Any newly added products from Admin Panel appear here before Footer) ── */}
      {extraProducts.length > 0 && (
        <section className="w-full bg-[#FDF8F4] py-14 lg:py-20 border-t border-[#EBE0D6]" aria-labelledby="more-products-title">
          <div className="max-w-[1290px] mx-auto px-5 sm:px-6">
            <div className="text-center mb-10">
              <p className="text-[12px] font-semibold tracking-[0.12em] uppercase text-[#D96236] m-0">
                NEW ARRIVALS &amp; COLLECTION
              </p>
              <h2 id="more-products-title" className="font-serif font-bold text-[28px] lg:text-[36px] text-[#003366] mt-2 mb-0 [font-family:'Playfair_Display',serif]">
                More From Paniquill
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {extraProducts.map((p) => {
                const cover = Array.isArray(p.images) && p.images[0] ? p.images[0] : '/images/shop-journal.jpg';
                const price = Math.round((p.pricePaise || 0) / 100);
                const mrp = Math.round((p.mrpPaise || 0) / 100);
                const itemPayload = { ...p, image: cover };
                return (
                  <article key={p.id} className="bg-white rounded-[18px] border border-[#EBE0D6] overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow">
                    <Link href={`/shop/${p.slug}`} className="block bg-[#F8EDE4] aspect-[4/3] overflow-hidden">
                      <img src={cover} alt={p.name} className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                    </Link>
                    <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#D96236] mb-1">
                          {p.category || 'Collection'}
                        </div>
                        <Link href={`/shop/${p.slug}`} className="no-underline">
                          <h3 className="font-serif font-bold text-[20px] text-[#003366] m-0 leading-snug [font-family:'Playfair_Display',serif]">
                            {p.name}
                          </h3>
                        </Link>
                        {p.tagline && <p className="text-[13.5px] text-[#4B5563] mt-1.5 mb-0">{p.tagline}</p>}
                      </div>
                      <div>
                        <div className="flex items-baseline gap-2.5 mb-4">
                          <strong className="text-[20px] font-semibold text-[#003366]">₹{price.toLocaleString('en-IN')}</strong>
                          {mrp > price && <del className="text-[14px] text-[#6B7280]">₹{mrp.toLocaleString('en-IN')}</del>}
                        </div>
                        <div className="flex gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleAddToCart(itemPayload)}
                            className="flex-1 h-[42px] rounded-full bg-[#F5ECE5] text-[#003366] text-[13px] font-semibold border border-[#E4C7B7] hover:bg-[#ecdcd0] transition-colors cursor-pointer"
                          >
                            {addedSlug === p.slug ? 'Added ✓' : 'Add to Cart'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBuyNow(itemPayload)}
                            className="flex-1 h-[42px] rounded-full bg-[#003366] text-white text-[13px] font-semibold border-0 hover:bg-[#002244] transition-colors cursor-pointer"
                          >
                            Buy Now
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

    </div>
  );
}

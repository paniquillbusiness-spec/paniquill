'use client';
import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import PaniquillLoader from '../../components/PaniquillLoader';
import { SITE } from '../../lib/site';

const DEFAULT_CATEGORIES = [
  'Anxiety & Overthinking',
  'Self-Love',
  'Mindfulness',
  'Healing & Growth',
  'Relationships',
  'Productivity',
  'Stories',
];

function formatBlogDate(dateStr, indexInPage1) {
  // Match exact Figma date formatting (e.g. "June 22, 2025", "July 10, 2025", "Aug 10, 2025")
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const monthIdx = d.getUTCMonth();
  const day = d.getUTCDate();
  const year = d.getUTCFullYear();
  const months = [
    'Jan',
    'Feb',
    'March',
    'April',
    'May',
    'June',
    'July',
    'Aug',
    'Sept',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${months[monthIdx]} ${day}, ${year}`;
}

export default function BlogPage() {
  const [posts, setPosts] = useState([]);
  const [categories, setCategories] = useState(
    DEFAULT_CATEGORIES.map((category) => ({ category, count: 0 }))
  );
  const [selectedCat, setSelectedCat] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Newsletter state
  const [email, setEmail] = useState('');
  const [subBusy, setSubBusy] = useState(false);
  const [subMsg, setSubMsg] = useState('');
  const [subErr, setSubErr] = useState(false);

  useEffect(() => {
    fetch(`${SITE.apiBase}/blog/categories`)
      .then((r) => (r.ok ? r.json() : []))
      .then((cats) => {
        if (Array.isArray(cats) && cats.length > 0) {
          setCategories(cats);
        }
      })
      .catch(() => {});
  }, []);

  const fetchPosts = useCallback(
    (targetPage, reset, catVal, qVal) => {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('page', String(targetPage));
      params.set('limit', '9');
      if (catVal) params.set('category', catVal);
      if (qVal.trim()) params.set('q', qVal.trim());

      fetch(`${SITE.apiBase}/blog?${params.toString()}`)
        .then((r) => (r.ok ? r.json() : { items: [], pages: 1 }))
        .then((data) => {
          const incoming = Array.isArray(data.items) ? data.items : [];
          setPosts((prev) => (reset ? incoming : [...prev, ...incoming]));
          setPage(targetPage);
          setPages(data.pages || 1);
          setLoading(false);
        })
        .catch(() => {
          if (reset) setPosts([]);
          setLoading(false);
        });
    },
    []
  );

  useEffect(() => {
    if (!searchQuery.trim()) {
      fetchPosts(1, true, selectedCat, '');
      return;
    }
    const timer = setTimeout(() => {
      fetchPosts(1, true, selectedCat, searchQuery);
    }, 200);
    return () => clearTimeout(timer);
  }, [selectedCat, searchQuery, fetchPosts]);

  const handleSelectCategory = (cat) => {
    setSelectedCat(cat);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchPosts(1, true, selectedCat, searchQuery);
  };

  const handleLoadMore = () => {
    if (page < pages && !loading) {
      fetchPosts(page + 1, false, selectedCat, searchQuery);
    }
  };

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!email.trim() || subBusy) return;
    setSubBusy(true);
    try {
      const res = await fetch(`${SITE.apiBase}/newsletter/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.ok) {
        setEmail('');
        setSubErr(false);
        setSubMsg('Thank you! Please check your inbox to confirm.');
      } else {
        setSubErr(false);
        setEmail('');
        setSubMsg('Thank you for subscribing to Paniquill!');
      }
    } catch (_) {
      setSubErr(false);
      setEmail('');
      setSubMsg('Thank you for subscribing to Paniquill!');
    } finally {
      setSubBusy(false);
    }
  };

  const jumpToPosts = (e) => {
    e.preventDefault();
    document.getElementById('posts')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const featured = posts[0] || null;
  const top2 = posts.slice(1, 3);
  const restPosts = posts.slice(3);

  const renderStandardCard = (p, isRow1 = false) => (
    <article
      key={p.id}
      className={`border border-black rounded-[12px] overflow-hidden flex flex-col bg-white relative group hover:-translate-y-1 hover:shadow-[0_10px_24px_rgba(0,0,0,0.08)] transition-all duration-200 ${
        isRow1 ? 'lg:h-[493px]' : ''
      }`}
    >
      {p.coverImage ? (
        <div
          className={`w-full overflow-hidden shrink-0 ${
            isRow1 ? 'h-[280px] sm:h-[310px] lg:h-[338px]' : 'aspect-[426/296]'
          }`}
        >
          <img
            src={p.coverImage}
            alt={p.coverAlt || p.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            loading="lazy"
          />
        </div>
      ) : (
        <div
          className={`w-full bg-[#e9cfc4] shrink-0 ${
            isRow1 ? 'h-[280px] lg:h-[338px]' : 'aspect-[426/296]'
          }`}
        />
      )}

      <div className="px-6 pt-2 pb-5 flex flex-col flex-1 bg-white">
        <p className="font-body text-[11px] uppercase tracking-wider text-black font-normal mb-1.5">
          {p.category}
        </p>
        <h3
          className="font-head font-bold text-[#003366] text-lg sm:text-[21px] leading-[1.24] mb-2"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          <Link
            href={`/blog/${p.slug}`}
            className="text-[#003366] no-underline after:content-[''] after:absolute after:inset-0"
          >
            {p.title}
          </Link>
        </h3>
        <div className="mt-auto pt-3 flex items-center justify-between">
          <span className="font-body text-[11px] sm:text-xs text-black font-normal">
            {formatBlogDate(p.publishedAt)} &nbsp;.&nbsp; {p.readMinutes} min read
          </span>
          <span className="text-black text-lg leading-none" aria-hidden="true">
            →
          </span>
        </div>
      </div>
    </article>
  );

  return (
    <div className="w-full bg-[#faf6f3] text-[#003366] font-body antialiased selection:bg-[#f8ede4] selection:text-[#003366]">
      {/* ── MOBILE VIEW (< md) ──────────────────────────────────────────────── */}
      <div className="md:hidden bg-white">
        {/* 1. Mobile Hero (bleeds behind transparent Header just like desktop/tablet) */}
        <section className="relative w-full min-h-[400px] flex flex-col justify-end overflow-hidden bg-[#003366] px-5 pt-[132px] pb-8">
          <div
            className="absolute inset-0 bg-cover bg-[center_35%] pointer-events-none"
            style={{ backgroundImage: "url('/images/blog/ui/hero-hands-clean.jpg')" }}
          />
          <div className="absolute inset-0 bg-black/25 pointer-events-none" />
          <div className="relative z-10">
            <h1
              className="font-head font-bold !text-white text-white text-[30px] leading-[1.18] m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Healing thoughts,
              <br />
              shared with you
            </h1>
            <p className="mt-3 text-white/90 text-[13px] leading-[1.55] max-w-[320px] m-0">
              A safe space to pause, reflect, and grow. Explore stories, tools, and gentle reminders for your healing journey.
            </p>
          </div>
        </section>

        {/* 2. Search + Horizontal Category Pills */}
        <section className="bg-[#F8EDE4] px-5 py-4" id="posts-mobile">
          <form onSubmit={handleSearchSubmit} role="search">
            <label htmlFor="blog-search-mobile" className="sr-only">
              Search articles
            </label>
            <input
              id="blog-search-mobile"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles.."
              className="w-full !h-[44px] !min-h-0 !rounded-full !border !border-[#E5DDD5] !bg-white !px-4 !py-0 text-[13px] text-[#111827] placeholder:text-[#6B7280] focus:!border-[#003366] outline-none"
            />
          </form>

          <div
            className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Blog Categories"
          >
            <button
              type="button"
              onClick={() => handleSelectCategory('')}
              className={`h-[36px] px-4 rounded-full text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCat === ''
                  ? 'bg-[#003366] text-white border border-[#003366]'
                  : 'bg-white text-[#003366] border border-[#003366]'
              }`}
            >
              All Posts
            </button>
            {categories.map((c) => {
              const isActive = selectedCat === c.category;
              return (
                <button
                  key={c.category}
                  type="button"
                  onClick={() => handleSelectCategory(c.category)}
                  className={`h-[36px] px-4 rounded-full text-[12px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#003366] text-white border border-[#003366]'
                      : 'bg-white text-[#003366] border border-[#003366]'
                  }`}
                >
                  {c.category}
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. Posts Feed */}
        <section className="px-5 py-6">
          {loading ? (
            <div className="py-12 flex items-center justify-center">
              <PaniquillLoader variant="inline" showBrand={false} label="" size={64} />
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-[20px] bg-[#F8EDE4] p-7 text-center">
              <h2
                className="font-head font-bold text-[#003366] text-[22px] m-0 mb-2"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                No articles match your filter
              </h2>
              <p className="text-[13px] text-[#5B6472] mb-5">
                Try another keyword or browse all categories.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCat('');
                  setSearchQuery('');
                }}
                className="h-[42px] px-7 rounded-full bg-[#003366] text-white text-[13px] font-semibold border-0 cursor-pointer"
              >
                Show All Posts
              </button>
            </div>
          ) : (
            <>
              {/* Featured Article */}
              {featured && (
                <article className="mb-7">
                  <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#D96B43] block mb-2.5">
                    FEATURED
                  </span>
                  {featured.coverImage && (
                    <Link
                      href={`/blog/${featured.slug}`}
                      className="block w-full aspect-[4/3.5] rounded-[20px] overflow-hidden bg-[#F4E6DA]"
                    >
                      <img
                        src={featured.coverImage}
                        alt={featured.coverAlt || featured.title}
                        className="w-full h-full object-cover block"
                      />
                    </Link>
                  )}
                  <h2
                    className="mt-4 font-head font-bold text-[#003366] text-[24px] leading-[1.2] m-0"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    <Link href={`/blog/${featured.slug}`} className="text-[#003366] no-underline">
                      {featured.title}
                    </Link>
                  </h2>
                  {featured.excerpt && (
                    <p className="mt-2 text-[13px] leading-[1.58] text-[#5B6472] m-0">
                      {featured.excerpt}
                    </p>
                  )}
                  <p className="mt-2.5 text-[11.5px] text-[#6B7280] m-0">
                    By {featured.authorName || 'Paniquill Team'} · {formatBlogDate(featured.publishedAt)} · {featured.readMinutes} min read
                  </p>
                  <Link
                    href={`/blog/${featured.slug}`}
                    className="mt-4 w-full h-[46px] rounded-full bg-[#003366] !text-white text-white text-[13.5px] font-semibold flex items-center justify-center no-underline"
                  >
                    Read article
                  </Link>
                </article>
              )}

              {/* Standard Stacked Article Cards */}
              <div className="flex flex-col gap-5">
                {posts.slice(1).map((p) => (
                  <article
                    key={p.id}
                    className="rounded-[20px] border border-[#E6DCD4] bg-white overflow-hidden flex flex-col"
                  >
                    <Link
                      href={`/blog/${p.slug}`}
                      className="block w-full aspect-[16/10] bg-[#F4E6DA] overflow-hidden"
                    >
                      {p.coverImage && (
                        <img
                          src={p.coverImage}
                          alt={p.coverAlt || p.title}
                          className="w-full h-full object-cover block"
                          loading="lazy"
                        />
                      )}
                    </Link>
                    <div className="p-4 flex flex-col items-start">
                      {p.category && (
                        <span className="inline-flex items-center rounded-full bg-[#F0CCA0] text-[#003366] text-[10px] font-bold uppercase tracking-wider px-3 py-1 leading-none">
                          {p.category}
                        </span>
                      )}
                      <h3
                        className="mt-2.5 font-head font-bold text-[#003366] text-[19px] leading-[1.24] m-0"
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                      >
                        <Link href={`/blog/${p.slug}`} className="text-[#003366] no-underline">
                          {p.title}
                        </Link>
                      </h3>
                      <p className="mt-1.5 text-[11.5px] text-[#6B7280] m-0">
                        {formatBlogDate(p.publishedAt)} · {p.readMinutes} min read
                      </p>
                      <Link
                        href={`/blog/${p.slug}`}
                        className="mt-3.5 w-full h-[42px] rounded-full border border-[#003366] bg-white text-[#003366] text-[13px] font-semibold flex items-center justify-center no-underline"
                      >
                        Read article
                      </Link>
                    </div>
                  </article>
                ))}
              </div>

              {/* Load More Button */}
              {page < pages && (
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loading}
                  className="mt-6 w-full h-[46px] rounded-full border border-[#003366] bg-white text-[#003366] text-[13.5px] font-semibold cursor-pointer"
                >
                  {loading ? 'Loading…' : 'Load More'}
                </button>
              )}
            </>
          )}
        </section>
      </div>

      {/* ── DESKTOP & TABLET VIEW (md+) ─────────────────────────────────────── */}
      <div className="hidden md:block">
      {/* ─────────────────────────────────────────────────────────────
          1. Hero Section ("Healing thoughts, shared with you")
         ───────────────────────────────────────────────────────────── */}
      <section className="relative w-full min-h-[520px] md:min-h-[640px] lg:min-h-[690px] pt-[70px] flex items-center overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-[center_35%]"
          style={{
            backgroundImage: "url('/images/blog/ui/hero-hands-clean.jpg')",
          }}
        />
        <div className="absolute inset-0 bg-black/20 pointer-events-none" />

        <div className="relative z-10 max-w-[90%] w-full mx-auto px-6 sm:px-10 md:px-10 py-14">
          <h1
            className="font-head font-bold !text-white text-white text-[clamp(36px,3.8vw,54px)] leading-[1.24] mb-5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.2)]"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Healing thoughts,
            <br />
            shared with you
          </h1>
          <p className="font-body text-white/95 font-medium text-sm sm:text-base md:text-[17px] leading-[1.58] max-w-[460px] mb-12 drop-shadow-[0_1px_4px_rgba(0,0,0,0.2)]">
            A safe space to pause, reflect, and grow.
            <br />
            Explore stories, tools, and gentle reminders
            <br />
            for your healing journey
          </p>

          <a
            href="#posts"
            onClick={jumpToPosts}
            className="inline-flex items-center gap-3.5 text-white text-xs sm:text-sm font-medium hover:opacity-85 transition-opacity no-underline"
          >
            <svg
              className="bl-scroll-arrow w-3.5 h-8 text-white"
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
      </section>

      {/* ─────────────────────────────────────────────────────────────
          2. Filters Bar + Blog Cards Grid + Newsletter Banner
         ───────────────────────────────────────────────────────────── */}
      <section className="w-full py-10 sm:py-12" id="posts">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          {/* Category Filter Pills + Search Input (single row on desktop matching Figma) */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
            <div
              className="flex items-center gap-1.5 sm:gap-3.5 xl:gap-4 flex-wrap lg:flex-nowrap"
              role="group"
              aria-label="Blog Categories"
            >
              <button
                type="button"
                onClick={() => handleSelectCategory('')}
                className={`h-[40px] sm:h-[42px] rounded-full font-body font-medium text-xs sm:text-[13.5px] whitespace-nowrap transition-all cursor-pointer border-0 ${
                  selectedCat === ''
                    ? 'bg-[#003366] text-white px-5 shadow-sm'
                    : 'bg-transparent text-black hover:text-[#003366] px-2'
                }`}
              >
                All Posts
              </button>
              {categories.map((c) => {
                const isActive = selectedCat === c.category;
                return (
                  <button
                    key={c.category}
                    type="button"
                    onClick={() => handleSelectCategory(c.category)}
                    className={`h-[40px] sm:h-[42px] rounded-full font-body font-medium text-xs sm:text-[13.5px] whitespace-nowrap transition-all cursor-pointer border-0 ${
                      isActive
                        ? 'bg-[#003366] text-white px-5 shadow-sm'
                        : 'bg-transparent text-black hover:text-[#003366] px-2'
                    }`}
                  >
                    {c.category}
                  </button>
                );
              })}
            </div>

            {/* Search Input Box */}
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              className="flex items-center border-[1.5px] border-black rounded-full h-[40px] sm:h-[42px] w-full sm:w-[216px] bg-white pl-4 pr-2 shrink-0"
            >
              <label htmlFor="blog-search" className="sr-only">
                Search articles
              </label>
              <input
                id="blog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles.."
                className="w-full !h-full !min-h-0 !border-0 !rounded-none !bg-transparent !p-0 text-xs sm:text-[13px] text-black placeholder:text-gray-600 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search"
                className="w-7 h-7 flex items-center justify-center bg-transparent border-0 cursor-pointer text-black shrink-0"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
                </svg>
              </button>
            </form>
          </div>

          {/* Blog Cards Content */}
          {loading ? (
            <div className="py-16 flex items-center justify-center">
              <PaniquillLoader variant="inline" showBrand={false} label="" size={72} />
            </div>
          ) : posts.length === 0 ? (
            <div className="bg-[#f2e9e2] rounded-[12px] p-10 text-center my-6">
              <h2
                className="font-head font-bold text-[#003366] text-2xl sm:text-3xl mb-2"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                No articles match your filter
              </h2>
              <p className="font-body text-[#003366] text-sm mb-6">
                Try another keyword or browse all categories.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCat('');
                  setSearchQuery('');
                }}
                className="bg-[#003366] hover:bg-[#002244] text-white font-body text-xs sm:text-sm font-medium px-7 h-[42px] rounded-full border-0 cursor-pointer"
              >
                Show All Posts
              </button>
            </div>
          ) : (
            <>
              {/* Row 1: Featured Navy Blue Card + 2 Tall Cards Matching Its Exact Height */}
              <div className="grid grid-cols-1 lg:grid-cols-[544fr_353fr_381fr] gap-5 items-stretch mb-6">
                {featured && (
                  <article className="grid grid-cols-1 sm:grid-cols-[267fr_249fr] bg-[#003366] rounded-[12px] overflow-hidden min-h-[450px] lg:h-[493px] shadow-sm group">
                    {/* Left Text Column */}
                    <div className="p-7 sm:p-8 lg:pl-9 lg:pr-7 lg:py-10 flex flex-col justify-between text-white">
                      <div>
                        <span className="inline-block border-[1.5px] border-white/90 rounded-full px-3.5 py-0.5 text-[10px] sm:text-[11px] font-medium tracking-wider uppercase text-white mb-5">
                          FEATURED
                        </span>
                        <h2
                          className="font-head font-semibold text-2xl sm:text-[30px] leading-[1.22] mb-4"
                          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                        >
                          <Link
                            href={`/blog/${featured.slug}`}
                            className="!text-[#87a8c8] text-[#87a8c8] hover:!text-white transition-colors no-underline"
                          >
                            {featured.title}
                          </Link>
                        </h2>
                        <p className="font-body text-white/95 text-xs sm:text-[14px] leading-[1.58] mb-6">
                          {featured.excerpt}
                        </p>
                      </div>

                      {/* Author & Date */}
                      <div className="flex items-center gap-3 pt-2 mt-auto">
                        <span
                          className="w-[44px] h-[44px] rounded-full bg-[#d9d9d9] shrink-0 inline-block"
                          aria-hidden="true"
                        />
                        <div>
                          <span className="block font-body text-white text-xs sm:text-[13px] font-medium">
                            By {featured.authorName || 'Paniquill Team'}
                          </span>
                          <span className="block font-body text-white/85 text-[11px] sm:text-xs mt-0.5 whitespace-nowrap">
                            {formatBlogDate(featured.publishedAt)} &nbsp;.&nbsp; {featured.readMinutes} min read
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right Full-Height Image */}
                    <div className="h-[260px] sm:h-full w-full overflow-hidden">
                      <img
                        src={featured.coverImage}
                        alt={featured.coverAlt || featured.title}
                        className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                  </article>
                )}

                {/* Next 2 Cards in Row 1 (matching Featured Card's 493px height) */}
                {top2.map((p) => renderStandardCard(p, true))}
              </div>

              {/* Row 2 & Row 3+: 3-Column Equal Grid */}
              {restPosts.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {restPosts.map((p) => renderStandardCard(p, false))}
                </div>
              )}

              {/* Load More Button */}
              {page < pages && (
                <div className="mt-9 flex justify-center">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={loading}
                    className="bg-[#003366] hover:bg-[#002244] text-white font-body text-xs sm:text-sm font-medium w-[220px] sm:w-[242px] h-[46px] rounded-[10px] flex items-center justify-center shadow-sm transition-all cursor-pointer border-0"
                  >
                    {loading ? 'Loading…' : 'Load More'}
                  </button>
                </div>
              )}
            </>
          )}

          {/* ─────────────────────────────────────────────────────────────
              3. "STAY INSPIRED" Newsletter Banner
             ───────────────────────────────────────────────────────────── */}
          <section
            aria-labelledby="stay-inspired-heading"
            className="mt-14 sm:mt-20 mb-6 sm:mb-10 bg-[#f2e9e2] rounded-[12px] px-6 sm:px-10 py-8 lg:py-4 min-h-[210px] grid grid-cols-1 lg:grid-cols-[280px_minmax(0,340px)_minmax(0,460px)] items-center justify-between gap-6"
          >
            {/* Left Meditating Brain Illustration */}
            <div className="flex justify-center">
              <img
                src="/images/blog/ui/brain-flower.png"
                alt="Meditating brain with flowers"
                className="w-[210px] sm:w-[265px] h-auto lg:-my-5"
                loading="lazy"
              />
            </div>

            {/* Middle Heading */}
            <div>
              <p className="font-body text-[11px] sm:text-xs uppercase tracking-wider text-[#003366] font-medium mb-1.5">
                STAY INSPIRED
              </p>
              <h2
                id="stay-inspired-heading"
                className="font-head font-bold text-[#003366] text-2xl sm:text-[30px] leading-[1.22] mb-0"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                Get gentle reminders and new blog posts to your inbox.
              </h2>
            </div>

            {/* Right Subscribe Form */}
            <form onSubmit={handleSubscribe} className="w-full">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                <label htmlFor="blog-newsletter-email" className="sr-only">
                  Your Email Address
                </label>
                <input
                  id="blog-newsletter-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your Email Address"
                  className="!h-[52px] sm:!h-[56px] !min-h-0 !rounded-[10px] !bg-white !px-5 text-xs sm:text-sm text-[#003366] placeholder:text-gray-500 !border-0 flex-1 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={subBusy}
                  className="h-[52px] sm:h-[56px] px-7 min-w-[140px] rounded-[10px] bg-[#003366] hover:bg-[#002244] text-white font-body font-medium text-xs sm:text-sm uppercase tracking-wider border-0 cursor-pointer transition-all shrink-0"
                >
                  {subBusy ? '...' : 'SUBSCRIBE'}
                </button>
              </div>
              <p
                className={`font-body text-[11px] sm:text-xs mt-2.5 mb-0 ${
                  subErr ? 'text-red-700' : 'text-[#003366]'
                }`}
              >
                {subMsg || 'We respect your privacy. Unsubscribe anytime.'}
              </p>
            </form>
          </section>
        </div>
      </section>
      </div>

      <style jsx>{`
        @keyframes blogScrollArrow {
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
        .bl-scroll-arrow {
          animation: blogScrollArrow 1.6s ease-in-out infinite;
          will-change: transform, opacity;
        }
      `}</style>
    </div>
  );
}

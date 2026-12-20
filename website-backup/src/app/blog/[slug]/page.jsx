'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import PaniquillLoader from '../../../components/PaniquillLoader';
import Carousel from '../../../components/Carousel';
import { SITE } from '../../../lib/site';

function formatBlogDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function BlogPostPage({ params }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`${SITE.apiBase}/blog/${encodeURIComponent(params.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (active) {
          setData(res);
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

  if (loading) {
    return <PaniquillLoader variant="section" surface="light" label="Loading article…" />;
  }

  if (!data || !data.post) {
    return (
      <div className="w-full bg-white pt-[128px] pb-[96px] [font-family:'Poppins',sans-serif]">
        <div className="max-w-[740px] mx-auto px-5 sm:px-6 text-center">
          <h1
            className="font-head font-bold text-[#003366] text-[34px] sm:text-[42px] leading-[1.2] mb-4"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            Article Not Found
          </h1>
          <p className="font-body text-[#1f2a44] text-[15.5px] mb-7">
            The article you are looking for may have been moved or unpublished.
          </p>
          <Link
            href="/blog"
            className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white px-7 py-2.5 text-[14px] font-medium hover:bg-[#002244] transition-colors no-underline"
          >
            Back to Blogs
          </Link>
        </div>
      </div>
    );
  }

  const { post, related = [] } = data;
  const formattedDate = formatBlogDate(post.publishedAt);
  const author = post.authorName || 'Paniquill Team';
  const readMins = post.readMinutes || 6;
  const hasBlockquote = /<blockquote[\s>]/i.test(post.bodyHtml || '');
  const pullQuote = !hasBlockquote && post.excerpt ? post.excerpt : '';
  const keepReading = Array.isArray(related) ? related.slice(0, 3) : [];

  return (
    <article className="w-full bg-white text-[#1f2a44] [font-family:'Poppins',sans-serif] antialiased">
      {/* ── MOBILE VIEW (< md) ──────────────────────────────────────────────── */}
      <div className="md:hidden pt-[68px] pb-10">
        {/* Top Full-Bleed Cover Image */}
        {post.coverImage && (
          <div className="w-full aspect-[16/10.5] overflow-hidden bg-[#F8EDE4]">
            <img
              src={post.coverImage}
              alt={post.coverAlt || post.title}
              className="w-full h-full object-cover object-center block"
            />
          </div>
        )}

        {/* Editorial Body */}
        <div className="px-5 pt-5">
          {post.category && (
            <span className="inline-flex items-center rounded-full bg-[#F0CCA0] text-[#003366] px-3.5 py-1 text-[11.5px] font-semibold leading-none">
              {post.category}
            </span>
          )}

          <h1
            className="mt-3.5 font-head font-bold text-[#003366] text-[28px] leading-[1.18] m-0"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            {post.title}
          </h1>

          <p className="mt-2.5 text-[12px] text-[#6B7280] flex flex-wrap items-center gap-x-1.5 gap-y-1 mb-5">
            <span>By {author}</span>
            {formattedDate && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formattedDate}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{readMins} min read</span>
          </p>

          <div
            className="blog-article-body"
            dangerouslySetInnerHTML={{ __html: post.bodyHtml || '' }}
          />

          {pullQuote && (
            <blockquote className="mt-6 mb-0 rounded-[18px] bg-[#F8EDE4] px-5 py-4 text-[17px] font-head font-bold text-[#003366] leading-[1.45]" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>
              &ldquo;{pullQuote}&rdquo;
            </blockquote>
          )}

          <p className="mt-5 text-[12.5px] font-semibold text-[#003366] m-0">
            Written by the {author}
          </p>

          {/* Feeling overwhelmed? CTA Card */}
          <div className="mt-5 rounded-[20px] bg-[#F8EDE4] p-5">
            <h2
              className="font-head font-bold text-[#003366] text-[20px] leading-[1.2] m-0"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Feeling overwhelmed?
            </h2>
            <p className="mt-1.5 text-[13px] leading-[1.55] text-[#5B6472] m-0">
              Try the 90-day guided journal, or talk to a therapist.
            </p>
            <div className="mt-4 flex flex-col gap-2.5">
              <Link
                href="/shop/anxiety-management-journal"
                className="w-full h-[44px] rounded-full bg-[#003366] !text-white text-white text-[13.5px] font-semibold flex items-center justify-center no-underline"
              >
                See the journal
              </Link>
              <Link
                href="/therapy"
                className="w-full h-[44px] rounded-full border border-[#003366] bg-white text-[#003366] text-[13.5px] font-semibold flex items-center justify-center no-underline"
              >
                Find a therapist
              </Link>
            </div>
          </div>
        </div>

        {/* Keep reading Peeking Carousel */}
        {keepReading.length > 0 && (
          <section className="mt-9" aria-label="Keep reading">
            <h2
              className="font-head font-bold text-[#003366] text-[24px] leading-[1.2] text-center m-0 mb-5 px-5"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Keep reading
            </h2>
            <div className="pl-5">
              <Carousel label="Keep reading articles" cols={1}>
                {keepReading.map((item) => (
                  <Link
                    key={item.id || item.slug}
                    href={`/blog/${item.slug}`}
                    className="rounded-[20px] border border-[#E6DCD4] bg-white overflow-hidden flex flex-col no-underline"
                  >
                    <div className="w-full aspect-[16/10] bg-[#F4E6DA] overflow-hidden">
                      {item.coverImage && (
                        <img
                          src={item.coverImage}
                          alt={item.coverAlt || item.title}
                          className="w-full h-full object-cover block"
                          loading="lazy"
                        />
                      )}
                    </div>
                    <div className="p-4">
                      <h3
                        className="font-head font-bold text-[#003366] text-[17px] leading-[1.28] m-0"
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                      >
                        {item.title}
                      </h3>
                    </div>
                  </Link>
                ))}
              </Carousel>
            </div>
          </section>
        )}
      </div>

      {/* ── DESKTOP & TABLET VIEW (md+) ─────────────────────────────────────── */}
      <div className="hidden md:block pt-[92px] sm:pt-[104px] pb-[84px] sm:pb-[104px]">
      {/* ── 01 Top Wide Rounded Hero Cover Banner ─────────────────────────────── */}
      {post.coverImage && (
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <div className="w-full h-[240px] sm:h-[350px] lg:h-[420px] xl:h-[460px] rounded-[20px] overflow-hidden bg-[#F8EDE4]">
            <img
              src={post.coverImage}
              alt={post.coverAlt || post.title}
              className="w-full h-full object-cover object-center block"
            />
          </div>
        </div>
      )}

      {/* ── 02 Centered Editorial Article Column ──────────────────────────────── */}
      <div className="max-w-[740px] mx-auto px-6 sm:px-8 mt-8 sm:mt-10">
        {/* Outlined Category Pill */}
        {post.category && (
          <div className="mb-5">
            <span className="inline-flex items-center rounded-full border border-[#003366]/70 bg-white text-[#003366] px-4 py-1.5 text-[12px] font-medium leading-none">
              {post.category}
            </span>
          </div>
        )}

        {/* Title */}
        <h1
          className="font-head font-bold text-[#003366] text-[34px] sm:text-[42px] lg:text-[46px] leading-[1.16] tracking-[-0.01em] mb-3.5"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          {post.title}
        </h1>

        {/* Author · Date · Read Time Meta Line */}
        <p className="text-[12.5px] sm:text-[13px] text-[#4B5563] mb-6 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>By {author}</span>
          {formattedDate && (
            <>
              <span aria-hidden="true">·</span>
              <span>{formattedDate}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{readMins} min read</span>
        </p>

        {/* Article Body (sanitized HTML from backend) */}
        <div
          className="blog-article-body"
          dangerouslySetInnerHTML={{ __html: post.bodyHtml || '' }}
        />

        {/* Pull-Quote Callout Card (renders excerpt when body has no inline blockquote) */}
        {pullQuote && (
          <blockquote className="mt-7 mb-0 rounded-[16px] bg-[#FAF0E8] px-7 sm:px-8 py-6 text-[17px] sm:text-[19px] italic font-medium text-[#003366] leading-[1.55]">
            &ldquo;{pullQuote}&rdquo;
          </blockquote>
        )}

        {/* Author Credit Card */}
        <div className="mt-5 rounded-[16px] bg-[#FAF0E8] px-5 sm:px-6 py-4 sm:py-5 flex items-center gap-4">
          <div className="w-[52px] h-[52px] rounded-[12px] bg-[#D9D9D9] shrink-0 overflow-hidden">
            {post.authorAvatar && (
              <img
                src={post.authorAvatar}
                alt={author}
                className="w-full h-full object-cover block"
              />
            )}
          </div>
          <p className="text-[13.5px] sm:text-[14px] font-medium text-[#003366] m-0">
            Written by the {author}
          </p>
        </div>
      </div>

      {/* ── 03 Keep Reading Section (3-Column Warm Peach Cards) ───────────────── */}
      {keepReading.length > 0 && (
        <section
          aria-labelledby="keep-reading-heading"
          className="mt-[72px] sm:mt-[92px]"
        >
          <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
            <h2
              id="keep-reading-heading"
              className="font-head font-bold text-[#003366] text-[26px] sm:text-[30px] leading-[1.2] mb-6"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Keep reading
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-7">
              {keepReading.map((item) => (
                <Link
                  key={item.id || item.slug}
                  href={`/blog/${item.slug}`}
                  className="group block rounded-[16px] bg-[#FAF0E8] p-3.5 sm:p-4 hover:-translate-y-1 hover:shadow-[0_10px_24px_rgba(0,51,102,0.08)] transition-all duration-200 no-underline"
                >
                  <div className="w-full aspect-[16/10] rounded-[12px] overflow-hidden bg-[#D9D9D9] mb-4">
                    {item.coverImage && (
                      <img
                        src={item.coverImage}
                        alt={item.coverAlt || item.title}
                        className="w-full h-full object-cover object-center block group-hover:scale-[1.03] transition-transform duration-500"
                        loading="lazy"
                      />
                    )}
                  </div>
                  <h3
                    className="font-head font-bold text-[#003366] text-[18px] sm:text-[20px] leading-[1.28] px-1 pb-1 m-0"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    {item.title}
                  </h3>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
      </div>

      <style jsx>{`
        .blog-article-body {
          font-family: var(--font-body);
          font-size: 15px;
          line-height: 1.75;
          color: #1f2a44;
        }
        .blog-article-body :global(h2) {
          font-family: var(--font-head);
          font-weight: 700;
          color: #003366;
          font-size: clamp(1.3rem, 2vw, 1.6rem);
          line-height: 1.3;
          margin-top: 1.9rem;
          margin-bottom: 0.65rem;
        }
        .blog-article-body :global(h2:first-child) {
          margin-top: 0;
        }
        .blog-article-body :global(h3) {
          font-family: var(--font-head);
          font-weight: 700;
          color: #003366;
          font-size: clamp(1.12rem, 1.6vw, 1.3rem);
          line-height: 1.35;
          margin-top: 1.5rem;
          margin-bottom: 0.5rem;
        }
        .blog-article-body :global(p) {
          margin-top: 0;
          margin-bottom: 1.1rem;
          color: #1f2a44;
        }
        .blog-article-body :global(p:last-child) {
          margin-bottom: 0;
        }
        .blog-article-body :global(ul),
        .blog-article-body :global(ol) {
          padding-left: 1.4rem;
          margin-top: 0;
          margin-bottom: 1.2rem;
        }
        .blog-article-body :global(ul) {
          list-style-type: disc;
        }
        .blog-article-body :global(ol) {
          list-style-type: decimal;
        }
        .blog-article-body :global(li) {
          margin-bottom: 0.45rem;
          color: #1f2a44;
        }
        .blog-article-body :global(blockquote) {
          border: 0;
          background: #faf0e8;
          padding: 1.4rem 1.75rem;
          border-radius: 16px;
          margin: 1.6rem 0;
          color: #003366;
          font-size: 1.125rem;
          font-weight: 500;
          font-style: italic;
          line-height: 1.55;
        }
        .blog-article-body :global(a) {
          color: #003366;
          text-decoration: underline !important;
          text-underline-offset: 3px;
        }
        .blog-article-body :global(strong) {
          color: #003366;
          font-weight: 600;
        }
      `}</style>
    </article>
  );
}

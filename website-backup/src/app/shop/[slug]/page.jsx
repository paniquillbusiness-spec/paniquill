'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useCart } from '../../../lib/cart';
import { useAuth } from '../../../lib/auth';
import { SITE, rupees, hasDiscount } from '../../../lib/site';
import PaniquillLoader from '../../../components/PaniquillLoader';
import JournalIconMotion from '../../../components/JournalIconsMotion';
import Carousel from '../../../components/Carousel';

const FALLBACK_PRODUCTS = {
  'anxiety-management-journal': {
    id: 'prod-journal',
    slug: 'anxiety-management-journal',
    name: 'Anxiety Management Journal',
    tagline: 'Turning Panic Into Pages',
    description:
      'A hardcover, therapist-reviewed guided journal featuring 100 GSM bleed-resistant pages, daily check-ins, cognitive reframing worksheets, mood mosaics, and mindful grounding exercises designed to turn racing thoughts into gentle clarity.',
    pricePaise: 170000,
    mrpPaise: 250000,
    stock: 25,
    rating: 4.8,
    reviewCount: 200,
  },
  'care-in-a-box': {
    id: 'prod-box',
    slug: 'care-in-a-box',
    name: 'Care In A Box',
    tagline: 'A Gentle Hug in a Box',
    description:
      'A thoughtfully curated comfort box with affirmation cards, grounding prompts, and calming keepsakes—created as a warm gift for yourself or someone navigating an anxious season.',
    pricePaise: 29900,
    mrpPaise: 49900,
    stock: 20,
    rating: 4.9,
    reviewCount: 84,
  },
  'complete-healing-bundle': {
    id: 'prod-bundle',
    slug: 'complete-healing-bundle',
    name: 'Complete Healing Bundle',
    tagline: 'Journal + Care Box',
    description:
      'The Anxiety Management Journal paired with Care In A Box—everything you need for a daily grounding ritual at a bundled savings.',
    pricePaise: 249900,
    mrpPaise: 349900,
    stock: 15,
    rating: 4.9,
    reviewCount: 62,
  },
};

const DEFAULT_MEDIA = {
  journal: {
    cover: {
      src: '/images/product/journal-main.webp',
      alt: 'Anxiety Management Journal on a warm peach tabletop',
    },
    thumbs: [
      {
        src: '/images/product/journal-t1.webp',
        alt: 'Anxiety Management Journal inside its gift box with affirmation cards',
      },
      {
        src: '/images/product/journal-t2.webp',
        alt: 'Box lid reading: your mind, your calm, your pace, your pages',
      },
      {
        src: '/images/product/journal-t3.webp',
        alt: 'Open Day 4 mindfulness prompt spread',
      },
      {
        src: '/images/product/ui/peek-day7.jpg',
        alt: 'Open Day 7 illustrated meadow spread',
      },
      {
        src: '/images/product/ui/peek-day6.jpg',
        alt: 'Open Day 6 trust the timing spread',
      },
    ],
  },
  box: {
    cover: {
      src: '/images/shop-care-box.jpg',
      alt: 'Care In A Box curated comfort kit',
      src: '/images/product/care-box/care-box-1.jpg',
      alt: 'Care In A Box opened on a tabletop with cards, bookmarks, and fridge magnet',
    },
    thumbs: [
      { src: '/images/shop-care-box.jpg', alt: 'Care In A Box overview' },
      { src: '/images/product/journal-t1.webp', alt: 'Inside the keepsake gift box' },
      { src: '/images/product/journal-t2.webp', alt: 'Minimalist keepsake lid' },
      { src: '/images/home/care-box.webp', alt: 'Care In A Box on a warm surface' },
      { src: '/images/shop-bundle.png', alt: 'Care In A Box paired with the journal' },
      {
        src: '/images/product/care-box/care-box-1.jpg',
        alt: 'Care In A Box full tabletop view',
      },
      {
        src: '/images/product/care-box/care-box-2.jpg',
        alt: 'Close-up inside Care In A Box featuring Proud Of You card and bookmarks',
      },
      {
        src: '/images/product/care-box/care-box-3.jpg',
        alt: 'Happy Little Things flatlay: four greeting cards, two bookmarks, sticker, and fridge magnet',
      },
      {
        src: '/images/product/care-box/care-box-4.jpg',
        alt: 'Handmade Paniquill clay fridge magnets assortment',
      },
    ],
  },
  bundle: {
    cover: {
      src: '/images/shop-bundle.png',
      alt: 'Complete Healing Bundle with Journal and Care Box',
    },
    thumbs: [
      { src: '/images/shop-bundle.png', alt: 'Complete Healing Bundle' },
      { src: '/images/product/journal-main.webp', alt: 'Anxiety Management Journal cover' },
      { src: '/images/product/journal-t1.webp', alt: 'Gift box unboxing' },
      { src: '/images/product/ui/peek-day7.jpg', alt: 'Illustrated interior spread' },
      { src: '/images/product/ui/peek-mood-mosaic.jpg', alt: 'Mood Mosaic worksheet' },
    ],
  },
};

const INSIDE_ITEMS = [
  {
    iconName: 'daily-prompts',
    label: ['Daily', 'Prompts'],
    size: 56,
    delay: 0,
    repeatDelay: 0,
    speed: 0.96,
  },
  {
    iconName: 'anxiety-worksheets',
    label: ['Anxiety', 'Worksheets'],
    size: 54,
    delay: 0.0,
    repeatDelay: 0,
    speed: 0.9,
  },
  {
    iconName: 'mindfulness-exercises',
    label: ['Mindfulness', 'Exercises'],
    size: 56,
    delay: 0,
    repeatDelay: 0,
    speed: 0.86,
  },
  {
    iconName: 'reflection-pages',
    label: ['Reflection', 'Pages'],
    size: 56,
    delay: 0,
    repeatDelay: 0,
    speed: 0.94,
  },
];

const INSIDE_BOX_MOBILE = [
  'Gift box',
  'Keepsake cards',
  'Mindful moments',
  'Cheerful extras',
];

const BOX_PEEK_SPREADS = [
  { src: '/images/product/care-box/care-box-4.jpg', alt: 'Handmade Paniquill clay fridge magnets assortment' },
  { src: '/images/product/care-box/care-box-1.jpg', alt: 'Care In A Box full tabletop view' },
  { src: '/images/product/care-box/care-box-2.jpg', alt: 'Close-up inside Care In A Box featuring Proud Of You card and bookmarks' },
  { src: '/images/product/care-box/care-box-3.jpg', alt: 'Happy Little Things flatlay with greeting cards and bookmarks' },
];

const WHO_PILLS_MOBILE = [
  'Overthinkers',
  'Busy professionals',
  'Students',
  'People experiencing anxiety',
];

const TRUST_PILLS_MOBILE = [
  'Thoughtfully designed',
  'Therapist approved',
  'Pan India delivery',
  'Loved by 100+ journalers',
];

const PEEK_SPREADS = [
  {
    src: '/images/product/ui/peek-day7.jpg',
    alt: 'Day 7 reflection spread with calming meadow illustration',
  },
  {
    src: '/images/product/ui/peek-mood-mosaic.jpg',
    alt: 'Mood Mosaic emotional colour-tracking spread',
  },
  {
    src: '/images/product/ui/peek-day6.jpg',
    alt: 'Day 6 spread reading trust the timing for your life',
  },
  {
    src: '/images/product/journal-t3.webp',
    alt: 'Day 4 mindfulness reflection prompts page',
  },
];

const WHO_ITEMS = [
  {
    icon: '/images/product/ui/who-overthinkers.png',
    label: ['Overthinkers'],
    imgClass: 'w-[48px] h-[56px]',
  },
  {
    icon: '/images/product/ui/who-professionals.png',
    label: ['Busy', 'Professionals'],
    imgClass: 'w-[48px] h-[54px]',
  },
  {
    icon: '/images/product/ui/who-students.png',
    label: ['Students'],
    imgClass: 'w-[52px] h-[56px]',
  },
  {
    icon: '/images/product/ui/who-anxiety.png',
    label: ['People Experiencing', 'Anxiety'],
    imgClass: 'w-[54px] h-[54px]',
  },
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

const FALLBACK_REVIEWS = [
  {
    id: 'fallback-1',
    name: 'Ananya, Bengaluru',
    rating: 5,
    text: 'This journal has helped me understand my anxiety in ways I never could. It’s like a safe space I carry with me.',
    avatarUrl: null,
    mediaUrl: null,
  },
];

const WISHLIST_KEY = 'paniquill_wishlist_slugs';

function GoldStars({ rating = 4.8 }) {
  return (
    <div className="inline-flex items-center gap-[3px]" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const full = rating >= i - 0.15;
        const half = !full && rating >= i - 0.65;
        return (
          <svg
            key={i}
            viewBox="0 0 24 24"
            className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px] shrink-0"
            aria-hidden="true"
          >
            {half ? (
              <>
                <defs>
                  <linearGradient id={`pq-half-${i}`}>
                    <stop offset="50%" stopColor="#E69A38" />
                    <stop offset="50%" stopColor="#E5E7EB" />
                  </linearGradient>
                </defs>
                <path
                  d="M12 2.4l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.3l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z"
                  fill={`url(#pq-half-${i})`}
                />
              </>
            ) : (
              <path
                d="M12 2.4l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.3l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z"
                fill={full ? '#E69A38' : '#E5E7EB'}
              />
            )}
          </svg>
        );
      })}
    </div>
  );
}

function ReviewOutlineStars({ rating = 5 }) {
  return (
    <div className="inline-flex items-center gap-[6px]" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className="w-[22px] h-[22px] text-[#111827]"
          fill={i <= rating && i === 5 && rating < 5 ? 'none' : 'none'}
          stroke="currentColor"
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 2.7l2.85 5.77 6.37.93-4.61 4.49 1.09 6.34L12 17.24l-5.7 2.99 1.09-6.34L2.78 9.4l6.37-.93L12 2.7z" />
        </svg>
      ))}
    </div>
  );
}

export default function ProductDetailPage({ params }) {
  const router = useRouter();
  const { add } = useCart();
  const { user } = useAuth();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // -1 displays the hero cover image; 0..4 displays the corresponding left thumbnail
  const [selectedThumb, setSelectedThumb] = useState(-1);
  const [photoDir, setPhotoDir] = useState(1);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);
  const [shareMsg, setShareMsg] = useState('');
  const [pin, setPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [pinErr, setPinErr] = useState(false);
  const [more, setMore] = useState(false);

  // Peek Inside 2-up carousel index & slide direction
  const [peekIndex, setPeekIndex] = useState(0);
  const [peekDir, setPeekDir] = useState(1);

  // Customer reviews + optional write-review drawer
  const [reviews, setReviews] = useState([]);
  const [activeReviewIdx, setActiveReviewIdx] = useState(0);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [revName, setRevName] = useState('');
  const [revText, setRevText] = useState('');
  const [revSent, setRevSent] = useState(false);
  const [revMsg, setRevMsg] = useState('');

  useEffect(() => {
    const slug = params?.slug;
    if (!slug) return;
    let active = true;
    setLoading(true);
    setNotFound(false);
    setSelectedThumb(-1);

    try {
      const saved = JSON.parse(localStorage.getItem(WISHLIST_KEY) || '[]');
      if (Array.isArray(saved) && saved.includes(slug)) setWishlisted(true);
    } catch {
      // ignore storage errors
    }

    fetch(`${SITE.apiBase}/products/${slug}`)
      .then((res) => {
        if (!res.ok) throw new Error('Product fetch failed');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setProduct(data);
        setLoading(false);
        fetch(`${SITE.apiBase}/reviews/product/${data.id}`)
          .then((r) => (r.ok ? r.json() : []))
          .then((rv) => {
            if (active && Array.isArray(rv)) setReviews(rv);
          })
          .catch(() => {
            if (active) setReviews([]);
          });
      })
      .catch(() => {
        if (!active) return;
        const fallback = FALLBACK_PRODUCTS[slug];
        if (fallback) {
          setProduct(fallback);
          setLoading(false);
        } else {
          setNotFound(true);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [params?.slug]);

  const kind = product?.slug?.includes('bundle')
    ? 'bundle'
    : product?.slug?.includes('box')
      ? 'box'
      : 'journal';

  const fallbackMedia = DEFAULT_MEDIA[kind] || DEFAULT_MEDIA.journal;
  const dbImages = Array.isArray(product?.images) ? product.images.filter(Boolean) : [];
  const coverPhoto = dbImages.length
    ? { src: dbImages[0], alt: product.name }
    : fallbackMedia.cover;
  const thumbList =
    dbImages.length > 1
      ? dbImages.slice(0, 5).map((src, idx) => ({ src, alt: `${product.name} view ${idx + 1}` }))
      : fallbackMedia.thumbs;

  const activeMainPhoto =
    selectedThumb >= 0 && thumbList[selectedThumb] ? thumbList[selectedThumb] : coverPhoto;

  const discountPct = (p) =>
    p.mrpPaise > 0 ? Math.round(((p.mrpPaise - p.pricePaise) / p.mrpPaise) * 100) : 0;

  const handleThumbClick = (idx) => {
    setSelectedThumb((prev) => {
      const next = prev === idx ? -1 : idx;
      setPhotoDir(next >= prev ? 1 : -1);
      return next;
    });
  };

  const handleAdd = () => {
    if (!product) return;
    add(product, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  const handleBuyNow = () => {
    if (!product) return;
    add(product, qty);
    router.push('/cart');
  };

  const handleWishlist = () => {
    const slug = product?.slug;
    if (!slug) return;
    const next = !wishlisted;
    setWishlisted(next);
    try {
      const saved = JSON.parse(localStorage.getItem(WISHLIST_KEY) || '[]');
      const set = new Set(Array.isArray(saved) ? saved : []);
      if (next) set.add(slug);
      else set.delete(slug);
      localStorage.setItem(WISHLIST_KEY, JSON.stringify([...set]));
    } catch {
      // ignore storage errors
    }
  };

  const handleShare = async () => {
    if (typeof window === 'undefined') return;
    try {
      if (navigator.share) {
        await navigator.share({ title: product?.name || 'Paniquill', url: window.location.href });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        setShareMsg('Link copied to clipboard');
        setTimeout(() => setShareMsg(''), 2800);
      }
    } catch {
      // user cancelled share sheet
    }
  };

  const checkPin = (e) => {
    e.preventDefault();
    const cleaned = pin.trim();
    if (!/^\d{6}$/.test(cleaned)) {
      setPinErr(true);
      setPinMsg('Please enter a valid 6-digit Indian pincode.');
      return;
    }
    setPinErr(false);
    setPinMsg(`Delivery available to ${cleaned} — estimated 3–5 business days.`);
  };

  const stepPeek = (dir) => {
    setPeekDir(dir);
    setPeekIndex((prev) => (prev + dir + PEEK_SPREADS.length) % PEEK_SPREADS.length);
  };

  const visiblePeeks = [
    PEEK_SPREADS[peekIndex % PEEK_SPREADS.length],
    PEEK_SPREADS[(peekIndex + 1) % PEEK_SPREADS.length],
  ];

  const displayReviews = reviews.length > 0 ? reviews : FALLBACK_REVIEWS;
  const activeReview = displayReviews[activeReviewIdx % displayReviews.length] || FALLBACK_REVIEWS[0];
  const avgRating =
    reviews.length > 0
      ? Number((reviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) / reviews.length).toFixed(1))
      : product?.rating || 4.8;
  const reviewCount = reviews.length > 0 ? reviews.length : product?.reviewCount || 200;

  const submitReview = async (e) => {
    e.preventDefault();
    if (!revText.trim() || !product) return;
    try {
      const res = await fetch(`${SITE.apiBase}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          name: (revName || user?.name || 'Verified Reader').trim(),
          rating,
          text: revText.trim(),
        }),
      });
      if (res.ok) {
        setRevSent(true);
        setRevMsg('Thank you! Your review has been submitted for approval.');
        setRevText('');
      } else {
        setRevMsg('Could not submit review right now. Please try again.');
      }
    } catch {
      setRevMsg('Could not reach the server. Please try again shortly.');
    }
  };

  if (loading) {
    return <PaniquillLoader variant="section" surface="light" label="Loading your journal…" />;
  }

  if (notFound || !product) {
    return (
      <div className="min-h-[70vh] bg-[#F8EDE4] pt-[120px] pb-[100px] px-6 flex flex-col items-center justify-center text-center [font-family:'Poppins',sans-serif]">
        <h1 className="font-serif text-[32px] sm:text-[40px] font-bold text-[#003366] [font-family:'Playfair_Display',serif]">
          We couldn&apos;t find that product
        </h1>
        <p className="mt-3 text-[15px] text-[#4B5563] max-w-[440px]">
          It may have been moved or renamed. Explore our full collection in the shop.
        </p>
        <Link
          href="/shop"
          className="mt-7 inline-flex items-center justify-center rounded-full bg-[#003366] px-8 py-3 text-[14px] font-medium !text-white text-white hover:bg-[#00264d] transition-colors"
        >
          Back to Shop
        </Link>
      </div>
    );
  }

  const p = product;

  const mobileGallery =
    kind === 'box' && dbImages.length === 0
      ? [
          { src: '/images/product/care-box/care-box-1.jpg', alt: 'Care In A Box full tabletop view' },
          { src: '/images/product/care-box/care-box-2.jpg', alt: 'Close-up inside Care In A Box' },
          { src: '/images/product/care-box/care-box-3.jpg', alt: 'Happy Little Things flatlay' },
          { src: '/images/product/care-box/care-box-4.jpg', alt: 'Handmade Paniquill clay fridge magnets' },
        ]
      : [coverPhoto, ...thumbList.filter((t) => t.src !== coverPhoto.src).slice(0, 4)];

  const mobilePeekSpreads = kind === 'box' ? BOX_PEEK_SPREADS : PEEK_SPREADS;
  const mobileInsideLabels =
    kind === 'box'
      ? INSIDE_BOX_MOBILE
      : ['Daily prompts', 'Anxiety worksheets', 'Mindfulness exercises', 'Reflection pages'];

  return (
    <div className="w-full bg-white text-[#111827] [font-family:'Poppins',sans-serif]">
      {/* ── MOBILE VIEW (< md) ──────────────────────────────────────────────────── */}
      <div className="md:hidden pt-[76px]">
        {/* Top Hero + Gallery + Buy Box */}
        <section className="px-5 pb-7" aria-label="Product details">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-1.5 text-[11.5px] text-[#6B7280] mb-3.5" aria-label="Breadcrumb">
            <Link href="/shop" className="text-[#4B5563] hover:text-[#003366]">
              Shop
            </Link>
            <span aria-hidden="true">›</span>
            <span className="text-[#4B5563] truncate">{p.name}</span>
          </nav>

          {/* Main Rounded Product Image */}
          <div className="relative w-full aspect-square rounded-[20px] overflow-hidden bg-[#E9BEA2]">
            <AnimatePresence initial={false} custom={photoDir}>
              <motion.img
                key={activeMainPhoto.src}
                src={activeMainPhoto.src}
                alt={activeMainPhoto.alt}
                custom={photoDir}
                initial={{ opacity: 0, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 w-full h-full object-cover object-center block"
              />
            </AnimatePresence>
          </div>

          {/* Horizontal Thumbnail Strip */}
          <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {mobileGallery.map((item, idx) => {
              const isSelected = activeMainPhoto.src === item.src;
              const thumbIdx = thumbList.findIndex((t) => t.src === item.src);
              return (
                <button
                  key={`${item.src}-${idx}`}
                  type="button"
                  onClick={() => {
                    if (item.src === coverPhoto.src) {
                      setPhotoDir(-1);
                      setSelectedThumb(-1);
                    } else if (thumbIdx >= 0) {
                      handleThumbClick(thumbIdx);
                    }
                  }}
                  aria-label={`View product photo ${idx + 1}`}
                  aria-pressed={isSelected}
                  className={`w-[74px] h-[74px] shrink-0 rounded-[12px] overflow-hidden border-2 p-0 bg-[#F4E6DA] transition-all cursor-pointer ${
                    isSelected ? 'border-[#003366]' : 'border-transparent'
                  }`}
                >
                  <img src={item.src} alt={item.alt} className="w-full h-full object-cover block" loading="lazy" />
                </button>
              );
            })}
          </div>

          {/* Title, Tagline, Rating */}
          <h1 className="mt-5 font-serif font-bold text-[28px] leading-[1.18] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
            {p.name}
          </h1>
          {p.tagline && (
            <p className="mt-1.5 text-[13px] leading-[1.45] text-[#5B6472] m-0">{p.tagline}</p>
          )}

          {kind !== 'box' && (
            <a
              href="#reviews-mobile"
              className="mt-2.5 inline-flex items-center gap-2 text-[12.5px] text-[#4B5563]"
            >
              <span className="inline-flex items-center gap-0.5 text-[#5B6472] text-[13px]" aria-label={`${avgRating} out of 5 stars`}>
                {'★★★★★'}
              </span>
              <span>
                {avgRating.toFixed(1)} ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
              </span>
            </a>
          )}

          {/* Price Row */}
          <div className="mt-3.5 flex items-center gap-3 flex-wrap">
            <span className="font-serif text-[26px] font-bold leading-none text-[#003366] [font-family:'Playfair_Display',serif]">
              {rupees(p.pricePaise)}
            </span>
            {hasDiscount(p.mrpPaise, p.pricePaise) && (
              <>
                <s className="text-[14px] font-normal text-[#6B7280] leading-none">
                  {rupees(p.mrpPaise)}
                </s>
                <span className="inline-flex items-center justify-center rounded-full bg-[#F8EDE4] px-3 py-1 text-[11.5px] font-semibold text-[#003366] leading-none">
                  {kind === 'box'
                    ? `Save ${rupees(p.mrpPaise - p.pricePaise)}`
                    : `${discountPct(p)}% Off`}
                </span>
              </>
            )}
          </div>

          {/* Choose Quantity */}
          <div className="mt-4 flex items-center gap-3.5">
            <span className="text-[13.5px] font-medium text-[#003366]">Choose Quantity</span>
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                disabled={qty <= 1}
                aria-label="Decrease quantity"
                className="w-9 h-9 rounded-[11px] border border-[#D8DDE3] bg-white text-[#003366] text-[16px] flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                −
              </button>
              <output
                aria-live="polite"
                className="min-w-[36px] h-9 px-2 rounded-[11px] border border-[#D8DDE3] bg-white text-[#003366] text-[13.5px] font-medium flex items-center justify-center"
              >
                {qty}
              </output>
              <button
                type="button"
                onClick={() => setQty((prev) => Math.min(p.stock || 20, prev + 1))}
                disabled={qty >= (p.stock || 20)}
                aria-label="Increase quantity"
                className="w-9 h-9 rounded-[11px] border border-[#D8DDE3] bg-white text-[#003366] text-[16px] flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          {/* Full-Width Stacked CTA Pills */}
          <div className="mt-4 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleBuyNow}
              disabled={p.stock < 1}
              className="w-full h-[46px] rounded-full bg-[#003366] text-white text-[14px] font-semibold active:scale-[0.99] disabled:opacity-50 transition-all cursor-pointer border-0"
            >
              {p.stock < 1 ? 'Out of Stock' : 'Buy Now'}
            </button>
            <button
              type="button"
              onClick={handleAdd}
              disabled={p.stock < 1}
              className="w-full h-[46px] rounded-full border border-[#003366] bg-white text-[#003366] text-[14px] font-semibold active:scale-[0.99] disabled:opacity-50 transition-all cursor-pointer"
            >
              {added ? 'Added to Cart ✓' : 'Add to Cart'}
            </button>
          </div>

          {/* Pincode Check Row */}
          <form onSubmit={checkPin} className="mt-3.5 flex items-center gap-2.5" aria-label="Check delivery pincode">
            <input
              type="text"
              name="pin-mobile"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              placeholder="Enter pincode"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="flex-1 min-w-0 !min-h-0 h-[44px] !rounded-[12px] !border !border-[#D8DDE3] !bg-white !px-3.5 !py-0 text-[13px] text-[#111827] placeholder:text-[#6B7280] focus:!border-[#003366] outline-none"
            />
            <button
              type="submit"
              className="h-[44px] px-6 rounded-full border border-[#003366] bg-white text-[#003366] text-[13.5px] font-semibold shrink-0 cursor-pointer"
            >
              Check
            </button>
          </form>
          {pinMsg && (
            <p className={`mt-2 text-[12px] m-0 ${pinErr ? 'text-[#B91C1C]' : 'text-[#166534]'}`} role="status">
              {pinMsg}
            </p>
          )}

          {/* About the Product Warm Peach Card */}
          <div className="mt-4 rounded-[20px] bg-[#F8EDE4] p-5">
            <h2 className="font-serif font-bold text-[18px] leading-[1.25] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
              About the product
            </h2>
            <p className="mt-2.5 text-[13px] leading-[1.6] text-[#5B6472] m-0">
              {kind === 'box'
                ? 'A pocket-sized bundle of love, created to brighten days and hearts. A gift for someone special, or a treat for yourself, filled with mindful moments and cheerful keepsakes.'
                : 'Thoughtfully guided prompts designed to gently lead you through your thoughts and emotions, these prompts help you understand your anxiety, find clarity, and build healthier mental habits.'}
            </p>
            {more && (
              <div className="mt-3 space-y-2 text-[12.5px] leading-[1.6] text-[#5B6472]">
                <p className="m-0">{p.description}</p>
                {kind !== 'box' && (
                  <p className="m-0 text-[#4B5563]">
                    Includes calming exercises like breath-work, body scans, and sensory check-ins ·
                    100 GSM bleed-resistant matte paper · Therapist-reviewed layouts.
                  </p>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={() => setMore((prev) => !prev)}
              className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#D96B43] bg-transparent border-0 p-0 cursor-pointer"
            >
              {more ? 'Read Less −' : 'Read More +'}
            </button>
          </div>
        </section>

        {/* Inside the journal / Inside the box */}
        <section className="bg-[#F8EDE4] px-5 py-10" aria-label={kind === 'box' ? 'Inside the box' : 'Inside the journal'}>
          <h2 className="font-serif font-bold text-[26px] leading-[1.2] text-[#003366] text-center m-0 mb-6 [font-family:'Playfair_Display',serif]">
            {kind === 'box' ? 'Inside the box' : 'Inside the journal'}
          </h2>
          <div className="grid grid-cols-2 gap-3.5">
            {mobileInsideLabels.map((label) => (
              <div
                key={label}
                className="rounded-[18px] bg-white p-4 flex flex-col items-start gap-3"
              >
                <span className="w-9 h-9 rounded-full bg-[#EFC794] block shrink-0" aria-hidden="true" />
                <span className="font-serif font-bold text-[15px] leading-[1.25] text-[#003366] [font-family:'Playfair_Display',serif]">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* A peek inside — Smooth Peeking Carousel */}
        <section className="bg-white py-10" aria-label="A peek inside">
          <h2 className="font-serif font-bold text-[26px] leading-[1.2] text-[#003366] text-center m-0 mb-6 px-5 [font-family:'Playfair_Display',serif]">
            A peek inside
          </h2>
          <div className="pl-5">
            <Carousel label="A peek inside carousel" cols={1}>
              {mobilePeekSpreads.map((spread, idx) => (
                <div
                  key={`${spread.src}-${idx}`}
                  className="w-full aspect-[4/3.6] rounded-[20px] overflow-hidden bg-[#F4E6DA]"
                >
                  <img
                    src={spread.src}
                    alt={spread.alt}
                    className="w-full h-full object-cover object-center block"
                    loading="lazy"
                  />
                </div>
              ))}
            </Carousel>
          </div>
        </section>

        {/* Who is this for? */}
        <section className="bg-[#F8EDE4] px-5 py-10 text-center" aria-label="Who is this for">
          <h2 className="font-serif font-bold text-[26px] leading-[1.2] text-[#003366] m-0 mb-5 [font-family:'Playfair_Display',serif]">
            Who is this for?
          </h2>
          <div className="flex flex-wrap justify-center gap-2.5">
            {WHO_PILLS_MOBILE.map((pill) => (
              <span
                key={pill}
                className="inline-flex items-center justify-center rounded-full border border-[#003366] bg-white px-4 py-2 text-[12.5px] font-medium text-[#003366]"
              >
                {pill}
              </span>
            ))}
          </div>
        </section>

        {/* Trust Pills Band */}
        <section className="bg-white px-5 py-7" aria-label="Paniquill quality highlights">
          <div className="flex flex-wrap justify-center gap-2.5">
            {TRUST_PILLS_MOBILE.map((pill) => (
              <span
                key={pill}
                className="inline-flex items-center justify-center rounded-full border border-[#003366] bg-white px-4 py-2 text-[12px] font-medium text-[#003366]"
              >
                {pill}
              </span>
            ))}
          </div>
        </section>

        {/* What our customers say */}
        <section id="reviews-mobile" className="bg-[#F8EDE4] px-5 py-10" aria-label="What our customers say">
          <h2 className="font-serif font-bold text-[26px] leading-[1.2] text-[#003366] text-center m-0 mb-6 [font-family:'Playfair_Display',serif]">
            What our customers say
          </h2>
          {displayReviews.length > 1 ? (
            <Carousel label="Customer reviews carousel" cols={1} gap={14} peek={24} padX={0}>
              {displayReviews.map((rv, idx) => (
                <div key={rv.id || idx} className="rounded-[20px] bg-white p-6">
                  <span
                    className="block font-serif text-[32px] leading-none text-[#D96B43] mb-3 [font-family:'Playfair_Display',serif]"
                    aria-hidden="true"
                  >
                    &ldquo;
                  </span>
                  <p className="text-[13.5px] leading-[1.65] text-[#4B5563] m-0">{rv.text}</p>
                  <p className="mt-4 text-[13px] font-semibold text-[#003366] m-0">{rv.name}</p>
                </div>
              ))}
            </Carousel>
          ) : (
            <div className="rounded-[20px] bg-white p-6">
              <span
                className="block font-serif text-[32px] leading-none text-[#D96B43] mb-3 [font-family:'Playfair_Display',serif]"
                aria-hidden="true"
              >
                &ldquo;
              </span>
              <p className="text-[13.5px] leading-[1.65] text-[#4B5563] m-0">{activeReview.text}</p>
              <p className="mt-4 text-[13px] font-semibold text-[#003366] m-0">{activeReview.name}</p>
            </div>
          )}
        </section>

        {/* Bottom Summary & Buy Now Bar */}
        <div className="bg-white border-t border-[#E5E7EB] px-5 py-3.5 flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-[11px] text-[#6B7280] leading-tight">Total</span>
            <span className="font-serif text-[20px] font-bold text-[#003366] leading-tight [font-family:'Playfair_Display',serif]">
              {rupees(p.pricePaise * qty)}
            </span>
          </div>
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={p.stock < 1}
            className="h-[44px] px-8 rounded-full bg-[#003366] text-white text-[13.5px] font-semibold active:scale-[0.99] disabled:opacity-50 transition-all cursor-pointer border-0"
          >
            {p.stock < 1 ? 'Out of Stock' : 'Buy Now'}
          </button>
        </div>
      </div>

      {/* ── DESKTOP & TABLET VIEW (md+) ─────────────────────────────────────────── */}
      <div className="hidden md:block">
      {/* ── 01 Breadcrumb & Product Hero ────────────────────────────────────────── */}
      <section className="pt-[88px] sm:pt-[96px]" aria-label="Product details">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          {/* Breadcrumb */}
          <nav
            className="flex items-center gap-2 text-[13px] sm:text-[14px] text-[#6B7280] mb-6"
            aria-label="Breadcrumb"
          >
            <Link href="/shop" className="text-[#4B5563] hover:text-[#003366] hover:underline transition-colors">
              Shop
            </Link>
            <span className="text-[#111827] font-medium" aria-hidden="true">
              ›
            </span>
            <span className="text-[#111827] font-normal">{p.name}</span>
          </nav>

          {/* 2-Column Hero Split */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] gap-10 lg:gap-[52px]  items-start">
            {/* Left Column: 5 Vertical Thumbnails + Fixed-Height Main Product Image */}
            <div className="flex flex-col-reverse sm:grid sm:grid-cols-[80px_minmax(0,1fr)] lg:grid-cols-[88px_minmax(0,1fr)] xl:grid-cols-[96px_minmax(0,1fr)] 2xl:grid-cols-[106px_minmax(0,1fr)] gap-3 sm:gap-3.5 items-start">
              {/* Vertical Thumbnail Rail — starts strictly at top with compact uniform gap */}
              <ul
                className="grid grid-cols-5 sm:flex sm:flex-col justify-start gap-2.5 m-0 p-0 list-none"
                aria-label="Product gallery thumbnails"
              >
                {thumbList.slice(0, 5).map((item, idx) => {
                  const isActive = selectedThumb === idx;
                  return (
                    <li key={idx} className="w-full shrink-0">
                      <motion.button
                        type="button"
                        onClick={() => handleThumbClick(idx)}
                        whileHover={{ scale: 1.03 }}
                        whileTap={{ scale: 0.96 }}
                        transition={{ duration: 0.18 }}
                        aria-label={`View product photo ${idx + 1}`}
                        aria-pressed={isActive}
                        className={`block w-full aspect-square rounded-[10px] overflow-hidden border-2 transition-colors cursor-pointer p-0 bg-[#F4E6DA] ${isActive
                          ? 'border-[#003366] ring-2 ring-[#003366]/15'
                          : 'border-transparent hover:border-[#003366]/40'
                          }`}
                      >
                        <img
                          src={item.src}
                          alt={item.alt}
                          className="w-full h-full object-cover block"
                          loading="lazy"
                        />
                      </motion.button>
                    </li>
                  );
                })}
              </ul>

              {/* Main Hero Image — strictly locked height regardless of photo aspect ratio */}
              <div className="relative w-full h-[400px] sm:h-[520px] lg:h-[650px]  rounded-[14px] overflow-hidden bg-[#E9BEA2]">
                <AnimatePresence initial={false} custom={photoDir}>
                  <motion.img
                    key={activeMainPhoto.src}
                    src={activeMainPhoto.src}
                    alt={activeMainPhoto.alt}
                    custom={photoDir}
                    initial={{ opacity: 0, scale: 1.055, y: photoDir * 22 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.965, y: -photoDir * 16 }}
                    transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 w-full h-full object-cover object-center block"
                  />
                </AnimatePresence>
              </div>
            </div>

            {/* Right Column: Buy Box & About The Product */}
            <div className="flex flex-col items-start lg:pt-1">
              <h1 className="font-serif font-bold text-[30px] sm:text-[34px] xl:text-[37px] 2xl:text-[42px] leading-[1.2] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
                {p.name}
              </h1>

              {p.tagline && (
                <p className="mt-1.5 text-[15px] sm:text-[16px] leading-[1.45] text-[#003366] font-normal m-0">
                  {p.tagline}
                </p>
              )}

              {/* Star Rating Row */}
              <a
                href="#reviews"
                className="mt-3.5 inline-flex items-center gap-2.5 text-[14px] text-[#111827] hover:opacity-80 transition-opacity"
              >
                <GoldStars rating={avgRating} />
                <span className="font-medium text-[#111827]">{avgRating.toFixed(1)}</span>
                <span className="text-[#4B5563]">
                  ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </a>

              {/* Price Row */}
              <div className="mt-5 flex items-center gap-3.5 sm:gap-4 flex-wrap">
                <span className="text-[28px] sm:text-[32px] font-semibold leading-none text-[#111827]">
                  {rupees(p.pricePaise)}
                </span>
                {hasDiscount(p.mrpPaise, p.pricePaise) && (
                  <>
                    <s className="text-[16px] sm:text-[17px] font-normal text-[#4B5563] leading-none">
                      {rupees(p.mrpPaise)}
                    </s>
                    <span className="inline-flex items-center justify-center rounded-full bg-[#F5E0CE] px-3.5 py-1.5 text-[12px] sm:text-[13px] font-medium text-[#1F2937] leading-none">
                      {discountPct(p)}% Off
                    </span>
                  </>
                )}
              </div>

              {/* Choose Quantity */}
              <div className="mt-7 flex items-center gap-5">
                <span id="qty-label" className="text-[15px] sm:text-[16px] text-[#003366] font-normal">
                  Choose Quantity
                </span>
                <div className="inline-flex items-center gap-2" role="group" aria-labelledby="qty-label">
                  <button
                    type="button"
                    onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                    disabled={qty <= 1}
                    aria-label="Decrease quantity"
                    className="w-7 h-7 flex items-center justify-center text-[#003366] text-[16px] rounded hover:bg-[#FAF1EA] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer bg-transparent border-0"
                  >
                    −
                  </button>
                  <output
                    aria-live="polite"
                    className="min-w-[44px] h-[28px] px-2 rounded-[4px] border border-[#003366]/60 bg-white flex items-center justify-center text-[13px] font-medium text-[#003366]"
                  >
                    {qty}
                  </output>
                  <button
                    type="button"
                    onClick={() => setQty((prev) => Math.min(p.stock || 20, prev + 1))}
                    disabled={qty >= (p.stock || 20)}
                    aria-label="Increase quantity"
                    className="w-7 h-7 flex items-center justify-center text-[#003366] text-[16px] rounded hover:bg-[#FAF1EA] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer bg-transparent border-0"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Action Buttons Row */}
              <div className="mt-4 flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={p.stock < 1}
                  className="h-[38px] min-w-[144px] px-6 rounded-[5px] bg-[#003366] text-white text-[13px] sm:text-[14px] font-medium hover:bg-[#00264d] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer border-0"
                >
                  {p.stock < 1 ? 'Out of Stock' : 'Buy Now'}
                </button>
                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={p.stock < 1}
                  className="h-[38px] min-w-[144px] px-6 rounded-[5px] bg-[#003366] text-white text-[13px] sm:text-[14px] font-medium hover:bg-[#00264d] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer border-0"
                >
                  {added ? 'Added ✓' : 'Add to Cart'}
                </button>
                <button
                  type="button"
                  onClick={handleWishlist}
                  aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                  aria-pressed={wishlisted}
                  className="w-[38px] h-[38px] rounded-[5px] border border-[#003366]/45 bg-white text-[#003366] flex items-center justify-center hover:bg-[#FAF1EA] transition-colors cursor-pointer p-0"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[17px] h-[17px]"
                    fill={wishlisted ? '#C97B72' : 'none'}
                    stroke={wishlisted ? '#C97B72' : 'currentColor'}
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Share product"
                  className="w-[38px] h-[38px] rounded-[5px] border border-[#003366]/45 bg-white text-[#003366] flex items-center justify-center hover:bg-[#FAF1EA] transition-colors cursor-pointer p-0"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="w-[17px] h-[17px]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="18" cy="5" r="2.5" />
                    <circle cx="6" cy="12" r="2.5" />
                    <circle cx="18" cy="19" r="2.5" />
                    <path d="M8.2 10.7l7.6-4.4M8.2 13.3l7.6 4.4" />
                  </svg>
                </button>
              </div>
              {shareMsg && (
                <p className="mt-2 text-[12px] text-[#003366] m-0" role="status">
                  {shareMsg}
                </p>
              )}

              {/* Pincode Check Row */}
              <form
                onSubmit={checkPin}
                className="mt-4 flex items-center gap-4 w-full max-w-[340px]"
                aria-label="Check delivery pincode"
              >
                <input
                  type="text"
                  name="pin"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  placeholder="Enter pincode"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="!min-h-0 h-[38px] w-[220px] sm:w-[238px] !rounded-[5px] !border !border-[#9CA3AF] !bg-white !px-3.5 !py-0 text-[13px] text-[#111827] placeholder:text-[#9CA3AF] focus:!border-[#003366] outline-none"
                />
                <button
                  type="submit"
                  className="text-[14px] font-medium text-[#003366] hover:underline bg-transparent border-0 p-0 cursor-pointer shrink-0"
                >
                  Check
                </button>
              </form>
              {pinMsg && (
                <p
                  className={`mt-2 text-[12.5px] m-0 ${pinErr ? 'text-[#B91C1C]' : 'text-[#166534]'}`}
                  role="status"
                >
                  {pinMsg}
                </p>
              )}

              {/* Thin Section Divider */}
              <hr className="w-full border-0 border-t border-[#E5E7EB] my-6" />

              {/* About The Product */}
              <h2 className="text-[16px] sm:text-[17px] font-medium text-[#003366] m-0 mb-4 [font-family:'Poppins',sans-serif]">
                About The Product
              </h2>

              {kind === 'journal' ? (
                <>
                  <ul className="m-0 pl-5 space-y-5 text-[13.5px] sm:text-[14px] leading-[1.68] text-[#6B7280] list-disc marker:text-[#6B7280]">
                    <li>
                      <span className="block text-[#4B5563] font-normal">
                        Thoughtfully guided prompts
                      </span>
                      Designed to gently lead you through your thoughts and emotions, these prompts
                      help you understand your anxiety, find clarity, and build healthier mental
                      habits—without feeling overwhelming.
                    </li>
                    <li>
                      <span className="block text-[#4B5563] font-normal">
                        Mindfulness and grounding techniques
                      </span>
                      Includes calming exercises like breath-work, body scans, and sensory check-ins
                      to help you anchor yourself during anxious moments. Perfect for both beginners
                      and those familiar with mindfulness.
                    </li>
                  </ul>

                  {more && (
                    <div className="mt-4 pl-5 space-y-2.5 text-[13.5px] sm:text-[14px] leading-[1.68] text-[#6B7280]">
                      <p className="m-0">{p.description}</p>
                      <p className="m-0 text-[#4B5563]">
                        Hardcover cloth-textured binding · 100 GSM bleed-resistant matte paper ·
                        Therapist-reviewed CBT &amp; mindfulness layouts.
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setMore((prev) => !prev)}
                    className="mt-5 inline-block text-[13.5px] text-[#6B7280] border-0 border-b border-[#9CA3AF] pb-0.5 bg-transparent hover:text-[#003366] hover:border-[#003366] transition-colors cursor-pointer"
                  >
                    {more ? 'Read Less' : 'Read More'}
                  </button>
                </>
              ) : (
                <p className="m-0 text-[14px] leading-[1.7] text-[#6B7280]">{p.description}</p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── 02 Inside The Journal ───────────────────────────────────────────────── */}
      {kind !== 'box' && (
        <section className="mt-[96px] sm:mt-[120px]" aria-labelledby="inside-journal-heading">
          <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
            <h2
              id="inside-journal-heading"
              className="font-serif font-bold text-[34px] sm:text-[40px] leading-[1.2] text-[#003366] text-center m-0 mb-12 sm:mb-14 [font-family:'Playfair_Display',serif]"
            >
              Inside The Journal
            </h2>

            <ul className="w-full max-w-[86%] mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 sm:gap-12 list-none p-0 m-0">
              {INSIDE_ITEMS.map((item) => (
                <li
                  key={item.label.join(' ')}
                  className="flex flex-col items-center text-center"
                >
                  <div className="h-[64px] flex items-center justify-center mb-4">
                    <JournalIconMotion
                      name={item.iconName}
                      size={item.size}
                      color="#000000"
                      speed={item.speed}
                      delay={item.delay}
                      repeatDelay={item.repeatDelay}
                      randomRepeat
                      ariaLabel={`${item.label.join(' ')} icon`}
                    />
                  </div>
                  <span className="text-[15px] sm:text-[16px] font-medium leading-[1.4] text-[#003366]">
                    {item.label[0]}
                    {item.label[1] && (
                      <>
                        <br />
                        {item.label[1]}
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ── 03 A Peek Inside ────────────────────────────────────────────────────── */}
      {kind !== 'box' && (
        <section className="mt-[96px] sm:mt-[120px]" aria-labelledby="peek-inside-heading">
          <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
            <h2
              id="peek-inside-heading"
              className="font-serif font-bold text-[34px] sm:text-[40px] leading-[1.2] text-[#003366] m-0 mb-10 sm:mb-12 [font-family:'Playfair_Display',serif]"
            >
              A Peek Inside
            </h2>

            <div className="flex items-center gap-4 sm:gap-7 lg:gap-9">
              {/* Previous Spread Arrow */}
              <button
                type="button"
                onClick={() => stepPeek(-1)}
                aria-label="Previous journal pages"
                className="w-[44px] h-[44px] sm:w-[54px] sm:h-[54px] rounded-full border-[1.5px] border-[#111827] bg-white text-[#111827] flex items-center justify-center shrink-0 hover:bg-[#FAF1EA] active:scale-95 transition-all cursor-pointer p-0"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 6l-6 6 6 6" />
                </svg>
              </button>

              {/* 2-Card Spread Showcase with directional slide motion */}
              <div className="flex-1 overflow-hidden relative">
                <AnimatePresence initial={false} custom={peekDir} mode="popLayout">
                  <motion.div
                    key={peekIndex}
                    custom={peekDir}
                    initial={{ opacity: 0, x: peekDir > 0 ? '14%' : '-14%', scale: 0.985 }}
                    animate={{ opacity: 1, x: '0%', scale: 1 }}
                    exit={{ opacity: 0, x: peekDir > 0 ? '-14%' : '14%', scale: 0.985 }}
                    transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
                    className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 lg:gap-10"
                  >
                    {visiblePeeks.map((spread, idx) => (
                      <div
                        key={`${spread.src}-${idx}`}
                        className={`w-full aspect-[16/10.6] overflow-hidden bg-[#F4E6DA] ${idx === 1 ? 'hidden md:block' : 'block'
                          }`}
                      >
                        <img
                          src={spread.src}
                          alt={spread.alt}
                          className="w-full h-full object-cover object-center block"
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Next Spread Arrow */}
              <button
                type="button"
                onClick={() => stepPeek(1)}
                aria-label="Next journal pages"
                className="w-[44px] h-[44px] sm:w-[54px] sm:h-[54px] rounded-full border-[1.5px] border-[#111827] bg-white text-[#111827] flex items-center justify-center shrink-0 hover:bg-[#FAF1EA] active:scale-95 transition-all cursor-pointer p-0"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ── 04 Who Is This For? ─────────────────────────────────────────────────── */}
      <section className="mt-[96px] sm:mt-[120px]" aria-labelledby="who-for-heading">
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <h2
            id="who-for-heading"
            className="font-serif font-bold text-[34px] sm:text-[40px] leading-[1.2] text-[#003366] text-center m-0 mb-12 sm:mb-14 [font-family:'Playfair_Display',serif]"
          >
            Who Is This For?
          </h2>

          <ul className="w-full max-w-[88%] mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 sm:gap-12 list-none p-0 m-0">
            {WHO_ITEMS.map((item) => (
              <li
                key={item.label.join(' ')}
                className="flex flex-col items-center text-center"
              >
                <div className="h-[64px] flex items-center justify-center mb-4">
                  <img
                    src={item.icon}
                    alt=""
                    className={`${item.imgClass} object-contain block`}
                    loading="lazy"
                  />
                </div>
                <span className="text-[15px] sm:text-[16px] font-medium leading-[1.4] text-[#003366]">
                  {item.label[0]}
                  {item.label[1] && (
                    <>
                      <br />
                      {item.label[1]}
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>

          {/* ── 05 Trust Feature Strip ──────────────────────────────────────────── */}
          <div
            className="mt-[68px] sm:mt-[84px] w-full rounded-[10px] bg-[#FAF0E8] border border-[#D9A79B] px-4 md:px-6 lg:px-14 py-5 lg:py-7"
            aria-label="Paniquill quality highlights"
          >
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
        </div>
      </section>

      {/* ── 06 What Our Customers Say ───────────────────────────────────────────── */}
      <section
        id="reviews"
        className="mt-[96px] sm:mt-[120px] pb-[96px] sm:pb-[120px]"
        aria-labelledby="customer-reviews-heading"
      >
        <div className="max-w-[90%] mx-auto px-6 sm:px-10 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.98fr)_minmax(0,1.02fr)] gap-10 lg:gap-14 items-start">
            {/* Left Review Column */}
            <div>
              <h2
                id="customer-reviews-heading"
                className="font-serif font-bold text-[34px] sm:text-[40px] leading-[1.2] text-[#003366] m-0 mb-8 [font-family:'Playfair_Display',serif]"
              >
                What Our Customers Say
              </h2>

              <div className="flex flex-col sm:flex-row items-start gap-6 sm:gap-8">
                {/* Customer Portrait Card */}
                <div className="w-[132px] sm:w-[156px] xl:w-[172px] h-[175px] sm:h-[200px] xl:h-[218px] rounded-[8px] bg-[#D9D9D9] shrink-0 overflow-hidden">
                  {activeReview.avatarUrl && (
                    <img
                      src={activeReview.avatarUrl}
                      alt={activeReview.name}
                      className="w-full h-full object-cover block"
                    />
                  )}
                </div>

                {/* Review Quote & Attribution */}
                <div className="flex flex-col justify-between pt-1 max-w-[440px]">
                  <p className="text-[15px] sm:text-[16px] leading-[1.6] text-[#111827] font-normal m-0">
                    &ldquo;{activeReview.text}&rdquo;
                  </p>
                  <p className="mt-6 sm:mt-8 text-[15px] sm:text-[16px] font-medium text-[#111827] m-0">
                    {activeReview.name}
                  </p>
                </div>
              </div>

              {/* Outline Stars + Multi-review Switcher / Write Review Trigger */}
              <div className="mt-6 flex items-center justify-between flex-wrap gap-4">
                <ReviewOutlineStars rating={activeReview.rating || 5} />

                <div className="flex items-center gap-4">
                  {displayReviews.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      {displayReviews.map((rv, idx) => (
                        <button
                          key={rv.id || idx}
                          type="button"
                          onClick={() => setActiveReviewIdx(idx)}
                          aria-label={`Show review ${idx + 1}`}
                          className={`h-2 rounded-full transition-all border-0 p-0 cursor-pointer ${idx === activeReviewIdx
                            ? 'w-5 bg-[#003366]'
                            : 'w-2 bg-[#D1D5DB] hover:bg-[#9CA3AF]'
                            }`}
                        />
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowReviewForm((prev) => !prev);
                      setRevSent(false);
                      setRevMsg('');
                    }}
                    className="text-[13px] font-medium text-[#003366] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    {showReviewForm ? 'Close' : 'Write a review'}
                  </button>
                </div>
              </div>

              {/* Expandable Review Submission Form */}
              {showReviewForm && (
                <div className="mt-6 rounded-[12px] bg-[#FAF0E8] border border-[#E6CFC3] p-5 sm:p-6">
                  {!revSent ? (
                    <form onSubmit={submitReview} className="space-y-4">
                      <div className="flex items-center justify-between gap-4 flex-wrap">
                        <span className="text-[14px] font-medium text-[#003366]">Your rating</span>
                        <div className="flex items-center gap-1" role="radiogroup" aria-label="Your rating">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              role="radio"
                              aria-checked={rating === n}
                              aria-label={`${n} star${n === 1 ? '' : 's'}`}
                              onClick={() => setRating(n)}
                              className={`text-[22px] leading-none p-1 bg-transparent border-0 cursor-pointer ${rating >= n ? 'text-[#E69A38]' : 'text-[#D1D5DB]'
                                }`}
                            >
                              ★
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="text"
                        placeholder="Your name (e.g. Ananya, Bengaluru)"
                        value={revName}
                        onChange={(e) => setRevName(e.target.value)}
                        className="!min-h-0 h-[40px] w-full !rounded-[6px] !border !border-[#D9C4B8] !bg-white !px-3.5 !py-0 text-[13.5px] text-[#111827]"
                      />
                      <textarea
                        rows={3}
                        required
                        minLength={5}
                        maxLength={1000}
                        placeholder="Share how this journal has supported your routine..."
                        value={revText}
                        onChange={(e) => setRevText(e.target.value)}
                        className="w-full !rounded-[6px] !border !border-[#D9C4B8] !bg-white !p-3 text-[13.5px] text-[#111827] resize-y"
                      />
                      {revMsg && <p className="text-[13px] text-[#B91C1C] m-0">{revMsg}</p>}
                      <button
                        type="submit"
                        className="h-[38px] px-6 rounded-[5px] bg-[#003366] text-white text-[13.5px] font-medium hover:bg-[#00264d] transition-colors cursor-pointer border-0"
                      >
                        Submit Review
                      </button>
                    </form>
                  ) : (
                    <p className="text-[14px] text-[#166534] m-0">{revMsg}</p>
                  )}
                </div>
              )}
            </div>

            {/* Right Review Media Feature Box */}
            <div className="w-full h-[260px] sm:h-[320px] lg:h-[340px] xl:h-[360px] rounded-[10px] bg-[#D9D9D9] overflow-hidden lg:mt-2">
              {activeReview.mediaUrl && (
                <img
                  src={activeReview.mediaUrl}
                  alt={`Customer photo by ${activeReview.name}`}
                  className="w-full h-full object-cover block"
                />
              )}
            </div>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}

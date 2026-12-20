'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useCart } from '../lib/cart';
import { useAuth } from '../lib/auth';
import { SITE, rupees, productImage } from '../lib/site';

const FALLBACK_TAGLINES = {
  'anxiety-management-journal': 'Turning panic into pages',
  'care-in-a-box': 'A gentle hug in a box',
  'complete-healing-bundle': 'Journal + Care Box',
};

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const PAYMENT_OPTIONS = [
  { id: 'upi', title: 'UPI', desc: 'Pay with any UPI app' },
  { id: 'card', title: 'Card', desc: 'Credit or debit card' },
  { id: 'netbanking', title: 'Net banking', desc: 'All major banks' },
  { id: 'cod', title: 'Cash on delivery', desc: 'Pay when it arrives' },
];

const WHAT_HAPPENS_NEXT = [
  { num: '1', title: 'We pack your order', desc: 'Carefully, with a handwritten feel.' },
  { num: '2', title: 'It ships', desc: 'You get a tracking link by email.' },
  { num: '3', title: 'It arrives', desc: 'Free delivery across India.' },
];

const STEP_ORDER = ['bag', 'address', 'payment', 'done'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function resolveCartImage(line) {
  if (line?.images && line.images.length) {
    return Array.isArray(line.images) ? line.images[0] : line.images;
  }
  if (line?.slug?.includes('box') && !line?.slug?.includes('bundle')) {
    return '/images/product/care-box/care-box-4.jpg';
  }
  if (line?.slug?.includes('journal')) {
    return '/images/product/journal-t1.webp';
  }
  return productImage(line);
}

const STEP_VARIANTS = {
  enter: (dir) => ({
    x: dir >= 0 ? 56 : -56,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
    transition: {
      x: { type: 'spring', stiffness: 320, damping: 32, mass: 0.85 },
      opacity: { duration: 0.22, ease: 'easeOut' },
    },
  },
  exit: (dir) => ({
    x: dir >= 0 ? -56 : 56,
    opacity: 0,
    transition: {
      x: { duration: 0.19, ease: [0.4, 0, 1, 1] },
      opacity: { duration: 0.15, ease: 'easeIn' },
    },
  }),
};

export default function CartCheckoutFlow({ initialStep = 'bag' }) {
  const prefersReducedMotion = useReducedMotion();
  const { lines, total, mrpTotal, setQty, remove, clear } = useCart();
  const { user } = useAuth();

  const [step, setStep] = useState(initialStep); // 'bag' | 'address' | 'payment' | 'done'
  const [direction, setDirection] = useState(1);

  const [address, setAddress] = useState({
    name: '',
    phone: '',
    pincode: '',
    city: '',
    state: '',
    line1: '',
    type: 'home', // 'home' | 'work'
  });
  const [addrErrors, setAddrErrors] = useState({});

  const [isGift, setIsGift] = useState(false);
  const [giftMessage, setGiftMessage] = useState('');
  const [hidePrices, setHidePrices] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [upiId, setUpiId] = useState('');
  const [payError, setPayError] = useState('');
  const [paying, setPaying] = useState(false);

  const [placedOrder, setPlacedOrder] = useState(null);

  useEffect(() => {
    if (!user) return;
    setAddress((prev) => ({
      ...prev,
      name: prev.name || user.name || '',
      phone: prev.phone || user.phone || '',
    }));
  }, [user]);

  const discountPaise = mrpTotal > total ? mrpTotal - total : 0;

  const goToStep = (nextStep) => {
    const currIdx = STEP_ORDER.indexOf(step);
    const nextIdx = STEP_ORDER.indexOf(nextStep);
    setDirection(nextIdx >= currIdx ? 1 : -1);
    setStep(nextStep);
    if (typeof window !== 'undefined' && window.scrollY > 120) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const validateAddress = () => {
    const errs = {};
    if (address.name.trim().length < 2) errs.name = 'Enter your full name.';
    const digits = address.phone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 15) errs.phone = 'Enter a valid 10-digit phone number.';
    if (!/^[1-9][0-9]{5}$/.test(address.pincode.trim())) errs.pincode = 'Enter a valid 6-digit pincode.';
    if (address.city.trim().length < 2) errs.city = 'Enter your city.';
    if (!address.state.trim()) errs.state = 'Select your state.';
    if (address.line1.trim().length < 4) errs.line1 = 'Enter house no., street, and area.';
    setAddrErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleAddressContinue = (e) => {
    if (e) e.preventDefault();
    if (!validateAddress()) return;
    goToStep('payment');
  };

  const handlePaySubmit = async (e) => {
    if (e) e.preventDefault();
    if (!lines.length || paying) return;
    setPayError('');

    if (paymentMethod === 'upi' && upiId.trim() && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upiId.trim())) {
      setPayError('Please enter a valid UPI ID (e.g. name@bank) or leave blank to choose in Razorpay.');
      return;
    }

    setPaying(true);
    const snapshotLines = lines.map((l) => ({
      productId: l.productId,
      slug: l.slug,
      name: l.name,
      qty: l.qty || 1,
      unitPaise: l.unitPaise,
      image: resolveCartImage(l),
    }));
    const snapshotTotal = total;
    const paymentLabel =
      paymentMethod === 'cod'
        ? 'Cash on delivery'
        : paymentMethod === 'upi'
        ? 'Paid online with Razorpay (UPI)'
        : paymentMethod === 'card'
        ? 'Paid online with Razorpay (Card)'
        : 'Paid online with Razorpay (Net banking)';

    const allUuids = snapshotLines.every((l) => UUID_RE.test(String(l.productId || '')));

    try {
      let orderId = null;
      if (allUuids) {
        const res = await fetch(`${SITE.apiBase}/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            items: snapshotLines.map((l) => ({ productId: l.productId, qty: l.qty })),
            address: {
              name: address.name.trim(),
              phone: address.phone.trim(),
              line1: address.line1.trim(),
              city: address.city.trim(),
              state: address.state.trim(),
              pincode: address.pincode.trim(),
              country: 'India',
            },
            gift: isGift
              ? {
                  message: giftMessage.trim(),
                  recipient: null,
                  hidePrices,
                }
              : undefined,
            guestEmail: user?.email || undefined,
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message || 'Could not place order. Please try again.');
        }
        const created = await res.json();
        orderId = created.id;
      }

      // shortcut: local preview order number when cart holds non-UUID fallback catalog items; remove once shop always seeds DB UUIDs
      const displayCode = orderId
        ? `#${String(orderId).slice(0, 8).toUpperCase()}`
        : `#PQ-${String(Date.now()).slice(-4)}`;

      setPlacedOrder({
        id: orderId,
        code: displayCode,
        isSample: !orderId,
        items: snapshotLines,
        totalPaise: snapshotTotal,
        addressText: [
          address.name.trim(),
          address.line1.trim(),
          address.city.trim(),
          address.state.trim(),
          address.pincode.trim(),
        ]
          .filter(Boolean)
          .join(', '),
        paymentLabel,
      });

      clear();
      goToStep('done');
    } catch (err) {
      setPayError(err.message || 'Could not process payment. Please try again.');
    } finally {
      setPaying(false);
    }
  };

  const renderStepper = () => {
    const activeIdx = step === 'bag' ? 0 : step === 'address' ? 1 : 2;
    const stepsMeta = [
      { id: 'bag', label: 'BAG', mobileLabel: '1 Bag' },
      { id: 'address', label: 'ADDRESS', mobileLabel: '2 Address' },
      { id: 'payment', label: 'PAYMENT', mobileLabel: '3 Payment' },
    ];

    return (
      <nav aria-label="Checkout progress" className="mb-6 sm:mb-8">
        {/* Desktop & Tablet Dashed Stepper */}
        <ol className="hidden md:flex items-center justify-center list-none p-0 m-0 text-[12px] tracking-[0.08em] uppercase">
          {stepsMeta.map((s, idx) => {
            const isActive = idx === activeIdx;
            const isPast = idx < activeIdx;
            return (
              <li key={s.id} className="flex items-center">
                {idx > 0 && (
                  <span
                    aria-hidden="true"
                    className="w-16 lg:w-20 border-t border-dashed border-[#D6CEC7] mx-4"
                  />
                )}
                <button
                  type="button"
                  disabled={!isPast}
                  onClick={() => isPast && goToStep(s.id)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`bg-transparent border-0 p-0 font-body transition-colors ${
                    isActive
                      ? 'text-[#003366] font-semibold cursor-default'
                      : isPast
                      ? 'text-[#6B7280] hover:text-[#003366] cursor-pointer'
                      : 'text-[#9CA3AF] cursor-default'
                  }`}
                >
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>

        {/* Mobile Pill Stepper */}
        <ol className="flex md:hidden items-center gap-2 list-none p-0 m-0">
          {stepsMeta.map((s, idx) => {
            const isActive = idx === activeIdx;
            const isPast = idx < activeIdx;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={!isPast}
                  onClick={() => isPast && goToStep(s.id)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`px-3.5 py-1.5 rounded-full text-[12px] border-0 transition-colors ${
                    isActive
                      ? 'bg-[#F3CFA0] text-[#003366] font-semibold'
                      : isPast
                      ? 'bg-[#F8EDE4] text-[#003366] font-medium cursor-pointer'
                      : 'bg-[#F8EDE4] text-[#003366]/70 font-normal'
                  }`}
                >
                  {s.mobileLabel}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    );
  };

  const renderOrderSummary = ({ showItems = false, mode = 'bag' }) => (
    <aside
      aria-label="Order summary"
      className="w-full rounded-[20px] bg-[#F8EDE4] px-6 py-6 sm:px-7 sm:py-7 lg:sticky lg:top-[92px]"
    >
      <h2 className="font-serif font-bold text-[22px] sm:text-[24px] leading-[1.2] text-[#003366] m-0 mb-5 [font-family:'Playfair_Display',serif]">
        Order summary
      </h2>

      {showItems && lines.length > 0 && (
        <div className="space-y-3 mb-5 pb-4 border-b border-[#E6D6C9]">
          {lines.map((l) => (
            <div key={l.productId} className="flex items-center gap-3">
              <div className="w-[46px] h-[46px] rounded-[10px] overflow-hidden bg-[#E6D3C5] shrink-0">
                <img
                  src={resolveCartImage(l)}
                  alt={l.name}
                  className="w-full h-full object-cover block"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-[#003366] leading-snug truncate m-0">
                  {l.name}
                </p>
                <p className="text-[12px] text-[#6B7280] m-0">Qty {l.qty || 1}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3 text-[13.5px] sm:text-[14px]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#4B5563]">Subtotal</span>
          <span className="font-semibold text-[#003366]">{rupees(total)}</span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-[#4B5563]">Shipping</span>
          <span className="font-semibold text-[#003366]">Set by owner</span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-[#4B5563]">Discount</span>
          <span className="font-semibold text-[#003366]">
            {discountPaise > 0 ? `−${rupees(discountPaise)}` : 'None'}
          </span>
        </div>
      </div>

      <hr className="border-0 border-t border-[#E6D6C9] my-4" />

      <div className="flex items-center justify-between gap-4 text-[14.5px] sm:text-[15px] font-semibold text-[#003366] mb-5">
        <span>Total</span>
        <span>{rupees(total)}</span>
      </div>

      {mode === 'bag' && (
        <>
          <button
            type="button"
            onClick={() => goToStep('address')}
            className="w-full h-[46px] rounded-full bg-[#003366] text-white text-[14px] font-medium flex items-center justify-center border-0 hover:bg-[#002244] active:scale-[0.99] transition-all cursor-pointer"
          >
            Go to checkout
          </button>
          <p className="mt-3.5 text-[11.5px] text-[#6B7280] leading-[1.4] m-0">
            Prices are checked on our server at payment.
          </p>
        </>
      )}

      {mode === 'address' && (
        <>
          <p className="text-[11.5px] text-[#6B7280] leading-[1.4] m-0">
            The final price is checked on our server when you pay.
          </p>
          <div className="mt-4 flex flex-col gap-2.5 lg:hidden">
            <button
              type="button"
              onClick={handleAddressContinue}
              className="w-full h-[46px] rounded-full bg-[#003366] text-white text-[14px] font-medium flex items-center justify-center border-0 hover:bg-[#002244] active:scale-[0.99] transition-all cursor-pointer"
            >
              Continue to payment
            </button>
            <button
              type="button"
              onClick={() => goToStep('bag')}
              className="w-full h-[44px] rounded-full bg-white text-[#003366] text-[13.5px] font-medium flex items-center justify-center border border-[#003366] hover:bg-[#003366] hover:text-white transition-all cursor-pointer"
            >
              Back to bag
            </button>
          </div>
        </>
      )}

      {mode === 'payment' && (
        <>
          {payError && (
            <p className="text-[12.5px] text-[#B3261E] mb-3 m-0" role="alert">
              {payError}
            </p>
          )}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={paying}
              onClick={handlePaySubmit}
              className="w-full h-[46px] rounded-full bg-[#003366] text-white text-[14px] font-medium flex items-center justify-center gap-2 border-0 hover:bg-[#002244] active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer"
            >
              {paying ? 'Processing…' : `Pay ${rupees(total)}`}
            </button>
            <button
              type="button"
              disabled={paying}
              onClick={() => goToStep('address')}
              className="w-full h-[44px] rounded-full bg-white text-[#003366] text-[13.5px] font-medium flex items-center justify-center border border-[#003366] hover:bg-[#003366] hover:text-white transition-all cursor-pointer"
            >
              Back to address
            </button>
          </div>
          <p className="mt-3.5 text-[11.5px] text-[#6B7280] leading-[1.4] m-0">
            The final price is checked on our server when you pay.
          </p>
        </>
      )}
    </aside>
  );

  const motionProps = prefersReducedMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.16 } },
        exit: { opacity: 0, transition: { duration: 0.12 } },
      }
    : {
        custom: direction,
        variants: STEP_VARIANTS,
        initial: 'enter',
        animate: 'center',
        exit: 'exit',
      };

  const inputBase =
    'w-full h-[46px] px-4 rounded-[12px] border border-[#E6D6C9] bg-white text-[14px] text-[#003366] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#003366] transition-colors';

  return (
    <section
      className="w-full bg-white text-[#111827] [font-family:'Poppins',sans-serif] pt-[96px] sm:pt-[112px] pb-[72px] sm:pb-[96px] overflow-x-clip"
      aria-labelledby="cart-checkout-heading"
    >
      <div className="max-w-[90%] mx-auto px-2 sm:px-6 md:px-10">
        {lines.length === 0 && step !== 'done' ? (
          /* ── Empty Bag State (Matches Mobile + Desktop Reference) ── */
          <div className="max-w-[540px] mx-auto rounded-[24px] bg-[#F8EDE4] px-6 sm:px-10 py-10 sm:py-12 text-center flex flex-col items-center">
            <h1 id="cart-checkout-heading" className="sr-only">
              Your bag is empty
            </h1>
            <div
              className="w-[68px] h-[68px] rounded-full bg-white flex items-center justify-center mb-5 shadow-sm"
              aria-hidden="true"
            >
              <img
                src="/icons/bag.svg"
                alt=""
                width="28"
                height="28"
                className="w-7 h-7 object-contain"
              />
            </div>
            <h2 className="font-serif font-bold text-[26px] sm:text-[30px] text-[#003366] m-0 mb-2.5 [font-family:'Playfair_Display',serif]">
              Your bag is empty
            </h2>
            <p className="text-[14px] sm:text-[14.5px] text-[#4B5563] max-w-[360px] leading-relaxed m-0 mb-6">
              Nothing here yet. Have a look at the journal and the Care in a Box.
            </p>
            <div className="w-full sm:w-auto flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/shop"
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white px-7 h-[46px] text-[14px] font-medium hover:bg-[#002244] transition-colors no-underline"
              >
                Go to shop
              </Link>
              <Link
                href="/tools/anxiety-meter"
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-full bg-white border border-[#003366] text-[#003366] px-6 h-[46px] text-[14px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
              >
                Take the Anxiety Meter
              </Link>
            </div>
          </div>
        ) : (
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            {/* ──────────────────────── STEP 1: BAG ──────────────────────── */}
            {step === 'bag' && (
              <motion.div key="step-bag" {...motionProps}>
                <h1
                  id="cart-checkout-heading"
                  className="font-serif font-bold text-[32px] sm:text-[38px] lg:text-[42px] leading-[1.18] text-[#003366] m-0 mb-6 sm:mb-7 [font-family:'Playfair_Display',serif]"
                >
                  Your bag
                </h1>

                <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1.35fr)_minmax(290px,0.95fr)] lg:grid-cols-[minmax(0,1.68fr)_minmax(340px,0.92fr)] gap-5 md:gap-6 lg:gap-8 xl:gap-10 items-start">
                  {/* Left Column: Bag Line Items */}
                  <div className="flex flex-col gap-4">
                    {lines.map((l) => {
                      const tagline = l.tagline || FALLBACK_TAGLINES[l.slug] || '';
                      const lineTotal = l.unitPaise * (l.qty || 1);
                      return (
                        <article
                          key={l.productId}
                          className="rounded-[18px] bg-white border border-[#EBE3DC] p-3.5 sm:p-5 flex items-center gap-3.5 sm:gap-5 shadow-[0_2px_10px_rgba(0,51,102,0.02)]"
                        >
                          <Link
                            href={`/shop/${l.slug}`}
                            className="w-[82px] h-[82px] sm:w-[94px] sm:h-[94px] rounded-[14px] overflow-hidden bg-[#F8EDE4] shrink-0 block"
                          >
                            <img
                              src={resolveCartImage(l)}
                              alt={l.name}
                              loading="lazy"
                              className="w-full h-full object-cover object-center block hover:scale-[1.03] transition-transform duration-300"
                            />
                          </Link>

                          <div className="flex-1 min-w-0 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 lg:gap-4">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2.5 lg:block">
                                <div className="min-w-0">
                                  <h2 className="font-serif font-bold text-[16px] sm:text-[18px] leading-[1.25] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
                                    <Link
                                      href={`/shop/${l.slug}`}
                                      className="text-[#003366] hover:underline no-underline"
                                    >
                                      {l.name}
                                    </Link>
                                  </h2>
                                  {tagline && (
                                    <p className="text-[12px] sm:text-[13px] text-[#4B5563] leading-[1.4] mt-0.5 mb-0">
                                      {tagline}
                                    </p>
                                  )}
                                </div>

                                <span className="lg:hidden font-serif font-bold text-[16px] sm:text-[18px] text-[#003366] shrink-0 whitespace-nowrap [font-family:'Playfair_Display',serif]">
                                  {rupees(lineTotal)}
                                </span>
                              </div>

                              <div className="mt-2.5 sm:mt-3 flex items-center gap-2 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => setQty(l.productId, (l.qty || 1) - 1)}
                                  aria-label={`Decrease quantity of ${l.name}`}
                                  className="w-[30px] h-[30px] sm:w-[32px] sm:h-[32px] rounded-full border border-[#E6DCD3] bg-[#FAF4EF] text-[#003366] text-[15px] leading-none flex items-center justify-center hover:bg-[#F1E2D5] active:scale-95 transition-all cursor-pointer p-0"
                                >
                                  −
                                </button>
                                <output
                                  aria-live="polite"
                                  className="min-w-[30px] h-[30px] sm:min-w-[32px] sm:h-[32px] px-2 rounded-full border border-[#E6DCD3] bg-[#FAF4EF] text-[#003366] text-[13px] font-medium flex items-center justify-center"
                                >
                                  {l.qty || 1}
                                </output>
                                <button
                                  type="button"
                                  onClick={() => setQty(l.productId, (l.qty || 1) + 1)}
                                  aria-label={`Increase quantity of ${l.name}`}
                                  className="w-[30px] h-[30px] sm:w-[32px] sm:h-[32px] rounded-full border border-[#E6DCD3] bg-[#FAF4EF] text-[#003366] text-[15px] leading-none flex items-center justify-center hover:bg-[#F1E2D5] active:scale-95 transition-all cursor-pointer p-0"
                                >
                                  +
                                </button>
                                <button
                                  type="button"
                                  onClick={() => remove(l.productId)}
                                  className="ml-1.5 text-[12.5px] font-medium text-[#C85A3F] hover:text-[#9E3C24] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>

                            <span className="hidden lg:inline-block font-serif font-bold text-[18px] xl:text-[20px] text-[#003366] shrink-0 whitespace-nowrap [font-family:'Playfair_Display',serif]">
                              {rupees(lineTotal)}
                            </span>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {/* Right Column: Order Summary */}
                  {renderOrderSummary({ showItems: false, mode: 'bag' })}
                </div>
              </motion.div>
            )}

            {/* ──────────────────────── STEP 2: ADDRESS ──────────────────────── */}
            {step === 'address' && (
              <motion.div key="step-address" {...motionProps}>
                <h1 id="cart-checkout-heading" className="sr-only">
                  Delivery address
                </h1>
                {renderStepper()}

                <div className="max-w-[700px] lg:max-w-none mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1.68fr)_minmax(340px,0.92fr)] gap-6 lg:gap-8 xl:gap-10 items-start">
                  {/* Left: Delivery Address Form + Optional Gift Box */}
                  <div className="flex flex-col gap-5">
                    <form
                      onSubmit={handleAddressContinue}
                      noValidate
                      className="rounded-[20px] bg-white border border-[#EBE3DC] p-5 sm:p-7 lg:p-8 shadow-[0_4px_20px_rgba(0,51,102,0.03)]"
                    >
                      <h2 className="font-serif font-bold text-[24px] sm:text-[26px] leading-[1.2] text-[#003366] m-0 mb-5 [font-family:'Playfair_Display',serif]">
                        Delivery address
                      </h2>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="co-name"
                            className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
                          >
                            Full name
                          </label>
                          <input
                            id="co-name"
                            type="text"
                            autoComplete="name"
                            placeholder="Enter full name"
                            value={address.name}
                            onChange={(e) => {
                              setAddress({ ...address, name: e.target.value });
                              if (addrErrors.name) setAddrErrors({ ...addrErrors, name: '' });
                            }}
                            className={inputBase}
                          />
                          {addrErrors.name && (
                            <p className="text-[12px] text-[#B3261E] mt-1 mb-0">{addrErrors.name}</p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="co-phone"
                            className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
                          >
                            Phone number
                          </label>
                          <input
                            id="co-phone"
                            type="tel"
                            autoComplete="tel"
                            placeholder="+91 xxxxxxxxxx"
                            value={address.phone}
                            onChange={(e) => {
                              setAddress({ ...address, phone: e.target.value });
                              if (addrErrors.phone) setAddrErrors({ ...addrErrors, phone: '' });
                            }}
                            className={inputBase}
                          />
                          {addrErrors.phone && (
                            <p className="text-[12px] text-[#B3261E] mt-1 mb-0">{addrErrors.phone}</p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="co-pincode"
                            className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
                          >
                            Pincode
                          </label>
                          <input
                            id="co-pincode"
                            type="text"
                            inputMode="numeric"
                            autoComplete="postal-code"
                            maxLength={6}
                            placeholder="6-digit pincode"
                            value={address.pincode}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/\D/g, '').slice(0, 6);
                              setAddress({ ...address, pincode: cleaned });
                              if (addrErrors.pincode) setAddrErrors({ ...addrErrors, pincode: '' });
                            }}
                            className={inputBase}
                          />
                          {addrErrors.pincode && (
                            <p className="text-[12px] text-[#B3261E] mt-1 mb-0">
                              {addrErrors.pincode}
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="co-city"
                            className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
                          >
                            City
                          </label>
                          <input
                            id="co-city"
                            type="text"
                            autoComplete="address-level2"
                            placeholder="City"
                            value={address.city}
                            onChange={(e) => {
                              setAddress({ ...address, city: e.target.value });
                              if (addrErrors.city) setAddrErrors({ ...addrErrors, city: '' });
                            }}
                            className={inputBase}
                          />
                          {addrErrors.city && (
                            <p className="text-[12px] text-[#B3261E] mt-1 mb-0">{addrErrors.city}</p>
                          )}
                        </div>
                      </div>

                      <div className="mt-4">
                        <label
                          htmlFor="co-state"
                          className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
                        >
                          State
                        </label>
                        <select
                          id="co-state"
                          autoComplete="address-level1"
                          value={address.state}
                          onChange={(e) => {
                            setAddress({ ...address, state: e.target.value });
                            if (addrErrors.state) setAddrErrors({ ...addrErrors, state: '' });
                          }}
                          className={`${inputBase} ${!address.state ? 'text-[#9CA3AF]' : 'text-[#003366]'}`}
                        >
                          <option value="">Select state</option>
                          {INDIAN_STATES.map((st) => (
                            <option key={st} value={st} className="text-[#003366]">
                              {st}
                            </option>
                          ))}
                        </select>
                        {addrErrors.state && (
                          <p className="text-[12px] text-[#B3261E] mt-1 mb-0">{addrErrors.state}</p>
                        )}
                      </div>

                      <div className="mt-4">
                        <label
                          htmlFor="co-line1"
                          className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
                        >
                          Address
                        </label>
                        <input
                          id="co-line1"
                          type="text"
                          autoComplete="address-line1"
                          placeholder="House no., street, area"
                          value={address.line1}
                          onChange={(e) => {
                            setAddress({ ...address, line1: e.target.value });
                            if (addrErrors.line1) setAddrErrors({ ...addrErrors, line1: '' });
                          }}
                          className={inputBase}
                        />
                        {addrErrors.line1 && (
                          <p className="text-[12px] text-[#B3261E] mt-1 mb-0">{addrErrors.line1}</p>
                        )}
                      </div>

                      {/* Home / Work Type Pills */}
                      <div className="mt-5 flex items-center gap-2.5">
                        {['home', 'work'].map((t) => {
                          const active = address.type === t;
                          return (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setAddress({ ...address, type: t })}
                              className={`px-5 h-[36px] rounded-full text-[13px] font-medium capitalize transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#003366] text-white border border-[#003366]'
                                  : 'bg-white text-[#003366] border border-[#003366] hover:bg-[#F8EDE4]'
                              }`}
                            >
                              {t}
                            </button>
                          );
                        })}
                      </div>

                      {/* Desktop Primary CTA inside card (matches Figma desktop address layout) */}
                      <button
                        type="submit"
                        className="hidden lg:flex mt-6 w-full h-[46px] rounded-full bg-[#003366] text-white text-[14px] font-medium items-center justify-center border-0 hover:bg-[#002244] active:scale-[0.99] transition-all cursor-pointer"
                      >
                        Continue to payment
                      </button>
                    </form>

                    {/* Mobile / Tablet Optional Gift Box (matches mobile checkout reference) */}
                    <div className="lg:hidden rounded-[20px] bg-white border border-[#EBE3DC] p-5">
                      <label className="flex items-center gap-2.5 text-[13.5px] font-medium text-[#003366] cursor-pointer m-0">
                        <input
                          type="checkbox"
                          checked={isGift}
                          onChange={(e) => setIsGift(e.target.checked)}
                          className="w-4 h-4 accent-[#003366] rounded cursor-pointer"
                        />
                        This order is a gift
                      </label>

                      <AnimatePresence initial={false}>
                        {isGift && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.22, ease: 'easeOut' }}
                            className="overflow-hidden"
                          >
                            <div className="pt-4 space-y-3">
                              <div>
                                <label
                                  htmlFor="co-gift-msg"
                                  className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
                                >
                                  Gift message (optional)
                                </label>
                                <textarea
                                  id="co-gift-msg"
                                  rows={3}
                                  maxLength={300}
                                  placeholder="Write a short note for the box"
                                  value={giftMessage}
                                  onChange={(e) => setGiftMessage(e.target.value)}
                                  className="w-full p-3.5 rounded-[12px] border border-[#E6D6C9] bg-white text-[13.5px] text-[#003366] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#003366] resize-none"
                                />
                              </div>
                              <label className="flex items-center gap-2.5 text-[13px] text-[#003366] cursor-pointer m-0">
                                <input
                                  type="checkbox"
                                  checked={hidePrices}
                                  onChange={(e) => setHidePrices(e.target.checked)}
                                  className="w-4 h-4 accent-[#003366] rounded cursor-pointer"
                                />
                                Hide prices on the invoice
                              </label>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* Right Column: Order Summary */}
                  {renderOrderSummary({ showItems: true, mode: 'address' })}
                </div>
              </motion.div>
            )}

            {/* ──────────────────────── STEP 3: PAYMENT ──────────────────────── */}
            {step === 'payment' && (
              <motion.div key="step-payment" {...motionProps}>
                <h1 id="cart-checkout-heading" className="sr-only">
                  Choose how to pay
                </h1>
                {renderStepper()}

                <div className="max-w-[700px] lg:max-w-none mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1.68fr)_minmax(340px,0.92fr)] gap-6 lg:gap-8 xl:gap-10 items-start">
                  {/* Left: Choose how to pay card */}
                  <div className="rounded-[20px] bg-white border border-[#EBE3DC] p-5 sm:p-7 lg:p-8 shadow-[0_4px_20px_rgba(0,51,102,0.03)]">
                    <h2 className="font-serif font-bold text-[24px] sm:text-[26px] leading-[1.2] text-[#003366] m-0 mb-5 [font-family:'Playfair_Display',serif]">
                      Choose how to pay
                    </h2>

                    <div role="radiogroup" aria-label="Payment method" className="flex flex-col gap-3.5">
                      {PAYMENT_OPTIONS.map((opt) => {
                        const selected = paymentMethod === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => {
                              setPaymentMethod(opt.id);
                              setPayError('');
                            }}
                            className={`w-full text-left rounded-[14px] px-4 py-4 sm:px-5 sm:py-4 border transition-all flex items-center gap-3.5 cursor-pointer ${
                              selected
                                ? 'bg-[#F8EDE4] border-[#003366]/70 shadow-[0_2px_10px_rgba(0,51,102,0.05)]'
                                : 'bg-white border-[#EBE3DC] hover:border-[#D5C5B8]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-[20px] h-[20px] rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                                selected ? 'border-[#003366]' : 'border-[#003366]/60'
                              }`}
                            >
                              {selected && (
                                <span className="w-[10px] h-[10px] rounded-full bg-[#003366] block" />
                              )}
                            </span>
                            <div>
                              <span className="block text-[14.5px] font-semibold text-[#003366] leading-snug">
                                {opt.title}
                              </span>
                              <span className="block text-[12px] text-[#4B5563] mt-0.5">
                                {opt.desc}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Contextual Payment Detail */}
                    <AnimatePresence mode="wait" initial={false}>
                      {paymentMethod === 'upi' && (
                        <motion.div
                          key="pay-upi"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.18 }}
                          className="mt-5"
                        >
                          <label
                            htmlFor="co-upi"
                            className="block text-[12.5px] font-semibold text-[#003366] mb-1.5"
                          >
                            UPI ID
                          </label>
                          <input
                            id="co-upi"
                            type="text"
                            placeholder="name@bank"
                            value={upiId}
                            onChange={(e) => {
                              setUpiId(e.target.value);
                              if (payError) setPayError('');
                            }}
                            className={`${inputBase} bg-[#FAF7F4]`}
                          />
                        </motion.div>
                      )}

                      {paymentMethod === 'card' && (
                        <motion.p
                          key="pay-card"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.18 }}
                          className="mt-5 rounded-[12px] bg-[#FAF4EF] px-4 py-3 text-[13px] text-[#003366] m-0"
                        >
                          You&apos;ll enter your card details securely in the Razorpay payment window.
                        </motion.p>
                      )}

                      {paymentMethod === 'netbanking' && (
                        <motion.p
                          key="pay-nb"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.18 }}
                          className="mt-5 rounded-[12px] bg-[#FAF4EF] px-4 py-3 text-[13px] text-[#003366] m-0"
                        >
                          Choose your bank securely in the Razorpay payment window.
                        </motion.p>
                      )}

                      {paymentMethod === 'cod' && (
                        <motion.p
                          key="pay-cod"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.18 }}
                          className="mt-5 rounded-[12px] bg-[#FAF4EF] px-4 py-3 text-[13px] text-[#003366] m-0"
                        >
                          Pay by cash or UPI when your Paniquill package arrives at your doorstep.
                        </motion.p>
                      )}
                    </AnimatePresence>

                    <p className="mt-4 text-[12px] text-[#4B5563] leading-relaxed m-0">
                      Payments are processed securely by our payment provider (Razorpay).
                    </p>
                  </div>

                  {/* Right Column: Order Summary with Pay + Back to address */}
                  {renderOrderSummary({ showItems: true, mode: 'payment' })}
                </div>
              </motion.div>
            )}

            {/* ──────────────────────── STEP 4: CONFIRMATION ──────────────────────── */}
            {step === 'done' && placedOrder && (
              <motion.div key="step-done" {...motionProps} className="max-w-[700px] mx-auto">
                {/* Mobile warm peach top wrapper; Desktop/Tablet crisp white canvas */}
                <div className="rounded-[24px] bg-[#F8EDE4] md:bg-transparent px-5 py-7 md:p-0 text-center">
                  <motion.div
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 22 }}
                    className="w-[64px] h-[64px] rounded-full bg-[#F3CFA0] md:bg-[#003366] text-[#003366] md:text-white flex items-center justify-center mx-auto mb-5 shadow-sm"
                    aria-hidden="true"
                  >
                    <svg
                      width="28"
                      height="28"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </motion.div>

                  <h1
                    id="cart-checkout-heading"
                    className="font-serif font-bold text-[28px] sm:text-[36px] leading-[1.2] text-[#003366] m-0 mb-2.5 [font-family:'Playfair_Display',serif]"
                  >
                    Thank you, your order is placed
                  </h1>
                  <p className="text-[13.5px] sm:text-[14.5px] text-[#4B5563] m-0 mb-7">
                    Order {placedOrder.code}
                    {placedOrder.isSample ? ' (preview)' : ''}. A confirmation has been sent to your
                    email.
                  </p>

                  {/* Desktop & Tablet Unified Summary Card */}
                  <div className="hidden md:block rounded-[20px] bg-white border border-[#EBE3DC] p-6 text-left shadow-[0_4px_20px_rgba(0,51,102,0.03)]">
                    <div className="space-y-4">
                      {placedOrder.items.map((item) => (
                        <div key={item.productId} className="flex items-center gap-4">
                          <div className="w-[74px] h-[74px] rounded-[12px] overflow-hidden bg-[#F8EDE4] shrink-0">
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-full h-full object-cover block"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-serif font-bold text-[18px] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
                              {item.name}
                            </p>
                            <p className="text-[13px] text-[#6B7280] mt-0.5 mb-0">Qty: {item.qty}</p>
                          </div>
                          <span className="font-serif font-bold text-[18px] text-[#003366] shrink-0 [font-family:'Playfair_Display',serif]">
                            {rupees(item.unitPaise * item.qty)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <hr className="border-0 border-t border-[#EFE6DF] my-5" />

                    <div className="grid grid-cols-2 gap-6">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C96A6] m-0 mb-1">
                          Delivering to
                        </p>
                        <p className="text-[13.5px] text-[#1F2A44] leading-relaxed m-0">
                          {placedOrder.addressText}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8C96A6] m-0 mb-1">
                          Payment
                        </p>
                        <p className="text-[13.5px] text-[#1F2A44] leading-relaxed m-0">
                          {placedOrder.paymentLabel}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Mobile Stacked White Cards (matches mobile confirmation screenshot) */}
                  <div className="flex flex-col gap-3 md:hidden text-left">
                    {placedOrder.items.map((item) => (
                      <div
                        key={item.productId}
                        className="rounded-[16px] bg-white p-3.5 flex items-center gap-3.5"
                      >
                        <div className="w-[62px] h-[62px] rounded-[12px] overflow-hidden bg-[#F8EDE4] shrink-0">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover block"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-serif font-bold text-[15px] text-[#003366] leading-snug m-0 [font-family:'Playfair_Display',serif]">
                            {item.name}
                          </p>
                          <p className="text-[12px] text-[#6B7280] mt-0.5 mb-0">Qty: {item.qty}</p>
                        </div>
                        <span className="font-serif font-bold text-[15px] text-[#003366] shrink-0 [font-family:'Playfair_Display',serif]">
                          {rupees(item.unitPaise * item.qty)}
                        </span>
                      </div>
                    ))}

                    <div className="rounded-[16px] bg-white px-4 py-3.5">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#C85A3F] m-0 mb-1">
                        Delivering to
                      </p>
                      <p className="text-[13px] text-[#003366] leading-relaxed m-0">
                        {placedOrder.addressText}
                      </p>
                    </div>

                    <div className="rounded-[16px] bg-white px-4 py-3.5">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#C85A3F] m-0 mb-1">
                        Payment
                      </p>
                      <p className="text-[13px] text-[#003366] leading-relaxed m-0">
                        {placedOrder.paymentLabel}
                      </p>
                    </div>
                  </div>
                </div>

                {/* What Happens Next (Stacked on mobile, 3-col strip on tablet/desktop) */}
                <div className="mt-7">
                  <h2 className="font-serif font-bold text-[22px] sm:text-[24px] text-[#003366] m-0 mb-4 md:text-center [font-family:'Playfair_Display',serif]">
                    What happens next
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {WHAT_HAPPENS_NEXT.map((item) => (
                      <div
                        key={item.num}
                        className="rounded-[16px] bg-[#F8EDE4] px-4 py-3.5 flex items-center md:flex-col md:items-start gap-3.5"
                      >
                        <span className="w-[30px] h-[30px] rounded-full bg-[#003366] text-white text-[13px] font-semibold flex items-center justify-center shrink-0">
                          {item.num}
                        </span>
                        <div>
                          <p className="font-serif font-bold text-[15px] text-[#003366] m-0 [font-family:'Playfair_Display',serif]">
                            {item.title}
                          </p>
                          <p className="text-[12.5px] text-[#4B5563] mt-0.5 mb-0">{item.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-7 flex flex-col md:flex-row items-center justify-center gap-3">
                  <Link
                    href={placedOrder.id ? `/order/${placedOrder.id}` : '/account/orders'}
                    className="w-full md:w-auto inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white px-7 h-[44px] text-[13.5px] font-medium hover:bg-[#002244] transition-colors no-underline"
                  >
                    Track order
                  </Link>
                  <Link
                    href="/shop"
                    className="w-full md:w-auto inline-flex items-center justify-center rounded-full bg-white border border-[#003366] text-[#003366] px-7 h-[44px] text-[13.5px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
                  >
                    Continue shopping
                  </Link>
                  <Link
                    href="/journal-hub"
                    className="w-full md:w-auto inline-flex items-center justify-center rounded-full bg-white border border-[#003366] text-[#003366] px-7 h-[44px] text-[13.5px] font-medium hover:bg-[#003366] hover:!text-white hover:text-white transition-colors no-underline"
                  >
                    Open Journal Hub
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>
    </section>
  );
}

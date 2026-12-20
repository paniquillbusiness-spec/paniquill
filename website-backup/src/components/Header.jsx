'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { SITE } from '../lib/site';
import PaniquillLoader from './PaniquillLoader';

const MOBILE_LIST_VARIANTS = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      delayChildren: 0.04,
      staggerChildren: 0.038,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      staggerChildren: 0.02,
      staggerDirection: -1,
    },
  },
};

const MOBILE_ITEM_VARIANTS = {
  hidden: { opacity: 0, x: -34 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
  },
  exit: {
    opacity: 0,
    x: -18,
    transition: { duration: 0.14, ease: 'easeIn' },
  },
};

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loggedIn, isAdmin, isTherapist, logout } = useAuth();
  const { count } = useCart();

  const [open, setOpen] = useState(false);
  const [acctOpen, setAcctOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState([]);
  const [busy, setBusy] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const searchInputRef = useRef(null);
  const timerRef = useRef(null);
  const acctCloseTimerRef = useRef(null);

  const openAcctMenu = () => {
    clearTimeout(acctCloseTimerRef.current);
    setAcctOpen(true);
  };

  const scheduleCloseAcctMenu = () => {
    clearTimeout(acctCloseTimerRef.current);
    acctCloseTimerRef.current = setTimeout(() => setAcctOpen(false), 140);
  };

  const requestLogout = () => {
    setAcctOpen(false);
    setOpen(false);
    setConfirmLogout(true);
  };

  const handleConfirmLogout = () => {
    logout();
    setConfirmLogout(false);
    router.push('/');
  };

  const isHome = pathname === '/';

  useEffect(() => {
    setOpen(false);
    setAcctOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 15);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (searching) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [searching]);

  // Lock body scroll & close mobile drawer on Escape
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const firstName = user?.name ? user.name.split(' ')[0] : 'there';

  const searchAbortRef = useRef(null);

  const onQuery = (v) => {
    setQuery(v);
    clearTimeout(timerRef.current);
    if (searchAbortRef.current) searchAbortRef.current.abort();
    if (v.trim().length < 2) {
      setHits([]);
      setBusy(false);
      return;
    }
    timerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setBusy(true);
      try {
        const res = await fetch(`${SITE.apiBase}/search?q=${encodeURIComponent(v.trim())}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setHits(data);
        } else {
          setHits([]);
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
        setHits([]);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, 300);
  };

  const closeSearch = () => {
    setSearching(false);
    setQuery('');
    setHits([]);
  };

  const isBlogHero = pathname === '/blog' && !scrolled && !open;
  const isContactHero = pathname === '/contact' && !scrolled && !open;
  const isDarkHero = isBlogHero || isContactHero;

  // On homepage, shop, blog, and contact pages when at the top, header is 100% transparent floating directly on top of the hero
  const headerBg = (isHome || pathname === '/shop' || pathname === '/blog' || pathname === '/contact') && !scrolled && !open
    ? 'bg-transparent'
    : 'bg-white/95 backdrop-blur-md shadow-sm ';

  const navLinkColor = isDarkHero ? '!text-white text-white' : 'text-navy';
  const iconFilter = isDarkHero ? 'brightness-0 invert' : '';

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 ${headerBg}`}
      >
        <div className="flex items-center justify-between h-[68px] px-6 sm:px-10 md:px-14 lg:px-20 max-w-[1440px] mx-auto">
          {/* Logo (Far Left) */}
          <Link href="/" className="flex items-center min-w-[40px] min-h-[40px] no-underline shrink-0" aria-label="Paniquill home">
            <img src="/images/logo.webp" alt="Paniquill" width="40" height="40" className="w-[40px] h-[40px] object-contain" />
          </Link>

          {/* Right Group: Nav Links + Contact Us Pill + Action Icons (Desktop) */}
          <div className="hidden lg:flex items-center gap-6 xl:gap-16">
            {/* Nav Links */}
            <nav className="flex items-center gap-6 xl:gap-7" aria-label="Main">
              <Link
                href="/shop"
                className={`font-body text-[14px] xl:text-[14.5px] ${navLinkColor} hover:opacity-75 transition-opacity no-underline py-1 ${pathname === '/shop' ? 'font-semibold' : ''
                  }`}
              >
                Shop
              </Link>
              <Link
                href="/therapy"
                className={`font-body text-[14px] xl:text-[14.5px] ${navLinkColor} hover:opacity-75 transition-opacity no-underline py-1 ${pathname.startsWith('/therapy') ? 'font-semibold' : ''
                  }`}
              >
                Therapy
              </Link>
              <Link
                href={loggedIn ? '/hub' : '/journal-hub'}
                className={`font-body text-[14px] xl:text-[14.5px] ${navLinkColor} hover:opacity-75 transition-opacity no-underline py-1 ${pathname.startsWith('/hub') || pathname === '/journal-hub' ? 'font-semibold' : ''
                  }`}
              >
                Journal Hub
              </Link>
              <Link
                href="/about"
                className={`font-body text-[14px] xl:text-[14.5px] ${navLinkColor} hover:opacity-75 transition-opacity no-underline py-1 ${pathname === '/about' ? 'font-semibold' : ''
                  }`}
              >
                About
              </Link>
              <Link
                href="/blog"
                className={`font-body text-[14px] xl:text-[14.5px] ${navLinkColor} hover:opacity-75 transition-opacity no-underline py-1 ${pathname.startsWith('/blog') ? 'font-semibold' : ''
                  }`}
              >
                Blog
              </Link>
              <Link
                href="/contact"
                className={`inline-flex items-center justify-center h-[34px] px-5 rounded-full font-body font-medium text-[13.5px] shadow-sm transition-all no-underline shrink-0 ml-1 ${isBlogHero
                  ? 'bg-[#003366] !text-white text-white border border-transparent hover:bg-[#002244]'
                  : 'bg-white text-navy border border-navy/10 hover:bg-white/90 hover:shadow'
                  }`}
              >
                Contact Us
              </Link>
            </nav>

            {/* Icons: Search, Person, Cart */}
            <div className="flex items-center gap-2 xl:gap-2.5 ml-1">
              <button
                type="button"
                className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-black/5 cursor-pointer transition-colors border-0 bg-transparent p-1"
                aria-label="Search"
                onClick={() => setSearching(true)}
              >
                <img src="/icons/search.svg" alt="" width="19" height="19" className={`w-[19px] h-[19px] object-contain ${iconFilter}`} />
              </button>

              <div
                className="relative"
                onMouseEnter={openAcctMenu}
                onMouseLeave={scheduleCloseAcctMenu}
              >
                <Link
                  href={loggedIn ? '/account' : '/login'}
                  onClick={() => setAcctOpen(false)}
                  className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-black/5 cursor-pointer transition-colors no-underline p-1"
                  aria-label={loggedIn ? 'My account' : 'Log in or account menu'}
                  aria-expanded={acctOpen}
                  aria-haspopup="menu"
                >
                  <img src="/icons/person.svg" alt="" width="19" height="19" className={`w-[19px] h-[19px] object-contain ${iconFilter}`} />
                </Link>

                <AnimatePresence>
                  {acctOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      onMouseEnter={openAcctMenu}
                      onMouseLeave={scheduleCloseAcctMenu}
                      className="absolute right-0 top-[40px] bg-white border border-[#e9cfc4] rounded-2xl shadow-[0_18px_42px_rgba(0,51,102,0.14)] min-w-[220px] p-2 grid gap-0.5 z-50"
                      role="menu"
                    >
                      {loggedIn && (
                        <p className="m-0 px-3.5 py-2 font-semibold text-navy text-xs uppercase tracking-[0.06em] opacity-75">
                          Hi, {firstName}
                        </p>
                      )}
                      <Link className="px-3.5 py-2 rounded-xl text-[13.5px] font-medium text-navy hover:bg-[#f8ede4] no-underline transition-colors" role="menuitem" href="/account" onClick={() => setAcctOpen(false)}>Overview</Link>
                      <Link className="px-3.5 py-2 rounded-xl text-[13.5px] font-medium text-navy hover:bg-[#f8ede4] no-underline transition-colors" role="menuitem" href="/account/orders" onClick={() => setAcctOpen(false)}>My orders</Link>
                      <Link className="px-3.5 py-2 rounded-xl text-[13.5px] font-medium text-navy hover:bg-[#f8ede4] no-underline transition-colors" role="menuitem" href="/account/profile" onClick={() => setAcctOpen(false)}>Profile</Link>
                      {isAdmin && <a className="px-3.5 py-2 rounded-xl text-[13.5px] font-medium text-navy hover:bg-[#f8ede4] no-underline transition-colors" role="menuitem" href="http://localhost:3001">Admin panel</a>}
                      {isTherapist && <a className="px-3.5 py-2 rounded-xl text-[13.5px] font-medium text-navy hover:bg-[#f8ede4] no-underline transition-colors" role="menuitem" href="http://localhost:3002">Therapist portal</a>}
                      <hr className="my-1 border-0 border-t border-[#f0e3d9]" />
                      {loggedIn ? (
                        <button
                          className="text-left px-3.5 py-2 rounded-xl text-[13.5px] font-medium text-[#C85A3F] hover:bg-[#fdf1ed] transition-colors cursor-pointer border-0 bg-transparent font-body"
                          role="menuitem"
                          type="button"
                          onClick={requestLogout}
                        >
                          Log out
                        </button>
                      ) : (
                        <Link
                          className="px-3.5 py-2 rounded-xl text-[13.5px] font-semibold text-navy hover:bg-[#f8ede4] no-underline transition-colors"
                          role="menuitem"
                          href="/login"
                          onClick={() => setAcctOpen(false)}
                        >
                          Log in / Sign up
                        </Link>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link href="/cart" className="relative flex items-center justify-center w-8 h-8 rounded-full hover:bg-black/5 no-underline transition-colors p-1" aria-label={`Bag, ${count} items`}>
                <img src="/icons/bag.svg" alt="" width="18" height="18" className={`w-[18px] h-[18px] object-contain ${iconFilter}`} />
                {count > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 bg-navy text-white text-[9px] leading-[15px] rounded-full text-center font-bold">
                    {count}
                  </span>
                )}
              </Link>
            </div>
          </div>

          {/* Mobile Right Action Group (< lg) */}
          <div className="flex lg:hidden items-center gap-2">
            <Link href="/cart" className="relative flex items-center justify-center w-9 h-9 rounded-full hover:bg-black/5 no-underline transition-colors" aria-label={`Bag, ${count} items`}>
              <img src="/icons/bag.svg" alt="" width="19" height="19" className={`w-[19px] h-[19px] object-contain ${iconFilter}`} />
              {count > 0 && (
                <span className="absolute top-0.5 right-0 min-w-[16px] h-4 px-1 bg-navy text-white text-[9px] leading-4 rounded-full text-center font-bold">
                  {count}
                </span>
              )}
            </Link>

            {/* Mobile hamburger with smooth Framer Motion morph */}
            <button
              type="button"
              className="relative flex flex-col justify-center items-center w-10 h-10 rounded-full hover:bg-black/5 cursor-pointer border-0 bg-transparent p-0"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen(!open)}
            >
              <motion.span
                animate={open ? { rotate: 45, y: 6 } : { rotate: 0, y: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className={`block w-5 h-[2px] rounded-full ${isDarkHero ? 'bg-white' : 'bg-navy'}`}
              />
              <motion.span
                animate={open ? { opacity: 0, x: -8 } : { opacity: 1, x: 0 }}
                transition={{ duration: 0.16 }}
                className={`block w-5 h-[2px] rounded-full my-[4px] ${isDarkHero ? 'bg-white' : 'bg-navy'}`}
              />
              <motion.span
                animate={open ? { rotate: -45, y: -6 } : { rotate: 0, y: 0 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className={`block w-5 h-[2px] rounded-full ${isDarkHero ? 'bg-white' : 'bg-navy'}`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Animated Full-Screen Blur Backdrop & Staggered Left-to-Right Mobile Drawer */}
      <AnimatePresence>
        {open && (
          <>
            {/* Animated Blur Backdrop */}
            <motion.div
              key="mobile-backdrop"
              initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
              animate={{ opacity: 1, backdropFilter: 'blur(14px)' }}
              exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={() => setOpen(false)}
              className="lg:hidden fixed inset-0 top-[68px] z-40 bg-[#002244]/35"
              style={{ WebkitBackdropFilter: 'blur(14px)' }}
              aria-hidden="true"
            />

            {/* Slide-Down Frosted Menu Sheet */}
            <motion.nav
              key="mobile-drawer"
              id="mobile-menu"
              aria-label="Mobile"
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="lg:hidden fixed left-0 right-0 top-[68px] z-50 bg-white/[0.97]    rounded-b-[28px] shadow-[0_24px_60px_rgba(0,51,102,0.18)] max-h-[calc(100dvh-68px)] overflow-y-auto px-5 pt-4 pb-6"
            >
              <motion.div
                variants={MOBILE_LIST_VARIANTS}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="flex flex-col gap-1"
              >
                {[
                  { label: 'Shop', href: '/shop', active: pathname === '/shop' || pathname.startsWith('/shop/') },
                  { label: 'Therapy', href: '/therapy', active: pathname.startsWith('/therapy') },
                  { label: 'Journal Hub', href: loggedIn ? '/hub' : '/journal-hub', active: pathname.startsWith('/hub') || pathname === '/journal-hub' },
                  { label: 'About', href: '/about', active: pathname === '/about' },
                  { label: 'Blog', href: '/blog', active: pathname.startsWith('/blog') },
                  { label: 'Contact Us', href: '/contact', active: pathname === '/contact' },
                ].map((item) => (
                  <motion.div key={item.href} variants={MOBILE_ITEM_VARIANTS} whileTap={{ scale: 0.985, x: 3 }}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`group flex items-center justify-between px-4 py-3 rounded-[14px] text-[17px] transition-colors no-underline ${item.active
                        ? 'bg-[#FAF1EA] text-[#003366] font-semibold'
                        : 'text-[#003366] font-medium hover:bg-[#FAF1EA]/70'
                        }`}
                    >
                      <span>{item.label}</span>

                    </Link>
                  </motion.div>
                ))}

                {/* Search Action */}
                <motion.div variants={MOBILE_ITEM_VARIANTS} whileTap={{ scale: 0.985, x: 3 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      setSearching(true);
                    }}
                    className="group w-full flex items-center justify-between px-4 py-3 rounded-[14px] text-[17px] font-medium text-[#003366] hover:bg-[#FAF1EA]/70 border-0 bg-transparent cursor-pointer transition-colors font-body"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <img src="/icons/search.svg" alt="" width="17" height="17" className="w-[17px] h-[17px] object-contain opacity-80" />
                      <span>Search</span>
                    </span>

                  </button>
                </motion.div>

                {/* Divider */}
                <motion.hr variants={MOBILE_ITEM_VARIANTS} className="my-2.5 border-0 border-t border-[#EFE1D6]" />

                {/* Account / Auth Footer */}
                {loggedIn ? (
                  <motion.div variants={MOBILE_ITEM_VARIANTS} className="rounded-[18px] bg-[#FAF1EA] p-4 space-y-2.5">
                    <p className="m-0 text-[13px] font-semibold text-[#003366]">Hi, {firstName}</p>
                    <div className="grid grid-cols-3 gap-2">
                      <Link href="/account" className="px-3 py-2 rounded-[10px] bg-white text-[13px] font-medium text-[#003366] no-underline text-center hover:bg-[#F3E5D8] transition-colors" onClick={() => setOpen(false)}>Overview</Link>
                      <Link href="/account/orders" className="px-3 py-2 rounded-[10px] bg-white text-[13px] font-medium text-[#003366] no-underline text-center hover:bg-[#F3E5D8] transition-colors" onClick={() => setOpen(false)}>My orders</Link>
                      <Link href="/account/profile" className="px-3 py-2 rounded-[10px] bg-white text-[13px] font-medium text-[#003366] no-underline text-center hover:bg-[#F3E5D8] transition-colors" onClick={() => setOpen(false)}>Profile</Link>
                      {isAdmin && <a href="http://localhost:3001" className="px-3 py-2 rounded-[10px] bg-white text-[13px] font-medium text-[#003366] no-underline text-center">Admin</a>}
                      {isTherapist && <a href="http://localhost:3002" className="px-3 py-2 rounded-[10px] bg-white text-[13px] font-medium text-[#003366] no-underline text-center">Therapist</a>}
                    </div>
                    <button
                      type="button"
                      onClick={requestLogout}
                      className="w-full mt-1 py-2 rounded-full border border-[#C85A3F]/50 bg-white text-[13px] font-medium text-[#C85A3F] hover:bg-[#C85A3F] hover:text-white transition-colors cursor-pointer"
                    >
                      Log out
                    </button>
                  </motion.div>
                ) : (
                  <motion.div variants={MOBILE_ITEM_VARIANTS} className="space-y-3 pt-1">
                    <div className="grid grid-cols-3 gap-2">
                      <Link href="/account" className="px-3 py-2 rounded-[10px] bg-[#FAF1EA] text-[13px] font-medium text-[#003366] no-underline text-center" onClick={() => setOpen(false)}>Overview</Link>
                      <Link href="/account/orders" className="px-3 py-2 rounded-[10px] bg-[#FAF1EA] text-[13px] font-medium text-[#003366] no-underline text-center" onClick={() => setOpen(false)}>My orders</Link>
                      <Link href="/account/profile" className="px-3 py-2 rounded-[10px] bg-[#FAF1EA] text-[13px] font-medium text-[#003366] no-underline text-center" onClick={() => setOpen(false)}>Profile</Link>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Link
                        href="/login"
                        onClick={() => setOpen(false)}
                        className="w-full inline-flex items-center justify-center h-[46px] rounded-full bg-[#003366] !text-white text-white text-[14.5px] font-medium hover:bg-[#002244] transition-colors no-underline"
                      >
                        Log in
                      </Link>
                      <Link
                        href="/signup"
                        onClick={() => setOpen(false)}
                        className="w-full inline-flex items-center justify-center h-[46px] rounded-full border border-[#003366] bg-white text-[#003366] text-[14.5px] font-medium hover:bg-[#FAF1EA] transition-colors no-underline"
                      >
                        Create a free account
                      </Link>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>

      {/* Logout Confirmation Modal */}
      <AnimatePresence>
        {confirmLogout && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setConfirmLogout(false)}
            className="fixed inset-0 z-[95] bg-[#002244]/45 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[400px] rounded-[24px] bg-white p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,51,102,0.22)] text-center"
            >
              <h2
                id="logout-confirm-title"
                className="font-serif font-bold text-[24px] text-[#003366] m-0 mb-2 [font-family:'Playfair_Display',serif]"
              >
                Log out of Paniquill?
              </h2>
              <p className="text-[13.5px] text-[#4B5563] leading-relaxed m-0 mb-6">
                You can sign back in anytime to access your journal, plan, and orders.
              </p>
              <div className="flex flex-col-reverse sm:flex-row items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmLogout(false)}
                  className="w-full sm:w-auto px-7 h-[42px] rounded-full bg-white border border-[#003366] text-[#003366] text-[13.5px] font-medium hover:bg-[#FAF1EA] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmLogout}
                  className="w-full sm:w-auto px-7 h-[42px] rounded-full bg-[#003366] text-white text-[13.5px] font-medium border-0 hover:bg-[#002244] transition-colors cursor-pointer"
                >
                  Yes, log out
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search overlay modal */}
      {searching && (
        <div className="fixed inset-0 bg-[#003366]/50 z-50 flex justify-center items-start pt-[12vh] px-4" role="dialog" aria-modal="true" aria-label="Search the site" onClick={closeSearch}>
          <div className="bg-white rounded-3xl w-full max-w-[640px] p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex gap-3">
              <input
                ref={searchInputRef}
                type="search"
                name="q"
                autoComplete="off"
                placeholder="Search products, blog posts, therapists"
                value={query}
                onChange={(e) => onQuery(e.target.value)}
                aria-label="Search"
                className="w-full px-4 py-2.5 border border-[#e9cfc4] rounded-xl text-base text-navy outline-none focus:border-navy"
              />
              <button type="button" className="px-5 rounded-full border border-navy text-navy font-medium text-sm hover:bg-[#f8ede4] cursor-pointer" onClick={closeSearch}>Close</button>
            </div>
            <ul className="list-none m-0 mt-4 p-0 flex flex-col gap-1 max-h-[50vh] overflow-y-auto" aria-live="polite">
              {busy && (
                <li className="py-6 flex items-center justify-center">
                  <PaniquillLoader variant="inline" showBrand={false} label="" size={52} />
                </li>
              )}
              {!busy && hits.map((h, i) => (
                <li key={i}>
                  <Link href={h.url} className="block p-3 rounded-xl hover:bg-[#f8ede4] no-underline text-navy" onClick={closeSearch}>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-navy/10 mr-2">{h.type}</span>
                    <strong>{h.title}</strong>
                    {h.subtitle && <span className="text-muted text-sm"> {h.subtitle}</span>}
                  </Link>
                </li>
              ))}
              {query.length > 1 && !hits.length && !busy && (
                <li className="text-muted text-sm py-4">
                  Nothing found for &quot;{query}&quot;. Try the <Link href="/shop" className="underline text-navy" onClick={closeSearch}>shop</Link> or{' '}
                  <Link href="/contact" className="underline text-navy" onClick={closeSearch}>contact us</Link>.
                </li>
              )}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

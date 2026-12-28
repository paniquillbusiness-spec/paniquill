'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Icon from '@/components/shared/Icon';
import { useAuth, useCart } from '@/components/shared/Providers';
import SearchModal from './SearchModal';
import s from './Header.module.css';

const NAV = [['Shop', '/shop'], ['Therapy', '/therapy'], ['Journal Hub', '/journal-hub'], ['About', '/about'], ['Blog', '/blog'], ['Contact', '/contact']];
const STAFF = ['owner', 'admin', 'therapist', 'writer'];

export default function Header() {
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [heroTheme, setHeroTheme] = useState('dark');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutModal, setLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef(null);
  const path = usePathname();
  const router = useRouter();
  const { user, setUser } = useAuth();
  const { count } = useCart();

  useEffect(() => { setOpen(false); setMenuOpen(false); }, [path]);
  useEffect(() => { setAvatarFailed(false); }, [user?.avatarUrl]);
  useEffect(() => {
    const onTheme = (e) => setHeroTheme(e.detail || 'dark');
    if (path !== '/') setHeroTheme('light');
    else setHeroTheme(document.documentElement.dataset.heroTheme || 'dark');
    window.addEventListener('pq-hero-theme', onTheme);
    return () => window.removeEventListener('pq-hero-theme', onTheme);
  }, [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => { document.body.style.overflow = open || logoutModal ? 'hidden' : ''; }, [open, logoutModal]);
  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { setMenuOpen(false); setLogoutModal(false); }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const isStaff = Boolean(user && STAFF.includes(String(user.role || '').toLowerCase()));
  const portalUrl = String(user?.role || '').toLowerCase() === 'therapist'
    ? (process.env.NEXT_PUBLIC_THERAPIST_URL || 'https://therapist.paniquill.com')
    : (process.env.NEXT_PUBLIC_ADMIN_URL || 'https://admin.paniquill.com');
  const displayName = user ? (user.name || user.email || 'Account').trim() : '';
  const firstName = displayName ? displayName.split(/\s+/)[0] : '';
  const initial = displayName ? displayName.charAt(0).toUpperCase() : 'U';
  const showAvatarImg = Boolean(user?.avatarUrl && !avatarFailed);
  const missingFields = Array.isArray(user?.missingFields) ? user.missingFields : [];
  const needsProfile = Boolean(user && !isStaff && (user.profileComplete === false || missingFields.length > 0));

  const renderAvatar = (size = 34) => showAvatarImg ? (
    <img
      src={user.avatarUrl}
      alt={displayName}
      width={size}
      height={size}
      onError={() => setAvatarFailed(true)}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0, display: 'block' }}
      referrerPolicy="no-referrer"
    />
  ) : (
    <span
      aria-hidden="true"
      style={{
        width: size, height: size, borderRadius: '50%', flexShrink: 0,
        background: 'var(--plum, #24172b)', color: 'var(--apricot, #f2ce9e)',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        fontSize: Math.round(size * 0.46), fontWeight: 700, lineHeight: 1,
      }}
    >
      {initial}
    </span>
  );

  const confirmLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch { /* ignore */ }
    setUser(null);
    setLoggingOut(false);
    setLogoutModal(false);
    setMenuOpen(false);
    setOpen(false);
    router.push('/');
    router.refresh();
  };

  return (
    <>
      <header className={`${s.header} ${scrolled ? s.scrolled : ''} ${path === '/' ? s.overHero : ''} ${path === '/' && !scrolled && heroTheme === 'dark' ? s.dark : ''}`}>
        <a href="#main" className="skip">Skip to content</a>
        <div className={s.bar}>
          <Link href="/" className={s.brand} aria-label="Paniquill home">
            <Image src="/img/logo.png" alt="" width={40} height={40} priority />
            <span>PANIQUILL</span>
          </Link>
          <nav className={s.nav} aria-label="Main">
            {NAV.map(([l, h]) => <Link key={h} href={h} className={path.startsWith(h) ? s.active : ''}>{l}</Link>)}
          </nav>
          <div className={s.tools}>
            <button type="button" className={`${s.iconBtn} ${s.searchBtn}`} onClick={() => setSearchOpen(true)} aria-label="Search Paniquill"><Icon name="search" /></button>
            <Link href="/cart" className={s.iconBtn} aria-label={`Bag, ${count} items`}>
              <Icon name="bag" />{count > 0 && <span className={s.count}>{count}</span>}
            </Link>

            {user ? (
              <div
                ref={menuRef}
                className={s.profileWrap}
                onMouseEnter={() => { if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) setMenuOpen(true); }}
                onMouseLeave={() => { if (typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches) setMenuOpen(false); }}
              >
                <button
                  type="button"
                  className={s.avatarBtn}
                  aria-label={needsProfile ? `${displayName} — complete your profile` : `${displayName} account menu`}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                >
                  {renderAvatar(34)}
                  {needsProfile && <span className={s.alertBadge} title="Complete your profile">!</span>}
                </button>

                {menuOpen && (
                  <div className={s.dropdown} role="menu" aria-label="Account menu">
                    <div className={s.dropHead}>
                      {renderAvatar(38)}
                      <div className={s.dropMeta}>
                        <b>{displayName}</b>
                        <small>{user.email}</small>
                      </div>
                    </div>

                    {needsProfile && (
                      <Link href="/account/profile" className={s.dropAlert} role="menuitem" onClick={() => setMenuOpen(false)}>
                        <span className={s.dropAlertDot} aria-hidden="true">!</span>
                        <span className={s.dropAlertText}>
                          <b>Complete your profile</b>
                          <span>Required: {missingFields.join(', ') || 'Profile details'} →</span>
                        </span>
                      </Link>
                    )}

                    <div className={s.dropList}>
                      <Link href="/account" className={s.dropItem} role="menuitem" onClick={() => setMenuOpen(false)}>
                        <span>Overview</span>
                      </Link>
                      <Link href="/hub" className={s.dropItem} role="menuitem" onClick={() => setMenuOpen(false)}>
                        <span>Journal Hub</span>
                      </Link>
                      <Link href="/account/profile" className={s.dropItem} role="menuitem" onClick={() => setMenuOpen(false)}>
                        <span>Account &amp; Profile</span>
                        {needsProfile && <span className={s.dropPill}>Action needed</span>}
                      </Link>
                      <Link href="/account/orders" className={s.dropItem} role="menuitem" onClick={() => setMenuOpen(false)}>
                        <span>Orders &amp; Sessions</span>
                      </Link>
                      <Link href="/account/plan" className={s.dropItem} role="menuitem" onClick={() => setMenuOpen(false)}>
                        <span>My Plan</span>
                      </Link>
                      <Link href="/account/data" className={s.dropItem} role="menuitem" onClick={() => setMenuOpen(false)}>
                        <span>Data &amp; Privacy</span>
                      </Link>
                      {isStaff && (
                        <a href={portalUrl} className={s.dropItem} role="menuitem" onClick={() => setMenuOpen(false)}>
                          <span>{String(user.role || '').toLowerCase() === 'therapist' ? 'Therapist Portal ↗' : 'Admin Portal ↗'}</span>
                        </a>
                      )}
                    </div>

                    <div className={s.dropSep} />
                    <button
                      type="button"
                      className={`${s.dropItem} ${s.dropLogout}`}
                      role="menuitem"
                      onClick={() => { setMenuOpen(false); setLogoutModal(true); }}
                    >
                      <span>Log out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link href="/login" className={`${s.iconBtn} ${s.loginIcon}`} aria-label="Log in"><Icon name="user" /></Link>
                <Link href="/login" className={`btn btn-primary ${s.login}`}>Log in</Link>
              </>
            )}

            <button className={s.menuBtn} onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open}><Icon name="menu" size={22} /></button>
          </div>
        </div>
      </header>

      <div className={`${s.drawer} ${open ? s.open : ''}`} role="dialog" aria-modal="true" aria-label="Menu" aria-hidden={!open} inert={!open ? true : undefined}>
        <div className={s.drawerTop}>
          <span className={s.brandLight}>PANIQUILL</span>
          <button className={s.close} onClick={() => setOpen(false)} aria-label="Close menu"><Icon name="close" size={20} /></button>
        </div>
        <nav className={s.drawerNav}>
          {NAV.map(([l, h], i) => <Link key={h} href={h} style={{ transitionDelay: `${60 + i * 40}ms` }}>{l}<Icon name="arrow" /></Link>)}
        </nav>
        <div className={s.drawerFoot}>
          <button type="button" className="btn btn-secondary btn-block" style={{ color: 'var(--ivory)', borderColor: 'var(--plum-line)' }} onClick={() => { setOpen(false); setSearchOpen(true); }}><Icon name="search" size={18} /> Search Paniquill</button>
          {user ? (
            <div className={s.drawerUserCard}>
              <div className={s.drawerUserRow}>
                {renderAvatar(36)}
                <div>
                  <b>{displayName}</b>
                  <small>{user.email}</small>
                </div>
              </div>
              {needsProfile && (
                <Link href="/account/profile" className={s.dropAlert} style={{ margin: 0 }} onClick={() => setOpen(false)}>
                  <span className={s.dropAlertDot} aria-hidden="true">!</span>
                  <span className={s.dropAlertText}>
                    <b>Complete your profile</b>
                    <span>Required: {missingFields.join(', ') || 'Profile details'} →</span>
                  </span>
                </Link>
              )}
              <div className={s.drawerLinks}>
                <Link href="/account" className={s.drawerChip} onClick={() => setOpen(false)}>Overview</Link>
                <Link href="/hub" className={s.drawerChip} onClick={() => setOpen(false)}>Journal Hub</Link>
                <Link href="/account/profile" className={`${s.drawerChip} ${needsProfile ? s.drawerChipAlert : ''}`} onClick={() => setOpen(false)}>
                  Profile{needsProfile ? ' !' : ''}
                </Link>
                <Link href="/account/orders" className={s.drawerChip} onClick={() => setOpen(false)}>Orders</Link>
              </div>
              <button type="button" className={s.drawerLogoutBtn} onClick={() => { setOpen(false); setLogoutModal(true); }}>
                Log out
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn btn-dark btn-block" onClick={() => setOpen(false)}>Log in</Link>
          )}
          <p className="small">If you are in crisis, please contact someone you trust or a helpline right away. Tele-MANAS: 14416 / 1800-891-4416 (24×7 India)</p>
        </div>
      </div>

      {logoutModal && (
        <div className={s.modalBackdrop} role="dialog" aria-modal="true" aria-labelledby="logout-modal-title" onClick={(e) => { if (e.target === e.currentTarget && !loggingOut) setLogoutModal(false); }}>
          <div className={s.modalCard}>
            <h3 id="logout-modal-title">Log out of Paniquill?</h3>
            <p>You can sign back in anytime with your email or Google account. Your private journal and bookings stay safely saved.</p>
            <div className={s.modalActions}>
              <button type="button" className={s.modalCancel} disabled={loggingOut} onClick={() => setLogoutModal(false)}>Cancel</button>
              <button type="button" className={s.modalConfirm} disabled={loggingOut} onClick={confirmLogout}>
                {loggingOut ? 'Logging out…' : 'Yes, log out'}
              </button>
            </div>
          </div>
        </div>
      )}

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}

'use client';
import { useState, useEffect, useRef, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAdminAuth } from '../lib/auth';
import NoPermission from './NoPermission';
import UnsavedChangesGuard from './UnsavedChangesGuard';

// Single source of truth for Sidebar navigation, Mobile More sheet, and RBAC Route Guards
const NAV_SECTIONS = [
  {
    title: 'Overview',
    items: [
      { href: '/', label: 'Dashboard', icon: 'home', perms: [] },
    ],
  },
  {
    title: 'Commerce',
    items: [
      { href: '/orders', label: 'Orders', icon: 'bag', perms: ['orders:read'] },
      { href: '/returns', label: 'Returns & RMAs', icon: 'rotate', perms: ['returns:read'] },
      { href: '/products', label: 'Products', icon: 'box', perms: ['products:read'] },
      { href: '/coupons', label: 'Coupons', icon: 'tag', perms: ['coupons:read'] },
      { href: '/customers', label: 'Users & CRM', icon: 'users', perms: ['crm:read'] },
      { href: '/plans', label: 'Membership plans', icon: 'star', perms: ['admin:only'] },
    ],
  },
  {
    title: 'Care & Content',
    items: [
      { href: '/therapists', label: 'Therapists', icon: 'heart', perms: ['admin:only'] },
      { href: '/bookings', label: 'Bookings', icon: 'calendar', perms: ['bookings:read'] },
      { href: '/payouts', label: 'Payouts', icon: 'wallet', perms: ['payouts:read'] },
      { href: '/blog', label: 'Blog posts', icon: 'file', perms: ['blog:read'] },
      { href: '/hub-prompts', label: 'Hub prompts', icon: 'feather', perms: ['prompts:write'] },
      { href: '/reviews', label: 'Reviews', icon: 'sparkle', perms: ['reviews:moderate'] },
    ],
  },
  {
    title: 'Support & Growth',
    items: [
      { href: '/support', label: 'Support inbox', icon: 'inbox', perms: ['support:read'] },
      { href: '/inquiries', label: 'Messages', icon: 'mail', perms: ['support:read', 'crm:read'] },
      { href: '/collaborations', label: 'Collaborations', icon: 'link', perms: ['collaborations:read', 'crm:read'] },
      { href: '/careers', label: 'Careers', icon: 'briefcase', perms: ['careers:read'] },
      { href: '/marketing', label: 'Marketing & Newsletter', icon: 'trend', perms: ['marketing:read', 'newsletter:read'] },
    ],
  },
  {
    title: 'System',
    items: [
      { href: '/email-templates', label: 'Email templates', icon: 'mail', perms: ['admin:only'] },
      { href: '/staff', label: 'Staff & roles', icon: 'shield', perms: ['admin:only'] },
      { href: '/audit', label: 'Audit logs', icon: 'clock', perms: ['admin:only'] },
      { href: '/settings', label: 'Settings', icon: 'settings', perms: ['admin:only'] },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items.map((i) => ({ ...i, section: s.title })));

const MOBILE_TABS = [
  { href: '/', label: 'Home' },
  { href: '/orders', label: 'Orders' },
  { href: '/products', label: 'Products' },
  { href: '/support', label: 'Support' },
];

function NavIcon({ name }) {
  const props = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (name) {
    case 'home': return <svg {...props}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 10v10h14V10" /></svg>;
    case 'bag': return <svg {...props}><path d="M6 8h12l1 13H5L6 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>;
    case 'rotate': return <svg {...props}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>;
    case 'box': return <svg {...props}><path d="M21 8 12 3 3 8l9 5 9-5Z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /></svg>;
    case 'tag': return <svg {...props}><path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" /><circle cx="7" cy="7" r="1.2" /></svg>;
    case 'users': return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'star': return <svg {...props}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>;
    case 'heart': return <svg {...props}><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" /></svg>;
    case 'calendar': return <svg {...props}><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>;
    case 'wallet': return <svg {...props}><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>;
    case 'file': return <svg {...props}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="14" y2="17" /></svg>;
    case 'feather': return <svg {...props}><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z" /><line x1="16" y1="8" x2="2" y2="22" /></svg>;
    case 'sparkle': return <svg {...props}><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z" /></svg>;
    case 'inbox': return <svg {...props}><polyline points="22 12 16 12 14 15 10 15 8 12 2 12" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></svg>;
    case 'mail': return <svg {...props}><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></svg>;
    case 'link': return <svg {...props}><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>;
    case 'briefcase': return <svg {...props}><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" /></svg>;
    case 'trend': return <svg {...props}><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></svg>;
    case 'shield': return <svg {...props}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>;
    case 'clock': return <svg {...props}><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15 14" /></svg>;
    case 'settings': return <svg {...props}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>;
    default: return <svg {...props}><circle cx="12" cy="12" r="4" /></svg>;
  }
}

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, token, loggedIn, isOwner, hasPermission, loading, logout } = useAdminAuth();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // Ctrl+K / Cmd+K global search
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdResults, setCmdResults] = useState(null);
  const [cmdBusy, setCmdBusy] = useState(false);
  const cmdInputRef = useRef(null);

  const canAccess = (item) => {
    if (!item || !item.perms || item.perms.length === 0) return true;
    if (item.perms.includes('admin:only')) return isOwner;
    return hasPermission(item.perms);
  };

  const visibleSections = useMemo(
    () =>
      NAV_SECTIONS.map((s) => ({
        ...s,
        items: s.items.filter((item) => canAccess(item)),
      })).filter((s) => s.items.length > 0),
    [isOwner, user?.permissions, user?.staffRole]
  );

  const currentItem = ALL_NAV_ITEMS.find((i) => i.href === pathname);
  const routeAllowed = currentItem ? canAccess(currentItem) : true;
  const moreItems = useMemo(
    () => ALL_NAV_ITEMS.filter((i) => !MOBILE_TABS.some((m) => m.href === i.href) && canAccess(i)),
    [isOwner, user?.permissions, user?.staffRole]
  );

  useEffect(() => {
    setDrawerOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setDrawerOpen(false);
        setMoreOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (cmdOpen) setTimeout(() => cmdInputRef.current?.focus(), 30);
    else { setCmdQuery(''); setCmdResults(null); }
  }, [cmdOpen]);

  useEffect(() => {
    if (!cmdOpen || !token || cmdQuery.trim().length < 2) {
      setCmdResults(null);
      setCmdBusy(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setCmdBusy(true);
      try {
        const res = await fetch(`/api/admin/search?q=${encodeURIComponent(cmdQuery.trim())}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (res.ok) setCmdResults(await res.json());
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
      if (!controller.signal.aborted) setCmdBusy(false);
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [cmdQuery, cmdOpen, token]);

  const jumpTo = (href) => {
    setCmdOpen(false);
    setMoreOpen(false);
    setDrawerOpen(false);
    router.push(href);
  };

  if (pathname === '/login' || pathname === '/forgot' || pathname === '/reset-password') {
    return <main className="admin-login-wrap">{children}</main>;
  }

  if (loading) {
    return <div className="admin-loading"><p className="muted">Loading Paniquill Admin…</p></div>;
  }

  if (!loggedIn) {
    return (
      <div className="admin-auth-required">
        <div className="card card--white stack" style={{ maxWidth: 420, margin: '100px auto', padding: 36, textAlign: 'center', boxShadow: '0 20px 50px rgba(0,51,102,0.08)' }}>
          <h2 style={{ fontSize: '1.85rem', margin: 0 }}>Paniquill Admin</h2>
          <p className="muted">Sign in with your administrator credentials to manage Paniquill.</p>
          <Link href="/login" className="btn">Go to Login</Link>
        </div>
      </div>
    );
  }

  const initials = (user?.name || user?.email || 'A').slice(0, 2).toUpperCase();
  const roleChip = user?.staffRole ? `${user.role} · ${user.staffRole}` : (user?.role || 'ADMIN');
  const isMoreActive = moreOpen || moreItems.some((m) => m.href === pathname);

  return (
    <div className="admin-layout">
      {drawerOpen && <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} />}
      <aside className={`admin-sidebar ${drawerOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-row">
            <span className="brand-mark" aria-hidden="true">PQ</span>
            <div>
              <strong className="brand-wordmark">PANIQUILL</strong>
              <small className="brand-sub">PORTAL</small>
            </div>
          </div>
          <div className="role-card">
            <span className="role-eyebrow">SIGNED IN AS</span>
            <div className="role-card-row">
              <strong>{user?.role || 'Owner'}</strong>
              <span className="role-badge">{isOwner ? 'Full access' : (user?.staffRole || 'Staff')}</span>
            </div>
            <a href={(process.env.NEXT_PUBLIC_THERAPIST_URL || 'https://therapist.paniquill.com').replace(/\/$/, '')} target="_blank" rel="noopener noreferrer" className="role-therapist-link">
              View therapist portal ↗
            </a>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Admin navigation">
          {visibleSections.map((sec) => (
            <div key={sec.title} className="nav-section">
              <p className="nav-section-title">{sec.title}</p>
              {sec.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`nav-link ${active ? 'active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <NavIcon name={item.icon} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="side-user">
            <span className="side-avatar">{initials}</span>
            <div className="side-user-meta">
              <b>{user?.name || 'Admin'}</b>
              <small>{roleChip}</small>
            </div>
          </div>
          <div className="side-actions">
            <a href={(process.env.NEXT_PUBLIC_WEBSITE_URL || 'https://www.paniquill.com').replace(/\/$/, '')} target="_blank" rel="noopener noreferrer" className="foot-link">
              Public store ↗
            </a>
            <button type="button" onClick={logout} className="foot-btn">
              Log out
            </button>
          </div>
        </div>
      </aside>

      <div className="admin-main-wrap">
        <header className="mobile-topbar">
          <Link href="/" className="mobile-brand">
            PANIQUILL <span>Admin</span>
          </Link>
          <div className="mobile-top-actions">
            <button type="button" className="icon-btn" onClick={() => setCmdOpen(true)} aria-label="Search">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
              </svg>
            </button>
            <button type="button" className="icon-btn" onClick={() => setDrawerOpen((v) => !v)} aria-label="Menu">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          </div>
        </header>

        <header className="desktop-topbar">
          <div className="topbar-left">
            <div className="crumb">
              <span>{currentItem?.section || 'Admin'}</span>
              <span className="crumb-sep">/</span>
              <strong>{currentItem?.label || 'Workspace'}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <button type="button" className="cmd-trigger" onClick={() => setCmdOpen(true)}>
              <span>Search orders, products, therapists…</span>
              <kbd>Ctrl K</kbd>
            </button>
            <div className="topbar-user">
              <span className="role-pill">{isOwner ? 'Full access' : (user?.staffRole || 'STAFF')}</span>
              <span className="avatar-dot" aria-hidden="true">{initials}</span>
            </div>
          </div>
        </header>

        <main className="admin-content-body">
          {moreOpen ? (
            <div className="more-screen">
              <h1 className="more-title">More</h1>
              <div className="more-list">
                {moreItems.map((item) => (
                  <button key={item.href} type="button" className="more-card" onClick={() => jumpTo(item.href)}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                      <NavIcon name={item.icon} />
                      {item.label}
                    </span>
                    <span className="more-arrow">→</span>
                  </button>
                ))}
                <button type="button" className="more-card" onClick={logout}>
                  <span>Log out</span>
                  <span className="more-arrow">→</span>
                </button>
              </div>
            </div>
          ) : routeAllowed ? (
            children
          ) : (
            <NoPermission pageTitle={currentItem?.label} required={currentItem?.perms || []} user={user} />
          )}
        </main>
      </div>

      <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
        {MOBILE_TABS.map((tab) => {
          const active = !moreOpen && pathname === tab.href;
          return (
            <Link key={tab.href} href={tab.href} className={`tab-item ${active ? 'active' : ''}`}>
              <span className="tab-dot" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={`tab-item ${isMoreActive ? 'active' : ''}`}
          onClick={() => setMoreOpen((v) => !v)}
        >
          <span className="tab-dot" />
          <span>More</span>
        </button>
      </nav>

      <UnsavedChangesGuard containerSelector=".admin-content-body" />

      {cmdOpen && (
        <div className="cmd-overlay" onClick={() => setCmdOpen(false)}>
          <div className="cmd-modal" onClick={(e) => e.stopPropagation()}>
            <input
              ref={cmdInputRef}
              type="search"
              className="cmd-input"
              placeholder="Search orders, products, therapists, customers, or RMA #…"
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
            />
            <div className="cmd-body">
              {cmdBusy && <p className="muted" style={{ padding: 12 }}>Searching…</p>}
              {!cmdBusy && cmdResults && (
                <>
                  {cmdResults.orders?.length > 0 && (
                    <div className="cmd-group">
                      <small>ORDERS</small>
                      {cmdResults.orders.map((o) => (
                        <button key={o.id} type="button" onClick={() => jumpTo(`/orders?view=${o.id}`)}>
                          #{o.id.slice(0, 8).toUpperCase()} — {o.address?.name || 'Customer'} ({o.status})
                        </button>
                      ))}
                    </div>
                  )}
                  {cmdResults.returns?.length > 0 && (
                    <div className="cmd-group">
                      <small>RETURNS / RMAs</small>
                      {cmdResults.returns.map((r) => (
                        <button key={r.id} type="button" onClick={() => jumpTo('/returns')}>
                          {r.rmaNumber} — {r.status}
                        </button>
                      ))}
                    </div>
                  )}
                  {cmdResults.products?.length > 0 && (
                    <div className="cmd-group">
                      <small>PRODUCTS</small>
                      {cmdResults.products.map((p) => (
                        <button key={p.id} type="button" onClick={() => jumpTo('/products')}>
                          {p.name} (Stock: {p.stock})
                        </button>
                      ))}
                    </div>
                  )}
                  {cmdResults.therapists?.length > 0 && (
                    <div className="cmd-group">
                      <small>THERAPISTS</small>
                      {cmdResults.therapists.map((t) => (
                        <button key={t.id} type="button" onClick={() => jumpTo('/therapists')}>
                          {t.name} — {t.credentials}
                        </button>
                      ))}
                    </div>
                  )}
                  {cmdResults.users?.length > 0 && (
                    <div className="cmd-group">
                      <small>USERS</small>
                      {cmdResults.users.map((u) => (
                        <button key={u.id} type="button" onClick={() => jumpTo('/customers')}>
                          {u.name} ({u.email})
                        </button>
                      ))}
                    </div>
                  )}
                  {!cmdResults.orders?.length && !cmdResults.products?.length && !cmdResults.therapists?.length && !cmdResults.users?.length && !cmdResults.returns?.length && (
                    <p className="muted" style={{ padding: 12 }}>No matches for &ldquo;{cmdQuery}&rdquo;.</p>
                  )}
                </>
              )}
              {!cmdResults && !cmdBusy && (
                <p className="muted" style={{ padding: 12 }}>Type at least 2 characters to jump anywhere in Paniquill Admin.</p>
              )}
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .admin-layout { display: flex; min-height: 100vh; background: var(--canvas); font-family: var(--font-body); }
        .admin-sidebar {
          width: 268px; background: var(--plum); color: var(--plum-text);
          display: flex; flex-direction: column; flex-shrink: 0;
          position: sticky; top: 0; height: 100vh; z-index: 60;
          border-right: 1px solid var(--plum-line);
        }
        .sidebar-brand { padding: 22px 18px 14px; display: flex; flex-direction: column; gap: 14px; }
        .brand-row { display: flex; align-items: center; gap: 11px; }
        .brand-mark {
          width: 34px; height: 34px; border-radius: 10px;
          background: var(--apricot); color: var(--plum);
          display: inline-flex; align-items: center; justify-content: center;
          font-family: var(--font-head); font-weight: 700; font-size: 0.96rem; flex-shrink: 0;
        }
        .brand-wordmark { display: block; font-family: var(--font-head); font-size: 1.2rem; letter-spacing: 0.14em; color: var(--ivory); font-weight: 600; line-height: 1.1; }
        .brand-sub { display: inline-block; margin-top: 2px; color: var(--apricot); font-size: 0.65rem; font-weight: 600; letter-spacing: 0.16em; }
        .role-card {
          background: var(--plum-soft); border: 1px solid rgba(255,255,255,0.07);
          border-radius: 16px; padding: 13px 14px;
          display: flex; flex-direction: column; gap: 7px;
        }
        .role-eyebrow { font-size: 0.64rem; font-weight: 600; letter-spacing: 0.14em; color: rgba(233, 224, 236, 0.72); }
        .role-card-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .role-card-row strong { font-size: 0.92rem; color: var(--ivory); text-transform: capitalize; font-weight: 600; }
        .role-badge {
          font-size: 0.68rem; font-weight: 600; background: var(--apricot); color: var(--plum);
          padding: 3px 10px; border-radius: 999px; white-space: nowrap;
        }
        .role-therapist-link { font-size: 0.74rem; color: var(--apricot); opacity: 0.92; margin-top: 2px; text-decoration: none; }
        .role-therapist-link:hover { opacity: 1; text-decoration: underline !important; }
        .sidebar-nav { display: flex; flex-direction: column; gap: 16px; padding: 8px 14px 18px; flex: 1; overflow-y: auto; scrollbar-width: none; -ms-overflow-style: none; }
        .sidebar-nav::-webkit-scrollbar { display: none; }
        .nav-section { display: flex; flex-direction: column; gap: 3px; }
        .nav-section-title {
          font-size: 0.65rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.14em;
          color: rgba(233, 224, 236, 0.48); padding: 0 12px 5px; margin: 0;
        }
        .nav-section :global(.nav-link) {
          position: relative; display: flex; align-items: center; gap: 11px;
          padding: 9px 12px; border-radius: 12px;
          color: var(--plum-text); text-decoration: none !important;
          font-size: 0.88rem; font-weight: 500; line-height: 1.25;
          transition: background 0.15s ease, color 0.15s ease;
        }
        .nav-section :global(.nav-link svg) {
          width: 17px; height: 17px; flex-shrink: 0; opacity: 0.72;
          transition: opacity 0.15s ease, color 0.15s ease;
        }
        .nav-section :global(.nav-link:hover) {
          background: rgba(255, 255, 255, 0.08);
          color: var(--ivory);
        }
        .nav-section :global(.nav-link:hover svg) { opacity: 1; }
        .nav-section :global(.nav-link.active) {
          background: var(--plum-soft);
          color: var(--ivory);
          font-weight: 600;
          box-shadow: inset 0 0 0 1px rgba(242, 206, 158, 0.16);
        }
        .nav-section :global(.nav-link.active svg) {
          color: var(--apricot);
          opacity: 1;
        }
        .sidebar-footer { padding: 14px 16px 18px; border-top: 1px solid var(--plum-line); display: flex; flex-direction: column; gap: 10px; }
        .side-user { display: flex; align-items: center; gap: 10px; }
        .side-avatar {
          width: 36px; height: 36px; border-radius: 999px; background: var(--apricot); color: var(--plum);
          display: inline-flex; align-items: center; justify-content: center;
          font-family: var(--font-head); font-size: 0.95rem; font-weight: 700; flex-shrink: 0;
        }
        .side-user-meta { min-width: 0; display: flex; flex-direction: column; }
        .side-user-meta b { font-size: 0.86rem; color: var(--ivory); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .side-user-meta small { font-size: 0.68rem; color: var(--apricot); text-transform: uppercase; letter-spacing: 0.04em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .side-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .foot-link, .foot-btn { color: var(--plum-text); opacity: 0.8; font-size: 0.78rem; background: none; border: 0; padding: 3px 0; cursor: pointer; }
        .foot-link:hover, .foot-btn:hover { color: var(--apricot); opacity: 1; }

        .admin-main-wrap { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        .desktop-topbar {
          position: sticky; top: 0; z-index: 40;
          display: flex; align-items: center; justify-content: space-between;
          padding: 12px 32px; gap: 16px;
          background: rgba(250, 246, 240, 0.94); backdrop-filter: blur(10px);
          border-bottom: 1px solid var(--border);
        }
        .crumb { display: flex; align-items: center; gap: 8px; font-size: 0.84rem; color: var(--muted); }
        .crumb-sep { opacity: 0.5; }
        .crumb strong { color: var(--ink); font-weight: 600; }
        .topbar-right { display: flex; align-items: center; gap: 14px; }
        .cmd-trigger {
          display: flex; align-items: center; justify-content: space-between; gap: 14px;
          width: min(320px, 34vw); padding: 8px 14px; border: 1px solid var(--border);
          border-radius: 999px; background: var(--paper); color: var(--muted); font-size: 0.82rem; cursor: pointer;
          transition: border-color 0.14s;
        }
        .cmd-trigger span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
        .cmd-trigger:hover { border-color: var(--navy); color: var(--ink); }
        .cmd-trigger kbd { background: var(--sand); color: var(--ink); padding: 2px 7px; border-radius: 6px; font-size: 0.68rem; font-weight: 600; white-space: nowrap; flex-shrink: 0; }
        .topbar-user { display: flex; align-items: center; gap: 10px; }
        .role-pill { font-size: 0.7rem; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; background: var(--apricot); color: var(--plum); padding: 4px 11px; border-radius: 999px; }
        .avatar-dot { width: 34px; height: 34px; border-radius: 50%; background: var(--plum); color: var(--apricot); display: inline-flex; align-items: center; justify-content: center; font-family: var(--font-head); font-size: 0.86rem; font-weight: 700; }

        .admin-content-body { flex: 1; padding: 28px 36px 48px; width: 100%; max-width: none; min-width: 0; }
        .admin-loading, .admin-auth-required { min-height: 100vh; background: var(--canvas); display: grid; place-items: center; padding: 20px; }

        .mobile-topbar { display: none; }
        .mobile-bottom-nav { display: none; }
        .drawer-backdrop { display: none; }

        @media (max-width: 1023px) {
          .desktop-topbar { display: none; }
          .mobile-topbar {
            display: flex; align-items: center; justify-content: space-between;
            position: sticky; top: 0; z-index: 50; height: 58px;
            background: var(--plum); color: var(--ivory); padding: 0 18px;
          }
          .mobile-topbar :global(.mobile-brand) { font-family: var(--font-head); font-size: 1.2rem; font-weight: 700; color: #fff; letter-spacing: 0.02em; text-decoration: none; }
          .mobile-topbar :global(.mobile-brand span) { font-weight: 400; opacity: 0.85; }
          .mobile-top-actions { display: flex; align-items: center; gap: 8px; }
          .icon-btn { background: none; border: 0; color: #fff; padding: 6px; cursor: pointer; display: grid; place-items: center; }
          .drawer-backdrop { display: block; position: fixed; inset: 0; background: rgba(0,25,51,0.45); z-index: 70; }
          .admin-sidebar {
            position: fixed; left: 0; top: 0; bottom: 0; width: 268px; z-index: 80;
            transform: translateX(-100%); transition: transform 0.2s ease;
          }
          .admin-sidebar.open { transform: translateX(0); }
          .admin-content-body { padding: 20px 18px 36px; }
        }

        @media (max-width: 767px) {
          .admin-content-body { padding: 18px 16px 88px; }
          .mobile-bottom-nav {
            display: grid; grid-template-columns: repeat(5, 1fr);
            position: fixed; left: 0; right: 0; bottom: 0; z-index: 60;
            background: #fff; border-top: 1px solid var(--border);
            padding: 8px 4px calc(8px + env(safe-area-inset-bottom));
          }
          .mobile-bottom-nav :global(.tab-item) {
            display: flex; flex-direction: column; align-items: center; gap: 4px;
            background: none; border: 0; color: var(--muted); font-size: 0.72rem;
            font-weight: 500; cursor: pointer; text-decoration: none; padding: 2px 0;
          }
          .mobile-bottom-nav :global(.tab-dot) { width: 10px; height: 10px; border-radius: 50%; background: var(--rose); }
          .mobile-bottom-nav :global(.tab-item.active) { color: var(--plum); font-weight: 600; }
          .mobile-bottom-nav :global(.tab-item.active .tab-dot) { background: var(--plum); }
        }

        .more-screen { display: flex; flex-direction: column; gap: 16px; }
        .more-title { font-size: 1.9rem; margin: 0; color: #003366; }
        .more-list { display: flex; flex-direction: column; gap: 10px; }
        .more-card {
          display: flex; align-items: center; justify-content: space-between;
          width: 100%; padding: 16px 18px; border-radius: 14px;
          background: #fff; border: 1px solid var(--border);
          color: #003366; font-size: 0.94rem; font-weight: 500; cursor: pointer;
        }
        .more-arrow { color: var(--terracotta); font-size: 1.1rem; }

        .cmd-overlay { position: fixed; inset: 0; background: rgba(0, 25, 51, 0.45); z-index: 200; display: flex; align-items: flex-start; justify-content: center; padding-top: 10vh; }
        .cmd-modal { width: min(580px, 92vw); background: #fff; border-radius: 18px; border: 1px solid var(--border); box-shadow: 0 20px 50px rgba(0,0,0,0.2); overflow: hidden; }
        .cmd-input { width: 100%; border: none; border-bottom: 1px solid var(--border); padding: 16px 20px; font-size: 0.96rem; outline: none; background: #fff; }
        .cmd-body { max-height: 60vh; overflow-y: auto; padding: 8px 12px 16px; }
        .cmd-group { margin-top: 10px; display: flex; flex-direction: column; gap: 4px; }
        .cmd-group small { font-size: 0.7rem; font-weight: 700; color: var(--muted); padding: 4px 8px; letter-spacing: 0.05em; }
        .cmd-group button { text-align: left; padding: 9px 12px; border: none; background: transparent; border-radius: 10px; cursor: pointer; font-size: 0.88rem; color: #003366; }
        .cmd-group button:hover { background: var(--peach); }
      `}</style>
    </div>
  );
}

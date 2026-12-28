'use client';
import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useTherapistAuth } from '../lib/auth';
import UnsavedChangesGuard from './UnsavedChangesGuard';
import PasswordInput from './PasswordInput';

function NavIcon({ name }) {
  const props = { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (name) {
    case 'today':
      return <svg {...props}><rect x="3" y="4" width="18" height="18" rx="3" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>;
    case 'sessions':
      return <svg {...props}><path d="M15 10l4.553-2.276A1 1 0 0 1 21 8.618v6.764a1 1 0 0 1-1.447.894L15 14v-4z" /><rect x="3" y="6" width="12" height="12" rx="2" /></svg>;
    case 'clients':
      return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'availability':
      return <svg {...props}><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15 15" /></svg>;
    case 'daysoff':
      return <svg {...props}><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" /></svg>;
    case 'profile':
      return <svg {...props}><circle cx="12" cy="8" r="4" /><path d="M5 20a7 7 0 0 1 14 0" /></svg>;
    case 'payouts':
      return <svg {...props}><rect x="2" y="5" width="20" height="14" rx="2" /><line x1="2" y1="10" x2="22" y2="10" /></svg>;
    default:
      return null;
  }
}

const NAV_SECTIONS = [
  {
    title: 'Practice',
    items: [
      { href: '/', label: 'Today', icon: 'today' },
      { href: '/sessions', label: 'Sessions', icon: 'sessions' },
      { href: '/clients', label: 'Clients & notes', icon: 'clients' },
    ],
  },
  {
    title: 'Schedule',
    items: [
      { href: '/availability', label: 'Availability', icon: 'availability' },
      { href: '/days-off', label: 'Days off', icon: 'daysoff' },
    ],
  },
  {
    title: 'Account',
    items: [
      { href: '/profile', label: 'My profile', icon: 'profile' },
      { href: '/payouts', label: 'Payouts', icon: 'payouts' },
    ],
  },
];

const ALL_ITEMS = NAV_SECTIONS.flatMap((s) => s.items.map((i) => ({ ...i, section: s.title })));

const MOBILE_TABS = [
  { href: '/', label: 'Today' },
  { href: '/sessions', label: 'Sessions' },
  { href: '/clients', label: 'Clients' },
  { href: '/availability', label: 'Schedule' },
];

export default function TherapistShell({ children }) {
  const pathname = usePathname();
  const { user, therapist, loggedIn, loading, logout, changePassword } = useTherapistAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confPwd, setConfPwd] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdErr, setPwdErr] = useState('');

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  if (pathname === '/login') {
    return <main className="therapist-login-wrap">{children}</main>;
  }

  if (loading) {
    return <div className="therapist-loading"><p className="muted">Loading therapist workspace…</p></div>;
  }

  if (!loggedIn) {
    return (
      <div className="therapist-auth-required">
        <div className="card card--white stack" style={{ maxWidth: 420, margin: '100px auto', padding: 36, textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.9rem', margin: 0 }}>Paniquill Therapist Portal</h2>
          <p className="muted">Sign in to manage your sessions, availability, and payouts.</p>
          <Link href="/login" className="btn">Go to Login</Link>
        </div>
      </div>
    );
  }

  const displayName = therapist?.name || user?.name || user?.email || 'Therapist';
  const initials = displayName.replace(/^Dr\.\s*/i, '').slice(0, 2).toUpperCase();
  const currentItem = ALL_ITEMS.find((i) => i.href === pathname);
  const websiteUrl = (process.env.NEXT_PUBLIC_WEBSITE_URL || 'https://www.paniquill.com').replace(/\/$/, '');
  const publicProfileHref = therapist?.slug ? `${websiteUrl}/therapy/${therapist.slug}` : `${websiteUrl}/therapy`;

  // Force first-time password creation before allowing access to Therapist Portal pages
  if (user?.mustChangePassword) {
    const handleFirstReset = async (e) => {
      e.preventDefault();
      setPwdErr('');
      if (newPwd !== confPwd) {
        setPwdErr('New passwords do not match.');
        return;
      }
      setPwdBusy(true);
      try {
        await changePassword(curPwd, newPwd);
        setCurPwd(''); setNewPwd(''); setConfPwd('');
      } catch (err) {
        setPwdErr(err.message);
      } finally {
        setPwdBusy(false);
      }
    };

    return (
      <div className="pwd-gate">
        <div className="pwd-card">
          <div className="pwd-head">
            <img src="/images/logo.webp" alt="Paniquill" width="48" height="48" className="pwd-logo" />
            <span className="pwd-eyebrow">FIRST-TIME SECURITY SETUP</span>
            <h2 className="pwd-title">Welcome, {displayName}</h2>
            <p className="pwd-sub">
              For your security, please replace your temporary password with a permanent password before accessing your sessions and payouts.
            </p>
          </div>

          {pwdErr && <div className="pwd-err" role="alert">{pwdErr}</div>}

          <form onSubmit={handleFirstReset} className="pwd-form">
            <label className="pwd-field">
              <span className="pwd-label">Temporary Password</span>
              <span className="pwd-hint">From your Paniquill welcome email</span>
              <PasswordInput required autoComplete="current-password" placeholder="Enter temporary password" value={curPwd} onChange={(e) => setCurPwd(e.target.value)} />
            </label>

            <label className="pwd-field">
              <span className="pwd-label">New Permanent Password</span>
              <span className="pwd-hint">At least 8 characters with uppercase, lowercase, number &amp; symbol</span>
              <PasswordInput required minLength={8} maxLength={72} autoComplete="new-password" placeholder="Create a strong password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} />
            </label>

            <label className="pwd-field">
              <span className="pwd-label">Confirm New Password</span>
              <PasswordInput required minLength={8} maxLength={72} autoComplete="new-password" placeholder="Re-enter your new password" value={confPwd} onChange={(e) => setConfPwd(e.target.value)} />
            </label>

            <div className="pwd-actions">
              <button type="submit" className="pwd-btn-primary" disabled={pwdBusy}>
                {pwdBusy ? 'Saving Password…' : 'Set Permanent Password & Enter Portal'}
              </button>
              <button type="button" className="pwd-btn-ghost" onClick={logout} disabled={pwdBusy}>
                Log out
              </button>
            </div>
          </form>
        </div>

        <style jsx>{`
          .pwd-gate {
            min-height: 100vh;
            display: grid;
            place-items: center;
            background: var(--plum, #24192a);
            padding: 24px 16px;
            font-family: var(--font-body, system-ui, sans-serif);
          }
          .pwd-card {
            max-width: 460px;
            width: 100%;
            background: #ffffff;
            padding: 36px 32px 30px;
            border-radius: 22px;
            box-shadow: 0 24px 60px rgba(0, 0, 0, 0.28);
            display: flex;
            flex-direction: column;
            gap: 22px;
          }
          .pwd-head {
            text-align: center;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 6px;
          }
          .pwd-logo { display: block; margin-bottom: 6px; }
          .pwd-eyebrow {
            font-size: 0.7rem;
            font-weight: 700;
            letter-spacing: 0.12em;
            color: #9e6b43;
            text-transform: uppercase;
          }
          .pwd-title {
            margin: 0;
            font-family: var(--font-head, Georgia, serif);
            font-size: 1.6rem;
            font-weight: 500;
            color: var(--ink, #122640);
            line-height: 1.2;
          }
          .pwd-sub {
            margin: 4px 0 0;
            font-size: 0.87rem;
            line-height: 1.55;
            color: var(--muted, #64748b);
            max-width: 370px;
          }
          .pwd-err {
            background: #fef2f2;
            border: 1px solid #fecaca;
            border-left: 4px solid #dc2626;
            color: #991b1b;
            padding: 10px 14px;
            border-radius: 10px;
            font-size: 0.84rem;
            line-height: 1.4;
          }
          .pwd-form {
            display: flex;
            flex-direction: column;
            gap: 16px;
          }
          .pwd-field {
            display: flex;
            flex-direction: column;
            gap: 5px;
          }
          .pwd-label {
            font-size: 0.84rem;
            font-weight: 600;
            color: var(--ink, #122640);
          }
          .pwd-hint {
            font-size: 0.76rem;
            color: var(--muted, #64748b);
            margin-top: -2px;
            margin-bottom: 2px;
          }
          .pwd-form :global(input) {
            height: 44px;
            padding: 0 14px;
            border-radius: 12px;
            border: 1px solid #dfd3c8;
            background: #fcfaf7;
            font-size: 0.92rem;
            color: var(--ink, #122640);
            outline: none;
            transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
          }
          .pwd-form :global(input:focus) {
            border-color: var(--ink, #122640);
            background: #ffffff;
            box-shadow: 0 0 0 3px rgba(18, 38, 64, 0.08);
          }
          .pwd-actions {
            display: flex;
            flex-direction: column;
            gap: 10px;
            margin-top: 8px;
          }
          .pwd-btn-primary {
            width: 100%;
            height: 46px;
            border-radius: 999px;
            border: 0;
            background: var(--ink, #122640);
            color: #ffffff;
            font-size: 0.9rem;
            font-weight: 600;
            cursor: pointer;
            transition: opacity 0.15s ease, transform 0.1s ease;
          }
          .pwd-btn-primary:hover:not(:disabled) { opacity: 0.92; }
          .pwd-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
          .pwd-btn-ghost {
            width: 100%;
            height: 42px;
            border-radius: 999px;
            border: 1px solid #dfd3c8;
            background: transparent;
            color: var(--muted, #64748b);
            font-size: 0.86rem;
            font-weight: 600;
            cursor: pointer;
            transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
          }
          .pwd-btn-ghost:hover:not(:disabled) {
            background: #f8f3ee;
            color: var(--ink, #122640);
            border-color: #cbbba9;
          }
          @media (max-width: 480px) {
            .pwd-card { padding: 28px 20px 24px; }
          }
        `}</style>
      </div>
    );
  }

  // Render embedded video session console full-screen without sidebar chrome
  if (pathname && pathname.startsWith('/sessions/') && pathname !== '/sessions/') {
    return <main style={{ minHeight: '100dvh', background: '#17111e' }}>{children}</main>;
  }

  return (
    <div className="portal-layout">
      {drawerOpen && <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} />}

      {/* Desktop Plum Sidebar & Mobile Slide-Over Drawer */}
      <aside className={`portal-sidebar ${drawerOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-row">
            <span className="brand-mark" aria-hidden="true">PQ</span>
            <div>
              <strong className="brand-wordmark">PANIQUILL</strong>
              <small className="brand-sub">THERAPIST</small>
            </div>
          </div>

          <div className="role-card">
            <span className="role-eyebrow">SIGNED IN AS</span>
            <div className="role-card-row">
              <strong>{displayName}</strong>
              <span className="role-badge">Therapist</span>
            </div>
            <a href={publicProfileHref} target="_blank" rel="noopener noreferrer" className="role-ext-link">
              View public profile ↗
            </a>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Therapist navigation">
          {NAV_SECTIONS.map((sec) => (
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
              <b>{displayName}</b>
              <small>{therapist?.credentials || 'Paniquill Clinician'}</small>
            </div>
          </div>
          <div className="side-actions">
            <a href={websiteUrl} target="_blank" rel="noopener noreferrer" className="foot-link">
              Public site ↗
            </a>
            <button type="button" onClick={logout} className="foot-btn">
              Log out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="portal-main-wrap">
        <header className="mobile-topbar">
          <Link href="/" className="mobile-brand">
            PANIQUILL <span>Therapist</span>
          </Link>
          <button type="button" className="icon-btn" onClick={() => setDrawerOpen((v) => !v)} aria-label="Menu">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </header>

        <header className="desktop-topbar">
          <div className="crumb">
            <span>{currentItem?.section || 'Practice'}</span>
            <span className="crumb-sep">/</span>
            <strong>{currentItem?.label || 'Today'}</strong>
          </div>
          <div className="topbar-user">
            <span className="role-pill">{therapist?.discoveryEnabled ? 'Discovery Open' : 'Sessions Only'}</span>
            <span className="therapist-name">{displayName}</span>
            <span className="avatar-dot" aria-hidden="true">{initials}</span>
          </div>
        </header>

        <main className="portal-content-body">{children}</main>
      </div>

      <UnsavedChangesGuard containerSelector=".portal-content-body" />

      {/* Mobile Bottom Tab Bar (< 768px) */}
      <nav className="mobile-bottom-nav" aria-label="Therapist quick navigation">
        {MOBILE_TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link key={tab.href} href={tab.href} className={`tab-item ${active ? 'active' : ''}`}>
              <span className="tab-dot" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      <style jsx>{`
        .portal-layout { display: flex; min-height: 100vh; background: var(--canvas); font-family: var(--font-body); }
        .portal-sidebar {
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
        .role-card-row strong { font-size: 0.88rem; color: var(--ivory); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .role-badge {
          font-size: 0.66rem; font-weight: 600; background: var(--apricot); color: var(--plum);
          padding: 3px 9px; border-radius: 999px; white-space: nowrap; flex-shrink: 0;
        }
        .role-ext-link { font-size: 0.74rem; color: var(--apricot); opacity: 0.92; margin-top: 2px; text-decoration: none; }
        .role-ext-link:hover { opacity: 1; text-decoration: underline !important; }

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
        .nav-section :global(.nav-link:hover) { background: rgba(255, 255, 255, 0.08); color: var(--ivory); }
        .nav-section :global(.nav-link:hover svg) { opacity: 1; }
        .nav-section :global(.nav-link.active) {
          background: var(--plum-soft); color: var(--ivory); font-weight: 600;
          box-shadow: inset 0 0 0 1px rgba(242, 206, 158, 0.16);
        }
        .nav-section :global(.nav-link.active svg) { color: var(--apricot); opacity: 1; }

        .sidebar-footer { padding: 14px 16px 18px; border-top: 1px solid var(--plum-line); display: flex; flex-direction: column; gap: 10px; }
        .side-user { display: flex; align-items: center; gap: 10px; }
        .side-avatar {
          width: 36px; height: 36px; border-radius: 999px; background: var(--apricot); color: var(--plum);
          display: inline-flex; align-items: center; justify-content: center;
          font-family: var(--font-head); font-size: 0.95rem; font-weight: 700; flex-shrink: 0;
        }
        .side-user-meta { min-width: 0; display: flex; flex-direction: column; }
        .side-user-meta b { font-size: 0.86rem; color: var(--ivory); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .side-user-meta small { font-size: 0.68rem; color: var(--apricot); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .side-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .foot-link, .foot-btn { color: var(--plum-text); opacity: 0.82; font-size: 0.78rem; background: none; border: 0; padding: 3px 0; cursor: pointer; }
        .foot-link:hover, .foot-btn:hover { color: var(--apricot); opacity: 1; }

        .portal-main-wrap { flex: 1; display: flex; flex-direction: column; min-width: 0; }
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
        .topbar-user { display: flex; align-items: center; gap: 12px; }
        .role-pill { font-size: 0.7rem; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; background: var(--sage); color: var(--ink); padding: 4px 11px; border-radius: 999px; }
        .therapist-name { font-size: 0.86rem; color: var(--ink-soft); font-weight: 500; }
        .avatar-dot {
          width: 34px; height: 34px; border-radius: 50%; background: var(--plum); color: var(--apricot);
          display: inline-flex; align-items: center; justify-content: center;
          font-family: var(--font-head); font-size: 0.86rem; font-weight: 700;
        }

        .portal-content-body { flex: 1; padding: 28px 36px 48px; width: 100%; max-width: none; min-width: 0; }
        .therapist-loading, .therapist-auth-required { min-height: 100vh; background: var(--canvas); display: grid; place-items: center; padding: 20px; }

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
          .mobile-topbar :global(.mobile-brand) { font-family: var(--font-head); font-size: 1.2rem; font-weight: 700; color: #fff; text-decoration: none; }
          .mobile-topbar :global(.mobile-brand span) { font-weight: 400; opacity: 0.85; }
          .icon-btn { background: none; border: 0; color: #fff; padding: 6px; cursor: pointer; display: grid; place-items: center; }

          .drawer-backdrop { display: block; position: fixed; inset: 0; background: rgba(15, 8, 22, 0.5); z-index: 70; }
          .portal-sidebar {
            position: fixed; left: 0; top: 0; bottom: 0; width: 268px; z-index: 80;
            transform: translateX(-100%); transition: transform 0.2s ease;
          }
          .portal-sidebar.open { transform: translateX(0); }
          .portal-content-body { padding: 20px 18px 36px; }
        }

        @media (max-width: 767px) {
          .portal-content-body { padding: 18px 16px 88px; }
          .mobile-bottom-nav {
            display: grid; grid-template-columns: repeat(4, 1fr);
            position: fixed; left: 0; right: 0; bottom: 0; z-index: 60;
            background: var(--paper); border-top: 1px solid var(--border);
            padding: 8px 4px calc(8px + env(safe-area-inset-bottom));
          }
          .mobile-bottom-nav :global(.tab-item) {
            display: flex; flex-direction: column; align-items: center; gap: 4px;
            color: var(--muted); font-size: 0.72rem; font-weight: 500; text-decoration: none; padding: 2px 0;
          }
          .mobile-bottom-nav :global(.tab-dot) { width: 10px; height: 10px; border-radius: 50%; background: var(--rose); }
          .mobile-bottom-nav :global(.tab-item.active) { color: var(--plum); font-weight: 600; }
          .mobile-bottom-nav :global(.tab-item.active .tab-dot) { background: var(--plum); }
        }
      `}</style>
    </div>
  );
}

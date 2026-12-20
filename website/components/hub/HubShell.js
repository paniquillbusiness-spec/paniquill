'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from '@/components/shared/Icon';
import { CircleLoader } from '@/components/shared/ui';
import { useAuth } from '@/components/shared/Providers';
import s from './HubShell.module.css';

export const HUB_NAV = [['sparkle', 'Hub home', '/hub'], ['gauge', 'Anxiety Meter', '/hub/meter'], ['mirror', 'Mood Mirror', '/hub/mood'], ['feather', 'Reflection Prompts', '/hub/prompts'], ['book', 'Sample pages', '/hub/pages'], ['chat', 'Companion', '/hub/companion'], ['clock', 'Breathe', '/hub/breathe'], ['heart', 'Insights', '/hub/insights'], ['arrow', 'My journey', '/hub/journey'], ['users', 'Therapy', '/therapy']];

const ALWAYS_OPEN = ['/hub/upgrade', '/hub/account'];

export default function HubShell({ children }) {
  const path = usePathname();
  const { user } = useAuth();
  const isStaff = Boolean(user && ['owner', 'admin', 'super_admin'].includes(String(user.role || '').toLowerCase()));
  const daysLeft = user?.trialEndsAt ? Math.max(0, Math.ceil((new Date(user.trialEndsAt) - Date.now()) / 86400000)) : null;
  const expired = Boolean(user && !isStaff && user.access?.hasHubAccess === false);
  const blocked = expired && !ALWAYS_OPEN.some((p) => path.startsWith(p));
  const initial = (user?.name || user?.email || 'Y').trim().charAt(0).toUpperCase();

  return (
    <div className={s.shell}>
      <aside className={s.side}>
        <p className="eyebrow" style={{ color: 'var(--apricot)', marginBottom: 12 }}>Journal Hub</p>
        <nav className={s.nav} aria-label="Journal Hub">
          {HUB_NAV.map(([k, l, h]) => <Link key={h} href={h} className={path === h ? s.on : ''}><Icon name={k} />{l}</Link>)}
        </nav>
        <div className={s.foot}>
          {user?.plan === 'trial' && !expired && (
            <div className={s.trial}>
              <p className="eyebrow" style={{ color: 'var(--apricot)' }}>Free trial</p>
              <p>{daysLeft} {daysLeft === 1 ? 'day' : 'days'} left of your free week</p>
              <div className={s.bar}><span style={{ width: `${((7 - (daysLeft ?? 7)) / 7) * 100}%` }} /></div>
              <Link href="/hub/upgrade" className="link small" style={{ color: 'var(--apricot)' }}>See plans <Icon name="arrow" /></Link>
            </div>
          )}
          {expired && (
            <div className={s.trial}>
              <p className="eyebrow" style={{ color: 'var(--apricot)' }}>Pass ended</p>
              <p>Renew to unlock your Hub tools. Your data is safe.</p>
              <Link href="/hub/upgrade" className="link small" style={{ color: 'var(--apricot)' }}>Renew pass <Icon name="arrow" /></Link>
            </div>
          )}
          {user?.plan === 'plus' && !expired && (
            <div className={s.trial}>
              <p className="eyebrow" style={{ color: 'var(--sage)' }}>Active pass</p>
              <p>Full Journal Hub access</p>
              <Link href="/account/plan" className="link small" style={{ color: 'var(--apricot)' }}>Manage plan <Icon name="arrow" /></Link>
            </div>
          )}
          <Link href="/account" className={s.me}>
            <span className={s.avatar}>{initial}</span>
            <span><b>{user?.name || 'You'}</b><br /><span className="small">My account</span></span>
          </Link>
        </div>
      </aside>
      <nav className={s.tabs} aria-label="Journal Hub">{HUB_NAV.map(([k, l, h]) => <Link key={h} href={h} className={path === h ? s.tabOn : ''}><Icon name={k} size={15} />{l}</Link>)}</nav>
      <section className={s.main}>
        {user === undefined && !ALWAYS_OPEN.some((p) => path.startsWith(p)) ? (
          <div className="card" style={{ padding: 36, maxWidth: 560, margin: '24px auto', textAlign: 'center' }}>
            <CircleLoader label="Opening your Journal Hub…" />
          </div>
        ) : user === null ? (
          <div className="card stack gap-16" style={{ padding: 36, maxWidth: 560, margin: '24px auto' }}>
            <p className="eyebrow" style={{ color: 'var(--terracotta)' }}>Private space</p>
            <h1 className="h2">Sign in to open your <em className="it">Journal Hub.</em></h1>
            <p className="soft">Your moods, reflections, and Anxiety Meter history are stored privately for your account.</p>
            <div className="wrap-row" style={{ gap: 12 }}>
              <Link href={`/login?next=${encodeURIComponent(path || '/hub')}`} className="btn btn-primary">Log in <Icon name="arrow" /></Link>
              <Link href="/signup" className="btn btn-secondary">Start 7-day free trial</Link>
            </div>
          </div>
        ) : blocked ? (
          <div className="tile bg-plum on-dark stack gap-18" style={{ padding: '40px 36px', maxWidth: 680, margin: '20px auto', borderRadius: 24 }}>
            <p className="eyebrow" style={{ color: 'var(--apricot)' }}>Membership ended</p>
            <h1 className="h2" style={{ color: 'var(--ivory)' }}>Your calm pass has ended — <em className="it" style={{ color: 'var(--apricot)' }}>your data is safe.</em></h1>
            <p style={{ color: 'var(--plum-text)', lineHeight: 1.65 }}>
              Every journal page, mood check-in, breathing session, and Anxiety Meter score stays encrypted in your account and unlocks the moment you renew. We never delete your data when a trial or pass ends.
            </p>
            <div className="wrap-row" style={{ gap: 12, marginTop: 6 }}>
              <Link href="/hub/upgrade" className="btn btn-dark">Choose a pass (from ₹299/mo) <Icon name="arrow" /></Link>
              <Link href="/account/data" className="btn btn-secondary" style={{ color: 'var(--ivory)', borderColor: 'var(--plum-line)' }}>Export my data</Link>
              <Link href="/account" className="link small" style={{ color: 'var(--apricot)', alignSelf: 'center', marginLeft: 4 }}>My account</Link>
            </div>
          </div>
        ) : (
          children
        )}
      </section>
    </div>
  );
}

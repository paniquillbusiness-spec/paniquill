'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Icon from '@/components/shared/Icon';
import { CircleLoader } from '@/components/shared/ui';
import { useAuth } from '@/components/shared/Providers';
import { call } from '@/lib/api';

export const ACC_NAV = [['sparkle', 'Overview', '/account'], ['heart', 'My plan', '/account/plan'], ['mirror', 'My progress', '/account/progress'], ['truck', 'My orders', '/account/orders'], ['users', 'My profile', '/account/profile'], ['lock', 'My data', '/account/data']];

export default function AccountShell({ children }) {
  const path = usePathname();
  const router = useRouter();
  const { user, setUser } = useAuth();
  useEffect(() => { if (user === null) router.replace(`/login?next=${encodeURIComponent(path)}`); }, [user, path, router]);
  const logout = async () => { await call('/auth/logout', { method: 'POST' }).catch(() => {}); setUser(null); router.push('/'); router.refresh(); };
  return (
    <div className="acc">
      <aside className="acc-side">
        <p className="eyebrow">My account</p>
        <nav aria-label="My account">{ACC_NAV.map(([k, l, h]) => <Link key={h} href={h} className={path === h ? 'on' : ''} aria-current={path === h ? 'page' : undefined}><Icon name={k} size={16} />{l}</Link>)}</nav>
        <button className="acc-out" onClick={logout}><Icon name="back" size={16} />Log out</button>
        <div className="acc-help"><p className="small soft">Need a hand?</p><Link href="/contact" className="link small">Contact us <Icon name="arrow" size={14} /></Link></div>
      </aside>
      <nav className="acc-tabs" aria-label="My account">{ACC_NAV.map(([, l, h]) => <Link key={h} href={h} className={path === h ? 'on' : ''}>{l}</Link>)}</nav>
      <section className="acc-main">{user ? children : <CircleLoader label="Loading your account…" />}</section>
    </div>
  );
}

export function AccHead({ title, it, sub, action }) {
  return (
    <div className="row between" style={{ alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
      <div className="stack gap-8"><h1 className="h1" style={{ fontSize: 44 }}>{title} <em className="it">{it}</em></h1>{sub && <p className="soft">{sub}</p>}</div>
      {action}
    </div>
  );
}

export const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

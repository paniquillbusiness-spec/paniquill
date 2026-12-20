'use client';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { useAuth } from '@/components/shared/Providers';
import { ACC_NAV, AccHead } from './AccountShell';

const SUB = { '/account/plan': 'Your Journal Hub plan and billing', '/account/progress': 'Streaks, moods and meter results', '/account/orders': 'Track your Paniquill orders', '/account/profile': 'Details, reminders and password', '/account/data': 'Privacy, export and deleting your account' };

export default function Overview() {
  const { user } = useAuth();
  return (
    <div className="stack gap-24">
      <AccHead title="Hello," it={`${(user.name || 'there').split(' ')[0]}.`} sub="Everything about your Paniquill account, in one place." />
      <div className="grid g3">{ACC_NAV.slice(1).map(([k, l, h]) => <Link key={h} href={h} className="card stack gap-12 lift" style={{ padding: 24 }}><span className="icon-circle"><Icon name={k} /></span><b className="h4 serif-h">{l}</b><span className="small soft">{SUB[h]}</span></Link>)}
        <Link href="/hub" className="tile bg-plum on-dark stack gap-12" style={{ padding: 24 }}><span className="icon-circle" style={{ background: 'rgba(255,255,255,.1)', color: 'var(--apricot)' }}><Icon name="feather" /></span><b className="h4 serif-h" style={{ color: 'var(--ivory)' }}>Open Journal Hub</b><span className="small">Your tools, pages and check ins</span></Link>
      </div>
    </div>
  );
}

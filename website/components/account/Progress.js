'use client';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { CircleLoader } from '@/components/shared/ui';
import { useApi } from '@/lib/useApi';
import { AccHead, fmtDate } from './AccountShell';

const COL = { Calm: 'var(--sage)', Happy: 'var(--apricot)', Hopeful: 'var(--apricot)', Tired: '#d9c6b8', Anxious: 'var(--rose)', Sad: '#b8c3d9', Angry: 'var(--terracotta)', Overwhelmed: '#c9a3b5' };
const BAND = { low: 'sage', mild: 'apricot', moderate: 'rose', high: 'rose' };

export default function Progress() {
  const jReq = useApi('/hub/journey');
  const cReq = useApi('/hub/checkins?days=30');
  const mReq = useApi('/hub/meter');
  const isLoading = jReq.loading || cReq.loading || mReq.loading;
  const j = jReq.data;
  const c = cReq.data?.checkins || [];
  const m = mReq.data?.results || [];
  const week = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = d.toDateString(); const hit = c.filter((x) => new Date(x.created_at).toDateString() === k); return { day: d.toLocaleDateString('en-IN', { weekday: 'narrow' }), mood: hit[0]?.mood, v: hit.length ? Math.max(...hit.map((x) => x.intensity)) : 0 }; });
  const top = Object.entries(c.reduce((a, x) => ({ ...a, [x.mood]: (a[x.mood] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0];
  const stats = [['Streak', `${j?.daysShowingUp ?? 0} days`, 'days you showed up', 'apricot'], ['Pages written', j?.pagesWritten ?? 0, 'in your journal', 'rose'], ['Check ins', c.length, 'last 30 days', 'sage'], ['Breathing', `${j?.breathingMinutes ?? 0} min`, 'in total', '']];
  if (isLoading) {
    return (
      <div className="stack gap-24">
        <AccHead title="My" it="progress." sub="A quiet look at how you have been." action={<Link href="/hub/meter" className="btn btn-secondary">Retake Anxiety Meter</Link>} />
        <div className="card"><CircleLoader label="Loading your progress…" /></div>
      </div>
    );
  }
  return (
    <div className="stack gap-24">
      <AccHead title="My" it="progress." sub="A quiet look at how you have been." action={<Link href="/hub/meter" className="btn btn-secondary">Retake Anxiety Meter</Link>} />
      <div className="grid g4">{stats.map(([l, v, s, bg]) => <div key={l} className={`stat-tile ${bg ? 'bg-' + bg : 'card'}`}><span className="small">{l}</span><b>{v}</b><span className="small muted">{s}</span></div>)}</div>
      <div className="prog-row">
        <div className="mood-card">
          <p className="eyebrow" style={{ color: 'var(--apricot)' }}>Mood, last 7 days</p>
          <div className="mood-bars">{week.map((w, i) => <div key={i}><span style={{ height: `${w.v ? 20 + w.v * 16 : 6}%`, background: w.v ? COL[w.mood] : 'rgba(255,255,255,.12)' }} title={w.mood || 'No check in'} /><small>{w.day}</small></div>)}</div>
          <p className="small">{top ? `${top[0]} showed up most this month.` : 'Check in with Mood Mirror to see your week here.'}</p>
        </div>
        <div className="card stack gap-12" style={{ padding: 24 }}>
          <p className="eyebrow">Anxiety Meter</p>
          {m.length ? m.slice(0, 4).map((r) => <div key={r.created_at} className="row between small"><span>{fmtDate(r.created_at)}</span><span className={`pill ${BAND[r.band] || 'sage'}`} style={{ textTransform: 'capitalize' }}>{r.band}</span></div>) : <p className="small soft">No results yet.</p>}
          <p className="small muted">This is a self check, not a diagnosis.</p>
        </div>
      </div>
      <p className="note row gap-8 small" style={{ background: "var(--sand)" }}><Icon name="lock" size={14} /> Your data is private to you.</p>
    </div>
  );
}

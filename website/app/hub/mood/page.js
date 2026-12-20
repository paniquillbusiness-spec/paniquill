'use client';
import PageHead from '@/components/hub/PageHead';
import MoodMirror from '@/components/site/MoodMirror';
import { CircleLoader } from '@/components/shared/ui';
import { useApi } from '@/lib/useApi';

const COL = { Calm: 'var(--sage)', Happy: 'var(--apricot)', Hopeful: '#e9c39b', Tired: '#d9c6b8', Anxious: 'var(--rose)', Sad: '#b8c3d9', Angry: 'var(--terracotta)', Overwhelmed: '#c9a3b5' };

export default function Mood() {
  const { data, loading, reload } = useApi('/hub/checkins?days=31');
  const now = new Date();
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const byDay = {};
  (data?.checkins || []).forEach((c) => { const d = new Date(c.created_at); if (d.getMonth() === now.getMonth() && !byDay[d.getDate()]) byDay[d.getDate()] = c; });
  const used = [...new Set(Object.values(byDay).map((c) => c.mood))];
  return (
    <>
      <PageHead eyebrow="Mood Mirror" title="How does today feel?" it="today" sub="Tap a mood, add a few words if you like. Your mirror fills in over time." />
      <MoodMirror onSaved={reload} />
      <div className="card stack gap-16" style={{ padding: 28 }}>
        <div className="row between" style={{ flexWrap: 'wrap', gap: 12 }}>
          <h2 className="h3">Your {now.toLocaleDateString('en-IN', { month: 'long' })}</h2>
          <div className="wrap-row small soft" style={{ gap: 14 }}>{(used.length ? used : ['Calm', 'Hopeful', 'Tired', 'Anxious']).map((m) => <span key={m} className="row gap-8"><i className="mcal-dot" style={{ background: COL[m] }} />{m}</span>)}</div>
        </div>
        {loading ? (
          <CircleLoader label="Loading your mood calendar…" />
        ) : (
          <>
            <div className="mcal">{[...Array(days)].map((_, i) => { const c = byDay[i + 1]; const today = i + 1 === now.getDate(); return <div key={i} className={today ? 'on' : ''} title={c ? c.mood : 'No check in'}><i className="mcal-dot" style={{ background: c ? COL[c.mood] : 'var(--line)' }} /><span>{i + 1}</span></div>; })}</div>
            {!Object.keys(byDay).length && <p className="small soft">No check ins this month yet. The first one starts your garden.</p>}
          </>
        )}
      </div>
    </>
  );
}

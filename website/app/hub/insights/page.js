'use client';
import { useState } from 'react';
import PageHead from '@/components/hub/PageHead';
import { MOOD_COLORS } from '@/components/site/MoodPreview';
import { useAuth } from '@/components/shared/Providers';
import { useApi } from '@/lib/useApi';
import { call } from '@/lib/api';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { CircleLoader } from '@/components/shared/ui';

export default function Insights() {
  const { user, refreshUser } = useAuth();
  const week = useApi('/hub/checkins?days=7').data?.checkins || [];
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const hit = week.filter((x) => new Date(x.created_at).toDateString() === d.toDateString()); return { d: d.toLocaleDateString('en-IN', { weekday: 'narrow' }), mood: hit[0]?.mood, v: hit.length ? Math.max(...hit.map((x) => x.intensity)) : 0 }; });
  const pref = async (k, v) => { await call('/auth/me', { method: 'PATCH', body: { prefs: { [k]: v } } }); await refreshUser(); };
  const { data, reload, loading } = useApi('/hub/insights');
  const [busy, setBusy] = useState(false);
  const toggle = async (v) => { setBusy(true); await call('/auth/me', { method: 'PATCH', body: { prefs: { insights: v } } }); await refreshUser(); await reload(); setBusy(false); };
  const max = Math.max(1, ...Object.values(data?.counts || {}));
  return (
    <>
      <PageHead eyebrow="Insights" title="Your week, gently summarised." it="gently summarised." sub="Built privately from your own check ins and pages. Only you can see it." right={data?.optedIn && <span className="pill sage"><Icon name="sparkle" size={14} /> Insights on</span>} />
      {loading ? <div className="card"><CircleLoader label="Loading your weekly insights…" /></div> : !data?.optedIn ? (
        <div className="tile bg-apricot stack gap-16" style={{ padding: 32 }}>
          <h2 className="h3">Turn on weekly insights?</h2>
          <p>We will look at your check ins each week and share a few kind observations. You can turn this off any time.</p>
          <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={() => toggle(true)}>Turn on insights</button>
        </div>
      ) : (
        <>
          <div className="tile bg-plum on-dark stack gap-16" style={{ padding: 32 }}>
            <p className="small row gap-8" style={{ color: 'var(--apricot)' }}><Icon name="sparkle" size={14} /> This week · {data.total} {data.total === 1 ? 'check in' : 'check ins'}</p>
            <p className="quote" style={{ fontSize: 24, lineHeight: 1.45, fontStyle: 'italic' }}>{data.notes.join(' ')}</p>
            <div className="wrap-row" style={{ gap: 8 }}>{Object.keys(data.counts).map((m) => <span key={m} className="pill" style={{ background: 'rgba(255,255,255,.08)', color: 'var(--ivory)' }}>{m}</span>)}</div>
          </div>
          <div className="split" style={{ alignItems: 'start' }}>
            <div className="card stack gap-12" style={{ padding: 24 }}>
              <h2 className="h4 serif-h">Mood this week</h2>
              <div className="mood-bars" style={{ background: 'var(--plum)' }}>{days.map((w, i) => <div key={i}><span style={{ height: `${w.v ? 20 + w.v * 16 : 6}%`, background: w.v ? MOOD_COLORS[w.mood] : 'rgba(255,255,255,.12)' }} title={w.mood || 'No check in'} /><small style={{ color: '#e9e0ec' }}>{w.d}</small></div>)}</div>
            </div>
            <div className="tile bg-sage stack gap-10" style={{ padding: 24 }}>
              <p className="eyebrow">How your week looked</p>
              {Object.entries(data.counts).sort((a, b) => b[1] - a[1]).map(([m, n]) => <div key={m} className="stack gap-4"><span className="small">{m} · {n}</span><div style={{ height: 8, background: 'rgba(255,255,255,.5)', borderRadius: 99 }}><div style={{ width: `${(n / max) * 100}%`, height: '100%', borderRadius: 99, background: MOOD_COLORS[m] }} /></div></div>)}
              {!data.total && <p className="small">No check ins yet this week.</p>}
            </div>
          </div>
          <div className="grid g3">{[['feather', 'Write a page', 'A gentle prompt picked for your mood.', '/hub/prompts', 'bg-sand'], ['clock', 'Breathe before bed', 'Try the Calm 4 7 8 pattern.', '/hub/breathe', 'bg-rose'], ['users', 'Talk it through', 'A free 15 minute matching call.', '/therapy/match', 'bg-apricot']].map(([k, t, s2, h, bg]) => <Link key={t} href={h} className={`tile ${bg} stack gap-8 lift`} style={{ padding: 22 }}><span className="icon-circle" style={{ background: 'var(--paper)' }}><Icon name={k} /></span><b className="serif-h">{t}</b><span className="small soft">{s2}</span></Link>)}</div>
          <div className="card stack gap-12" style={{ padding: 28 }}>
            <h2 className="h4 serif-h row gap-12"><span className="icon-circle" style={{ width: 36, height: 36 }}><Icon name="lock" size={16} /></span>You are in control</h2>
            {[['insights', 'Make weekly insights from my check ins', true], ['insightsEmail', 'Email me a weekly summary', false]].map(([k, l, d]) => { const v = user?.prefs?.[k] ?? d; return <div key={k} className="row between"><span className="small">{l}</span><button role="switch" aria-checked={!!v} aria-label={l} className="switch" disabled={busy} onClick={() => (k === 'insights' ? toggle(!v) : pref(k, !v))}><span /></button></div>; })}
            <p className="small muted">{data.disclaimer} Your entries are never shared with therapists or staff.</p>
          </div>
        </>
      )}
    </>
  );
}

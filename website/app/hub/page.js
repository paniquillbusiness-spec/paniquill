'use client';
import Link from 'next/link';
import { useState } from 'react';
import Icon from '@/components/shared/Icon';
import { Btn, CircleLoader } from '@/components/shared/ui';
import PageHead from '@/components/hub/PageHead';
import MoodPreview, { MOOD_COLORS } from '@/components/site/MoodPreview';
import { MOODS } from '@/components/site/MoodMirror';
import { useAuth } from '@/components/shared/Providers';
import { useApi } from '@/lib/useApi';
import { call } from '@/lib/api';
import { Ritual } from '@/components/hub/Ritual';

const D = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function HubHome() {
  const { user } = useAuth();
  const j = useApi('/hub/journey');
  const c = useApi('/hub/checkins?days=7');
  const p = useApi('/hub/prompt');
  const [saved, setSaved] = useState('');
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const first = (user?.name || '').split(' ')[0];
  const quick = async (m) => { await call('/hub/checkins', { method: 'POST', body: { mood: m, intensity: 3 } }); setSaved(m); c.reload(); j.reload(); };
  const week = Array.from({ length: 7 }, (_, k) => { const d = new Date(Date.now() - (6 - k) * 86400000); const x = (c.data?.checkins || []).find((y) => new Date(y.created_at).toDateString() === d.toDateString()); return [D[d.getDay()], x?.mood || 'none', x ? x.intensity : 0.4]; });

  return (
    <>
      <PageHead eyebrow={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} title={`${greet}, ${first}.`} it={`${first}.`} sub="Take a breath. What would feel kind to do for yourself today?" right={<Btn href="/hub/mood">Check in now</Btn>} />
      <div className="split wide" style={{ alignItems: 'stretch' }}>
        <div className="tile stack gap-16 bg-apricot" style={{ padding: 32 }}>
          <p className="eyebrow">Today</p><h2 className="h3" style={{ color: 'var(--plum)' }}>How are you feeling right now?</h2>
          <div className="wrap-row">{MOODS.map((m) => <button key={m} className="pill" aria-pressed={saved === m} onClick={() => quick(m)}><span style={{ width: 12, height: 12, borderRadius: 99, background: MOOD_COLORS[m] }} />{m}</button>)}</div>
          {saved ? <p className="small" role="status">Noted: {saved}. A new leaf for your garden.</p> : <Link href="/hub/mood" className="link">Add a note <Icon name="arrow" /></Link>}
        </div>
        <div className="tile stack gap-8 bg-plum on-dark" style={{ padding: 32 }}>
          <p className="eyebrow">Your rhythm</p>
          {j.loading ? (
            <CircleLoader dark size={26} />
          ) : (
            <p className="display" style={{ fontSize: 56 }}>{j.data?.daysShowingUp ?? 0} {j.data?.daysShowingUp === 1 ? "day" : "days"}</p>
          )}
          <p className="small">of gentle check ins. No pressure, just noticing.</p>
        </div>
      </div>
      {j.data && <Ritual ritual={j.data.ritual} />}
      <div className="grid g3">{[['gauge', 'Anxiety Meter', 'A private 7 question check in', '/hub/meter', 'bg-sage'], ['mirror', 'Mood Mirror', `${(c.data?.checkins || []).length} check ins this week`, '/hub/mood', 'bg-rose'], ['feather', 'Reflection Prompts', 'Write privately, with a timer', '/hub/prompts', 'bg-paper'], ['book', 'Sample Journal Pages', 'Peek inside the 90 day journal', '/hub/pages', 'bg-apricot'], ['chat', 'Companion', 'Talk it through, any time', '/hub/companion', 'bg-sand'], ['clock', 'Breathe', 'A two minute breathing space', '/hub/breathe', 'bg-paper']].map(([k, t, d, h, bg]) => (
        <Link key={t} href={h} className={`tile stack gap-8 ${bg}`} style={{ border: bg === 'bg-paper' ? '1px solid var(--line)' : 'none' }}><span className="icon-circle"><Icon name={k} /></span><b className="h4" style={{ marginTop: 8 }}>{t}</b><span className="small soft">{d}</span></Link>
      ))}</div>
      <div className="split wide" style={{ alignItems: 'stretch' }}>
        <div className="card stack gap-12"><div className="row between"><h2 className="h3">Your week</h2><Link href="/hub/mood" className="link">Open Mood Mirror <Icon name="arrow" /></Link></div><div style={{ background: 'var(--plum)', borderRadius: 20, padding: '8px 20px' }}>{c.loading ? <CircleLoader dark size={24} label="Loading your week…" /> : <MoodPreview week={week} />}</div></div>
        <div className="tile stack gap-16 bg-plum on-dark" style={{ padding: 32 }}><p className="eyebrow">Prompt of the day</p>{p.loading ? <CircleLoader dark size={24} label="Finding today’s prompt…" /> : <p className="quote" style={{ fontSize: 28 }}>{p.data?.prompt || 'What is one small thing that went right today?'}</p>}<Btn href="/hub/prompts" kind="dark">Start writing</Btn></div>
      </div>
      <div className="tile row gap-20 bg-sage" style={{ flexWrap: 'wrap' }}><span className="icon-circle"><Icon name="users" /></span><div style={{ flex: 1, minWidth: 220 }}><b className="h4">Want to talk it through with someone?</b><p className="small soft">Your first 15 minute matching call with a therapist is free.</p></div><Btn href="/therapy/match">Find my match</Btn></div>
    </>
  );
}

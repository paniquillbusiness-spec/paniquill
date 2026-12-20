'use client';
import { useState } from 'react';
import Icon from '@/components/shared/Icon';
import PageHead from '@/components/hub/PageHead';
import Garden from '@/components/hub/Garden';
import { Ritual } from '@/components/hub/Ritual';
import { Btn, CircleLoader } from '@/components/shared/ui';
import { useAuth } from '@/components/shared/Providers';
import { useApi } from '@/lib/useApi';
import { call } from '@/lib/api';

export default function Journey() {
  const { data: j, loading } = useApi('/hub/journey');
  const { user, refreshUser } = useAuth();
  const [reveal, setReveal] = useState(false);
  const r = user?.prefs?.reminders || { time: '20:30', weekends: false, channels: ['App'] };
  const savePref = async (next) => { await call('/auth/me', { method: 'PATCH', body: { prefs: { reminders: { ...r, ...next } } } }); refreshUser(); };
  if (loading) return <div className="card"><CircleLoader label="Loading your journey…" /></div>;
  if (!j) return <p className="err">Could not load your journey. Please refresh.</p>;
  const got = j.milestones.filter((m) => m.got).length;
  return (
    <>
      <PageHead eyebrow="My journey" title="Look how far you have come." it="come." sub="Small, steady steps add up. Nothing here resets if you miss a day." right={<a href="#reminders" className="btn btn-secondary">Reminder settings</a>} />
      <div className="tile bg-plum on-dark split" style={{ padding: 40, gap: 40 }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}><Garden leaves={j.leaves} /></div>
        <div className="stack gap-16">
          <p className="eyebrow">Your calm garden</p>
          <h2 className="h2">{j.leaves} {j.leaves === 1 ? 'leaf' : 'leaves'} and <em className="it">counting.</em></h2>
          <p>Every check in, breath or page grows a leaf. Missed days never wilt it. Your garden simply waits for you.</p>
          <div className="grid g3" style={{ gap: 10, maxWidth: 520 }}>{[[j.daysShowingUp, j.daysShowingUp === 1 ? 'day showing up' : 'days showing up'], [j.pagesWritten, j.pagesWritten === 1 ? 'page written' : 'pages written'], [j.breathingMinutes, j.breathingMinutes === 1 ? 'minute of breathing' : 'minutes of breathing']].map(([v, l]) => <div key={l} className="tile" style={{ background: 'var(--plum-soft)', padding: '12px 16px' }}><p className="h3">{v}</p><p className="small">{l}</p></div>)}</div>
          <Btn href="/hub/mood" kind="dark">Water it today</Btn>
        </div>
      </div>
      <div className="split wide" style={{ alignItems: 'start' }}>
        <Ritual ritual={j.ritual} />
        <div className="tile bg-rose stack gap-12">
          <p className="eyebrow">On this day · 30 days ago</p>
          {j.onThisDay ? <div className="card stack gap-8"><p className="small">You wrote about: {j.onThisDay.prompt || 'a free page'}.</p>{reveal ? <a className="link small" href="/hub/prompts#entries">Read it in your journal <Icon name="arrow" /></a> : <button className="link small" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }} onClick={() => setReveal(true)}>Tap to read privately <Icon name="arrow" /></button>}</div> : <p className="small">Nothing from 30 days ago yet. Pages you write today will come back to you here.</p>}
          <p className="small soft">Only you can see this.</p>
        </div>
      </div>
      <div className="card stack gap-16">
        <div className="row between"><h2 className="h3">Gentle milestones</h2><span className="small muted">{got} of {j.milestones.length} earned</span></div>
        <div className="grid g4 keep2" style={{ gap: 12 }}>{j.milestones.map((m, i) => (
          <div key={m.key} className="tile stack gap-8" style={{ background: m.got ? ['var(--apricot)', 'var(--sage)', 'var(--rose)'][i % 3] : 'var(--ivory)', border: m.got ? 'none' : '1px solid var(--line)' }}>
            <span className="icon-circle" style={{ width: 38, height: 38 }}><Icon name={m.got ? 'sparkle' : 'lock'} /></span>
            <b>{m.title}</b>
            {m.reward && <span className="small soft">{m.got ? 'Unlocked: ' : 'Unlocks '}{m.reward}</span>}
            {!m.got && m.progress && <><span className="small muted">{m.progress[0]} of {m.progress[1]}</span><div style={{ height: 6, background: 'var(--line)', borderRadius: 99 }}><div style={{ width: `${(m.progress[0] / m.progress[1]) * 100}%`, height: '100%', background: 'var(--terracotta)', borderRadius: 99 }} /></div></>}
          </div>
        ))}</div>
      </div>
      <div className="split wide" style={{ alignItems: 'stretch' }}>
      <div className="card stack gap-16">
        <h2 className="h3">Things you can unlock</h2>
        <div className="grid g3" style={{ gap: 10 }}>{j.milestones.filter((m) => m.reward).slice(0, 3).map((m, i) => (
          <div key={m.key} className="tile stack gap-8" style={{ padding: 16, background: ['var(--apricot)', 'var(--sage)', 'var(--plum)'][i], color: i === 2 ? 'var(--ivory)' : undefined }}>
            <b className="small" style={{ fontWeight: 600 }}>{m.reward}</b>
            <span className="pill" style={{ alignSelf: 'flex-start', fontSize: 11, background: i === 2 ? 'var(--ivory)' : 'var(--navy)', color: i === 2 ? 'var(--ink)' : 'var(--ivory)' }}>{m.got ? 'Unlocked' : m.progress ? `${m.progress[1] - m.progress[0]} to go` : 'Locked'}</span>
          </div>
        ))}</div>
      </div>
      <div id="reminders" className="tile bg-sage stack gap-12">
        <p className="eyebrow">Gentle reminders</p>
        <p className="small">A soft nudge at a time that suits you. Never more than once a day.</p>
        <div className="wrap-row">
          <label className="small row gap-8">Time <input type="time" className="input" style={{ width: 130, padding: '8px 12px' }} defaultValue={r.time} onBlur={(e) => savePref({ time: e.target.value })} /></label>
          <button className="pill" aria-pressed={!!r.weekends} onClick={() => savePref({ weekends: !r.weekends })}>{r.weekends ? 'Also on weekends' : 'Off on weekends'}</button>
          {['App', 'WhatsApp', 'Email'].map((c) => <button key={c} className="pill" aria-pressed={r.channels?.includes(c)} onClick={() => savePref({ channels: r.channels?.includes(c) ? r.channels.filter((x) => x !== c) : [...(r.channels || []), c] })}>{c}</button>)}
        </div>
      </div>
      </div>
    </>
  );
}

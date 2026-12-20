'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import PageHead from '@/components/hub/PageHead';
import Icon from '@/components/shared/Icon';
import { useAuth } from '@/components/shared/Providers';
import { call } from '@/lib/api';

// Add the confirmed helpline number here, for example '14416'. The call button shows once it is set.
const HELPLINE = '14416';
const QUICK = [['clock', 'Try a breathing exercise', '/hub/breathe'], ['feather', 'Write it down', '/hub/prompts'], ['users', 'Talk to a therapist', '/therapy/match']];
const STARTERS = ['I cannot stop overthinking', 'My chest feels tight', 'I had a hard day at work', 'I cannot sleep'];

export default function Companion() {
  const { user } = useAuth();
  const memory = user?.prefs?.memory || [];
  const [msgs, setMsgs] = useState([{ from: 'bot', text: `Hi ${(user?.name || '').split(' ')[0] || 'there'}. I am here to listen. What is on your mind?` }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => {
    let live = true;
    call('/hub/companion').then((r) => {
      if (live && Array.isArray(r?.messages) && r.messages.length) {
        setMsgs((prev) => [prev[0], ...r.messages]);
      }
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [msgs]);
  const send = async (m) => {
    const message = (m ?? text).trim(); if (!message) return;
    setMsgs((x) => [...x, { from: 'me', text: message }]); setText(''); setBusy(true);
    try { const r = await call('/hub/companion', { method: 'POST', body: { message } }); setMsgs((x) => [...x, { from: 'bot', text: r.reply, safety: r.safety }]); }
    catch (e) { setMsgs((x) => [...x, { from: 'bot', text: e.message }]); }
    setBusy(false);
  };
  return (
    <>
      <PageHead title="Companion" right={<span className="pill" style={{ background: 'var(--sand)' }}><Icon name="sparkle" size={14} /> AI companion · not a therapist</span>} />
      <div className="comp-row">
        <div className="card stack gap-16" style={{ padding: 20 }}>
          <p className="small soft row gap-8 comp-note"><Icon name="lock" size={14} /> A friendly space to talk. This is an AI companion, not a therapist, and it cannot diagnose.</p>
          <div className="stack gap-12 comp-log" aria-live="polite">
            {msgs.map((m, i) => m.safety ? (
              <div key={i} className="safe-card">
                <b className="serif-h row gap-12"><span className="icon-circle" style={{ background: 'var(--paper)', width: 40, height: 40 }}><Icon name="heart" /></span>You are not alone</b>
                <p className="small">{m.text}</p>
                <p className="small row gap-8" style={{ background: 'var(--paper)', borderRadius: 12, padding: '10px 14px' }}><Icon name="heart" size={14} /> Helpline: Tele-MANAS {HELPLINE} / 1800-891-4416 (24×7 India)</p>
                <div className="wrap-row" style={{ gap: 10 }}>{HELPLINE && <a href={`tel:${HELPLINE}`} className="btn btn-primary btn-sm">Call a helpline<Icon name="arrow" size={14} /></a>}<Link href="/therapy" className="btn btn-secondary btn-sm">Find a therapist</Link></div>
                <p className="small muted">This conversation is not shown to Paniquill staff.</p>
              </div>
            ) : (
              <div key={i} className={`bubble ${m.from}`}>{m.from === 'bot' && <span className="bot-av" aria-hidden="true"><Icon name="feather" size={14} /></span>}<span>{m.text}</span></div>
            ))}
            {busy && <span className="small muted">Typing…</span>}
            <div ref={end} />
          </div>
          {msgs.length < 2 ? <div className="wrap-row">{STARTERS.map((s) => <button key={s} className="pill" onClick={() => send(s)}>{s}</button>)}</div>
            : <div className="wrap-row">{QUICK.map(([k, l, h]) => <Link key={h} href={h} className="pill"><Icon name={k} size={14} />{l}</Link>)}</div>}
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="comp-input">
            <label htmlFor="cm" className="sr">Message</label>
            <input id="cm" placeholder="Type a message" value={text} onChange={(e) => setText(e.target.value)} />
            <button disabled={busy} aria-label="Send"><Icon name="arrow" size={16} /></button>
          </form>
          <p className="small muted">Messages are private. You can view and delete what the companion remembers in <Link href="/account/data" className="link">My data</Link>.</p>
        </div>
        <div className="stack gap-16">
          <div className="tile bg-plum on-dark stack gap-10" style={{ padding: 20 }}>
            <p className="eyebrow" style={{ color: 'var(--apricot)' }}>What I remember</p>
            {memory.length ? memory.slice(0, 4).map((m) => <p key={m} className="small" style={{ background: 'rgba(255,255,255,.06)', borderRadius: 10, padding: '8px 12px' }}>{m}</p>) : <p className="small">Nothing yet. Only what you choose to share.</p>}
            <Link href="/account/data#memory" className="link small" style={{ color: 'var(--ivory)' }}>Manage in My data <Icon name="arrow" size={14} /></Link>
          </div>
          <div className="tile bg-sage stack gap-10" style={{ padding: 20 }}>
            <p className="eyebrow">Quick tools</p>
            {[['Breathe for two minutes', '/hub/breathe'], ['Open a reflection prompt', '/hub/prompts'], ['Check in with Mood Mirror', '/hub/mood']].map(([l, h]) => <Link key={h} href={h} className="link small">{l} <Icon name="arrow" size={14} /></Link>)}
          </div>
          <div className="tile bg-rose stack gap-8" style={{ padding: 20 }}><b className="small" style={{ fontWeight: 600 }}>If you are not safe right now</b><p className="small">Please call a crisis helpline or go to the nearest emergency room. Tele-MANAS: 14416 / 1800-891-4416 (24×7 India)</p></div>
        </div>
      </div>
    </>
  );
}

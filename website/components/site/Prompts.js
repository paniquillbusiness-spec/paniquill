'use client';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/shared/Icon';
import { useAuth } from '@/components/shared/Providers';
import { call } from '@/lib/api';

export const PROMPTS = {
  Calm: ['What helped you feel steady today?'], Overthinking: ['What is one worry you can set down today, and what would you do with the space it leaves?', 'Write the loudest thought, then write what a kind friend would say back.'],
  Gratitude: ['What is one small thing that went right today?', 'Who made today a little easier?'], 'Self worth': ['What would you tell a friend who felt this way?', 'What is something you handled better than you expected?'],
  Sleep: ['What can wait until tomorrow?', 'Write three things you can let go of before sleep.']
};

export default function Prompts({ initialPrompt, hub }) {
  const { user } = useAuth();
  const [cat, setCat] = useState('Overthinking');
  const [k, setK] = useState(0);
  const [prompt, setPrompt] = useState(initialPrompt || PROMPTS.Overthinking[0]);
  const [text, setText] = useState('');
  const [left, setLeft] = useState(300);
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState('');
  const t = useRef(null);
  useEffect(() => { if (!running) return; t.current = setInterval(() => setLeft((s) => (s <= 1 ? (setRunning(false), 0) : s - 1)), 1000); return () => clearInterval(t.current); }, [running]);
  const next = () => { const list = PROMPTS[cat]; const n = (k + 1) % list.length; setK(n); setPrompt(list[n]); };
  const pick = (c) => { setCat(c); setK(0); setPrompt(PROMPTS[c][0]); };
  const save = async () => {
    if (!text.trim()) return;
    if (user) { await call('/hub/entries', { method: 'POST', body: { prompt, body: text, minutes: Math.round((300 - left) / 60) } }); setMsg('Saved privately to your journal.'); setText(''); }
    else setMsg('Your words stay on this screen only. Start your free week to keep them privately.');
  };
  const mm = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
  return (
    <div className="split" style={{ alignItems: 'start' }}>
      <div className="stack gap-16">
        <div className="wrap-row" role="group" aria-label="Prompt topics">{Object.keys(PROMPTS).map((c) => <button key={c} className="pill" aria-pressed={cat === c} onClick={() => pick(c)}>{c}</button>)}</div>
        <div className="tile stack gap-16" style={{ background: 'var(--plum)', color: 'var(--plum-text)', padding: 32 }}>
          <p className="eyebrow" style={{ color: 'var(--apricot)' }}>{hub ? 'Picked for your mood today' : "Today's prompt"}</p>
          <p className="quote" style={{ color: 'var(--ivory)' }}>{prompt}</p>
          <button className="btn btn-dark btn-sm" style={{ alignSelf: 'flex-start' }} onClick={next}>New prompt<Icon name="arrow" /></button>
        </div>
      </div>
      <div className="card stack gap-16">
        <div className="row between"><div><h2 className="h4">Your space to write</h2><p className="small muted">No one else will see this.</p></div>
          <button onClick={() => setRunning((r) => !r)} className="icon-circle" style={{ width: 76, height: 76, border: '3px solid var(--clay)', cursor: 'pointer', font: '600 15px var(--sans)', color: 'var(--ink)' }} aria-label={running ? 'Pause timer' : 'Start five minute timer'}>{mm}</button></div>
        <label className="sr" htmlFor="pw">Write here</label>
        <textarea id="pw" className="textarea" style={{ minHeight: 240, backgroundImage: 'repeating-linear-gradient(transparent, transparent 31px, var(--line) 32px)', lineHeight: '32px', fontFamily: 'var(--serif)', fontSize: 20 }} value={text} onChange={(e) => { setText(e.target.value); if (!running && left === 300) setRunning(true); }} placeholder="Start writing here…" />
        <div className="row gap-16"><button className="btn btn-primary" onClick={save}>{user ? 'Save to my journal' : 'Done writing'}<Icon name="arrow" /></button><button className="btn btn-text" onClick={() => { setText(''); setLeft(300); setRunning(false); }}>Clear</button></div>
        {msg && <p className="small soft" role="status">{msg}</p>}
      </div>
    </div>
  );
}

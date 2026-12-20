'use client';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/shared/Icon';
import { call } from '@/lib/api';

const WHY = 'Prompts are picked from your latest Mood Mirror check in. A gentler question when you feel heavy, a grounding one when you feel anxious.';

// Write or speak a journal page. Speech uses the browser's own speech to text; the audio is never sent to Paniquill.
export default function Writer({ prompt, basedOn, onAnother, onSaved }) {
  const [mode, setMode] = useState('Write');
  const [text, setText] = useState('');
  const [live, setLive] = useState('');
  const [rec, setRec] = useState(false);
  const [why, setWhy] = useState(false);
  const [msg, setMsg] = useState('');
  const [secs, setSecs] = useState(0);
  const sr = useRef(null);
  const canSpeak = typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  useEffect(() => { if (!rec) return undefined; const t = setInterval(() => setSecs((s) => s + 1), 1000); return () => clearInterval(t); }, [rec]);
  useEffect(() => () => sr.current?.stop(), []);
  const start = () => {
    const S = window.SpeechRecognition || window.webkitSpeechRecognition;
    const r = new S(); r.lang = 'en-IN'; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => { let fin = ''; let tmp = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t + ' '; else tmp += t; } if (fin) setText((x) => (x + ' ' + fin).trim()); setLive(tmp); };
    r.onend = () => { setRec(false); setLive(''); };
    r.onerror = () => { setRec(false); setMsg('Speaking did not start. Check that the microphone is allowed.'); };
    sr.current = r; setSecs(0); setMsg(''); r.start(); setRec(true);
  };
  const stop = () => sr.current?.stop();
  const save = async () => { if (!text.trim()) return; try { await call('/hub/entries', { method: 'POST', body: { prompt, body: text.trim() } }); setText(''); setMsg('Saved to your journal.'); onSaved?.(); } catch (e) { setMsg(e.message); } };
  const mmss = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  return (
    <div className="writer">
      <div className="writer-prompt">
        <p className="small row gap-8" style={{ color: 'var(--apricot)' }}><Icon name="sparkle" size={14} /> Picked for your mood</p>
        <p className="writer-q">{prompt}</p>
        {basedOn && <p className="small row gap-8"><i className="mcal-dot" style={{ width: 8, height: 8, background: 'var(--ivory)' }} /> Based on today: {basedOn}</p>}
        <button className="btn btn-apricot btn-sm" style={{ alignSelf: 'flex-start' }} onClick={onAnother}>Another prompt</button>
        <button className="link small" style={{ color: 'var(--ivory)', alignSelf: 'flex-start' }} onClick={() => setWhy(!why)} aria-expanded={why}>Why this prompt? <Icon name="arrow" size={14} /></button>
        {why && <p className="small">{WHY}</p>}
      </div>
      <div className="card stack gap-16" style={{ padding: 24 }}>
        <div className="writer-tabs" role="tablist">{['Write', 'Speak'].map((m) => <button key={m} role="tab" aria-selected={mode === m} onClick={() => { stop(); setMode(m); }}><Icon name={m === 'Write' ? 'feather' : 'chat'} size={14} />{m}</button>)}</div>
        {mode === 'Speak' && (canSpeak ? <>
          <div className="speak-box">
            <div className={`wave ${rec ? 'on' : ''}`} aria-hidden="true">{[...Array(22)].map((_, i) => <i key={i} style={{ animationDelay: `${(i % 7) * 0.09}s`, height: `${10 + ((i * 37) % 28)}px` }} />)}</div>
            <button className="rec-btn" onClick={rec ? stop : start} aria-label={rec ? 'Stop' : 'Start speaking'}><span className={rec ? 'sq' : 'dot'} /></button>
            <span className="small soft">{rec ? `Listening · ${mmss}` : 'Tap to speak'}</span>
          </div>
          {(text || live) && <div className="tile bg-sand stack gap-8" style={{ padding: 16 }}><p className="eyebrow" style={{ fontSize: 11 }}>Live transcript</p><p className="it" style={{ fontSize: 17, lineHeight: 1.5, fontFamily: 'var(--serif)' }}>{text} <span className="muted">{live}</span></p></div>}
        </> : <p className="note small">Speaking is not supported in this browser. Try Chrome, or write instead.</p>)}
        {mode === 'Write' && <textarea className="textarea" aria-label="Your page" style={{ minHeight: 220 }} placeholder="Start writing here…" value={text} onChange={(e) => setText(e.target.value)} />}
        <div className="row gap-16"><button className="btn btn-primary" disabled={!text.trim()} onClick={save}>Save entry<Icon name="arrow" /></button><button className="link small" onClick={() => { setText(''); setLive(''); }}>Discard</button>{msg && <span className="small soft" role="status">{msg}</span>}</div>
        {mode === 'Speak' && <p className="small muted">Your voice is turned into text by your browser and the recording is not kept.</p>}
      </div>
    </div>
  );
}

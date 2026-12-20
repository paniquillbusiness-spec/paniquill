'use client';
import { useEffect, useRef, useState } from 'react';
import PageHead from '@/components/hub/PageHead';
import Icon from '@/components/shared/Icon';
import { Btn } from '@/components/shared/ui';
import { call } from '@/lib/api';

const PATTERNS = { 'Box 4 4 4 4': [['Breathe in', 4], ['Hold', 4], ['Breathe out', 4], ['Hold', 4]], 'Calm 4 7 8': [['Breathe in', 4], ['Hold', 7], ['Breathe out', 8]], 'Simple 4 6': [['Breathe in', 4], ['Breathe out', 6]] };

export default function Breathe() {
  const [pat, setPat] = useState('Box 4 4 4 4');
  const [mins, setMins] = useState(2);
  const [on, setOn] = useState(false);
  const [live, setLive] = useState(false);
  const [step, setStep] = useState(0);
  const [left, setLeft] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState('');
  const t = useRef(null);
  const P = PATTERNS[pat];

  useEffect(() => {
    if (!on) return;
    t.current = setInterval(() => {
      setElapsed((e) => e + 1);
      setLeft((l) => { if (l > 1) return l - 1; setStep((s) => (s + 1) % P.length); return P[(step + 1) % P.length][1]; });
    }, 1000);
    return () => clearInterval(t.current);
  }, [on, step, P]);

  const finish = async (secs) => { setOn(false); setLive(false); if (secs >= 10) { await call('/hub/breaths', { method: 'POST', body: { seconds: secs } }).catch(() => {}); setDone(`Well done. ${Math.round(secs / 60) || 1} minute${secs >= 120 ? 's' : ''} of breathing added to your garden.`); } };
  useEffect(() => { if (on && elapsed >= mins * 60) finish(elapsed); }, [elapsed]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { setDone(''); setElapsed(0); setStep(0); setLeft(P[0][1]); setOn(true); setLive(true); };
  const rounds = Math.max(1, Math.round((mins * 60) / P.reduce((a, x) => a + x[1], 0)));
  const round = Math.min(rounds, Math.floor(elapsed / P.reduce((a, x) => a + x[1], 0)) + 1);
  const phase = P[step][0];
  const scale = phase === 'Breathe in' ? 1.25 : phase === 'Breathe out' ? 0.8 : undefined;

  return (
    <>
      <PageHead eyebrow="Breathe" title="Two quiet minutes." it="quiet" sub="Follow the circle. Breathe in as it grows, out as it settles." />
      <div className="br-stage">
        <div className="br-rings" aria-hidden="true"><i /><i /><i /></div>
        <div className="br-core" style={{ transform: `scale(${on ? scale ?? 1 : 1})`, transition: `transform ${on ? P[step][1] : 0.6}s ease-in-out` }}>{on && <span>{left}</span>}</div>
        <div className="stack gap-8" style={{ alignItems: 'center', position: 'relative' }} aria-live="polite">
          <p className="br-phase">{live ? phase : 'Ready when you are'}</p>
          <p className="small">{live ? `Round ${round} of ${rounds}` : 'Choose a rhythm and a length.'}</p>
        </div>
        <div className="wrap-row" style={{ justifyContent: 'center', position: 'relative' }}>{Object.keys(PATTERNS).map((k) => <button key={k} className="br-chip" aria-pressed={pat === k} disabled={live} onClick={() => setPat(k)}>{k}</button>)}</div>
        {!live && <div className="wrap-row" style={{ justifyContent: 'center', position: 'relative' }}>{[1, 2, 5].map((m) => <button key={m} className="br-chip" aria-pressed={mins === m} onClick={() => setMins(m)}>{m} min</button>)}</div>}
        <div className="row gap-16" style={{ position: 'relative' }}>
          {!live ? <button className="btn btn-apricot" onClick={start}>Begin<Icon name="play" /></button> : <><button className="btn btn-apricot" onClick={() => setOn(!on)}>{on ? 'Pause' : 'Resume'}</button><button className="link small" style={{ color: 'var(--ivory)' }} onClick={() => finish(elapsed)}>End session <Icon name="arrow" size={14} /></button></>}
        </div>
        {done && <p role="status" className="note" style={{ background: 'var(--sage)', color: 'var(--ink)', position: 'relative' }}>{done}</p>}
      </div>
      <div className="notice-band">
        <span className="icon-circle" style={{ background: 'var(--paper)' }}><Icon name="feather" /></span>
        <div style={{ flex: 1 }}><b className="serif-h">Notice how you feel now</b><p className="small soft">A quick check in helps you see what works for you over time.</p></div>
        <Btn href="/hub/mood">Check in</Btn>
      </div>
    </>
  );
}

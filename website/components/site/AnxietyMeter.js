'use client';
import { useState } from 'react';
import Icon from '@/components/shared/Icon';
import { TextLink, SafetyNote } from '@/components/shared/ui';
import Gauge from './Gauge';
import { call } from '@/lib/api';

// The 7 GAD 7 questions, each about the last 2 weeks.
export const QUESTIONS = [
  'How often have you felt nervous, anxious or on edge?',
  'How often have you not been able to stop or control worrying?',
  'How often have you worried too much about different things?',
  'How often have you had trouble relaxing?',
  'How often have you been so restless that it is hard to sit still?',
  'How often have you become easily annoyed or irritable?',
  'How often have you felt afraid, as if something awful might happen?'
];
const ANSWERS = ['Not at all', 'Several days', 'More than half the days', 'Nearly every day'];
const COPY = {
  Minimal: ['You seem to be doing okay right now.', 'Keep the small habits that help you feel steady.'],
  Mild: ['Some everyday worry is showing up.', 'A few small habits, like guided journaling and grounding exercises, can help you feel steadier.'],
  Moderate: ['Anxiety seems to be weighing on you.', 'It may help to talk to someone. A free 15 minute call with a therapist is a gentle first step.'],
  Severe: ['You are carrying a lot right now.', 'Please consider talking to a qualified therapist soon. If you feel unsafe, contact someone you trust or a helpline right away.']
};

export default function AnxietyMeter({ onDone }) {
  const [i, setI] = useState(0);
  const [ans, setAns] = useState(Array(7).fill(null));
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    setBusy(true);
    try { const r = await call('/meter', { method: 'POST', body: { answers: ans } }); setResult(r); onDone?.(r); }
    catch { const score = ans.reduce((s, x) => s + x, 0); setResult({ score, band: score <= 4 ? 'Minimal' : score <= 9 ? 'Mild' : score <= 14 ? 'Moderate' : 'Severe' }); }
    setBusy(false);
  };

  if (result) {
    const [h, d] = COPY[result.band];
    return (
      <div className="stack gap-20">
        <div className="split" style={{ alignItems: 'center', gap: 28 }}>
          <div className="tile stack gap-16 center" style={{ background: 'var(--plum)', color: 'var(--plum-text)', border: '1px solid var(--plum-line)', padding: 36 }}>
            <Gauge score={result.score} label={result.band} size={240} />
            <p className="h2" style={{ color: 'var(--apricot)' }}>{result.band}</p>
            <p className="small">Score {result.score} of 21{result.saved ? ' · Saved to your Hub' : ''}</p>
          </div>
          <div className="stack gap-16">
            <p className="eyebrow">What this means</p>
            <h2 className="h2">{h}</h2>
            <p className="body-l soft">{d}</p>
            <button className="btn btn-secondary" style={{ alignSelf: 'flex-start' }} onClick={() => { setResult(null); setI(0); setAns(Array(7).fill(null)); }}>Retake<Icon name="refresh" /></button>
          </div>
        </div>
        <div className="grid g3" style={{ gap: 12 }}>
          {[['feather', 'Write it down', '/free-tools/reflection-prompts'], ['clock', 'Slow your breath', '/journal-hub'], ['users', 'Talk to someone', '/therapy/match']].map(([k, t, h2]) => <a key={t} href={h2} className="card stack gap-8"><Icon name={k} /><b>{t}</b><span className="link small">Open <Icon name="arrow" /></span></a>)}
        </div>
        <SafetyNote />
      </div>
    );
  }

  return (
    <div className="card stack gap-24" style={{ maxWidth: 760, boxShadow: 'var(--shadow)', padding: 'clamp(22px, 4vw, 44px)' }}>
      <div className="row between" style={{ flexWrap: 'wrap', gap: 4 }}><span className="eyebrow">Question {i + 1} of 7</span><span className="small muted">Over the last 2 weeks</span></div>
      <div style={{ height: 6, background: 'var(--sand)', borderRadius: 999 }}><div style={{ width: `${((i + 1) / 7) * 100}%`, height: '100%', background: 'var(--navy)', borderRadius: 999, transition: 'width .4s' }} /></div>
      <fieldset style={{ border: 'none', padding: 0, margin: 0 }} className="stack gap-12">
        <legend className="h2" style={{ marginBottom: 16 }}>{QUESTIONS[i]}</legend>
        {ANSWERS.map((a, v) => (
          <label key={a} className="option"><input type="radio" name={`q${i}`} checked={ans[i] === v} onChange={() => setAns((x) => x.map((y, k) => (k === i ? v : y)))} />{a}</label>
        ))}
      </fieldset>
      <div className="row between">
        <button className="btn btn-text" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
        {i < 6
          ? <button className="btn btn-primary" disabled={ans[i] === null} onClick={() => setI(i + 1)}>Next<Icon name="arrow" /></button>
          : <button className="btn btn-primary" disabled={ans[i] === null || busy} onClick={finish}>See my result<Icon name="arrow" /></button>}
      </div>
    </div>
  );
}

export function QuestionList() {
  return (
    <div className="grid g2" style={{ gap: 14 }}>
      {QUESTIONS.map((q, k) => <div key={q} className="card row gap-16" style={{ padding: '18px 20px' }}><span className="h3" style={{ opacity: .5 }}>{String(k + 1).padStart(2, '0')}</span><span>{q}</span></div>)}
    </div>
  );
}

export { TextLink };

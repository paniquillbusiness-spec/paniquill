'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { call } from '@/lib/api';

const QS = [
  { key: 'concerns', q: 'What would you like support with?', options: ['Anxiety', 'Stress', 'Work', 'Sleep', 'Relationships', 'Grief'] },
  { key: 'languages', q: 'Which language feels most comfortable?', options: ['English', 'Hindi', 'Kannada', 'Telugu', 'Tamil'] },
  { key: 'time', q: 'When would you like to talk?', options: ['Mornings', 'Evenings', 'Weekends'], single: true }
];

export default function Matchmaker() {
  const [step, setStep] = useState(0);
  const [a, setA] = useState({ concerns: [], languages: [], time: '' });
  const [matches, setMatches] = useState([]);
  const listRef = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => call('/match', { method: 'POST', body: { concerns: a.concerns, languages: a.languages, time: a.time || undefined } }).then((d) => setMatches(d.matches)).catch(() => {}), 250);
    return () => clearTimeout(t);
  }, [a]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [step]);
  const toggle = (k, v, single) => setA((x) => ({ ...x, [k]: single ? v : x[k].includes(v) ? x[k].filter((y) => y !== v) : [...x[k], v] }));

  return (
    <div className="match-split">
      <div className="card match-chat">
        <div className="row between" style={{ flex: 'none' }}><span className="eyebrow">Question {Math.min(step + 1, 3)} of 3</span><span className="small muted">About 1 minute</span></div>
        <div className="match-qs stack gap-16" ref={listRef}>
          {QS.slice(0, step + 1).map((q) => (
            <div key={q.key} className="stack gap-12" style={{ animation: 'fadeIn .4s' }}>
              <div className="row gap-12" style={{ alignItems: 'flex-end' }}><span className="icon-circle" style={{ width: 30, height: 30, background: 'var(--plum)', color: 'var(--apricot)' }}><Icon name="sparkle" size={14} /></span><p style={{ background: 'var(--sand)', borderRadius: '18px 18px 18px 6px', padding: '12px 16px' }}>{q.q}</p></div>
              <div className="wrap-row" style={{ justifyContent: 'flex-end' }}>{q.options.map((o) => <button key={o} className="pill" aria-pressed={q.single ? a[q.key] === o : a[q.key].includes(o)} onClick={() => toggle(q.key, o, q.single)}>{o}</button>)}</div>
            </div>
          ))}
        </div>
        <div className="row between match-foot">
          <button className="btn btn-text" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>Back</button>
          {step < 2 ? <button className="btn btn-primary" onClick={() => setStep((s) => s + 1)}>Next<Icon name="arrow" /></button> : <a href="#matches" className="btn btn-primary">See my matches<Icon name="arrow" /></a>}
        </div>
      </div>
      <div className="stack gap-12" id="matches">
        <div className="row gap-12"><h2 className="h3">Your suggested matches</h2><span className="pill plum small">Updated as you answer</span></div>
        {matches.map(({ therapist: t, why }) => (
          <div key={t.slug} className="card row gap-20" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="photo" style={{ width: 84, aspectRatio: '1', borderRadius: 999, flex: 'none', background: 'var(--apricot)' }}>{t.photo && <Image src={t.photo} alt="" fill sizes="84px" style={{ objectFit: 'cover' }} />}</div>
            <div className="stack gap-4" style={{ flex: 1, minWidth: 180 }}>
              <b className="h4">{t.name} <span className="small muted" style={{ fontFamily: 'var(--sans)', fontWeight: 400 }}>{t.qualification}</span></b>
              <p className="eyebrow" style={{ fontSize: 11 }}>Why this match</p>
              {why.map((w) => <span key={w} className="small soft row gap-8"><Icon name="sparkle" size={12} />{w}</span>)}
            </div>
            <div className="stack gap-8"><Link href={`/therapy/${t.slug}#book`} className="btn btn-primary btn-sm">Free 15 min call</Link><Link href={`/therapy/${t.slug}`} className="link small">View profile <Icon name="arrow" /></Link></div>
          </div>
        ))}
        <div className="note" style={{ background: 'var(--plum)', color: 'var(--plum-text)' }}><Icon name="lock" /><p>Suggestions use only what you share here. Your answers are not saved, and the final choice is always yours. Not for emergencies.</p></div>
      </div>
    </div>
  );
}

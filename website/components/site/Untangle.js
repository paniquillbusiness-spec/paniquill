'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Icon from '@/components/shared/Icon';
import { Btn } from '@/components/shared/ui';
import s from './Untangle.module.css';

const THOUGHTS = ['what if they think I am weak', 'I can’t breathe', 'too much, all at once', 'everyone is watching', 'I am behind on everything', 'why can’t I just relax', 'what if it happens again', 'I’m fine. I’m fine.'];
// Positions from the design: left %, top % of the hero, tilt, size and colour (a = apricot).
const SCATTER = [[4.1, 20.3, 8, 30], [69.8, 15.4, -6, 33, 'a'], [17.1, 33.5, -9, 36], [63.6, 41.9, 6, 30, 'a'], [7.3, 52.7, -5, 33], [69.2, 58.1, 9, 36, 'a'], [39.7, 25.8, -3, 30], [46.7, 50, 11, 33, 'a']];

export default function Untangle() {
  const [state, setState] = useState('panic');
  const [phase, setPhase] = useState('in');
  const timers = useRef([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clear, []);

  // Notify Header when hero switches between dark (panic/breathe) and light (pages) backgrounds
  useEffect(() => {
    const theme = state === 'pages' ? 'light' : 'dark';
    document.documentElement.dataset.heroTheme = theme;
    window.dispatchEvent(new CustomEvent('pq-hero-theme', { detail: theme }));
    return () => {
      delete document.documentElement.dataset.heroTheme;
      window.dispatchEvent(new CustomEvent('pq-hero-theme', { detail: 'light' }));
    };
  }, [state]);

  const breathe = () => {
    clear(); setState('breathe'); setPhase('in');
    let t = 0;
    for (let i = 0; i < 2; i++) {
      timers.current.push(setTimeout(() => setPhase('in'), t)); t += 4000;
      timers.current.push(setTimeout(() => setPhase('out'), t)); t += 6000;
    }
    timers.current.push(setTimeout(() => setState('pages'), t));
  };

  return (
    <section className={`${s.hero} ${s[state]}`} aria-live="polite">
      <Image src="/img/cozy/heroMood.webp" alt="" fill priority sizes="100vw" className={s.mood} />
      <img src="/img/cozy/heroScribble.svg" alt="" className={s.scribble} aria-hidden="true" />
      <div className={s.orb} aria-hidden="true" />
      <div className={s.page} aria-hidden="true" />
      <ul className={s.thoughts} aria-hidden={state === 'pages'}>
        {THOUGHTS.map((t, i) => {
          const [x, y, r, f, c] = SCATTER[i];
          return <li key={t} className={c ? s.warm : ''} style={{ '--x': `${x}%`, '--y': `${y}%`, '--r': `${r}deg`, '--f': `${f}px`, '--n': f, '--i': i }}>{t}</li>;
        })}
      </ul>
      <div className={`wrap ${s.copy}`}>
        {state === 'panic' && (
          <div className={`${s.panicCopy} ${s.fade}`}>
            <p className="eyebrow">This is what panic sounds like</p>
            <h1 className="display">Loud. Tangled. Everywhere at once.</h1>
            <p className="body-l">You are not alone in it. Take a breath with us and watch what happens.</p>
            <div className={s.actions}>
              <Btn onClick={breathe} kind="dark" arrow={false}>Take a breath</Btn>
              <button className={s.skip} onClick={() => { clear(); setState('pages'); }}>Skip to calm</button>
            </div>
          </div>
        )}
        {state === 'breathe' && (
          <div className={`stack gap-12 center ${s.fade}`}>
            <p className="eyebrow">Breathe in for 4, out for 6</p>
            <p className="h2">{phase === 'in' ? 'Breathe in…' : 'And slowly out…'}</p>
            <p className="soft">Each thought is still here. It is just getting quieter.</p>
          </div>
        )}
        {state === 'pages' && (
          <div className={`stack gap-16 center ${s.fade}`}>
            <p className="eyebrow">Welcome to Paniquill</p>
            <h1 className="display">Turning panic into pages.</h1>
            <p className="body-l soft max-640">A 90 day guided journal, calm digital tools and qualified therapists, in one private place.</p>
            <div className="wrap-row" style={{ justifyContent: 'center', gap: 12 }}>
              <Btn href="/shop/journal">Shop the journal</Btn>
              <Btn href="/therapy/match" kind="secondary" arrow={false}>Book a free matching call</Btn>
            </div>
            <button className={`link ${s.replay}`} onClick={() => { clear(); setState('panic'); }}><Icon name="refresh" /> See the tangle again</button>
          </div>
        )}
      </div>
    </section>
  );
}

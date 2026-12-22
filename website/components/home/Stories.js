'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Icon from '@/components/shared/Icon';
import { call } from '@/lib/api';
import s from './Stories.module.css';

const DEFAULT_STORIES = [
  [
    'Writing three honest lines before bed stopped my 2 a.m. spiral within two weeks. The prompts feel gentle, never overwhelming.',
    'Ananya M.',
    'AM',
  ],
  [
    'Between the 90-day journal and Mood Mirror, I finally started noticing what triggers my afternoon anxiety instead of fighting it.',
    'Rohan K.',
    'RK',
  ],
  [
    'I gifted Care in a Box with the journal to my sister during exam season—she keeps the keepsake cards on her desk every day.',
    'Meera S.',
    'MS',
  ],
];

export default function Stories() {
  const [slides, setSlides] = useState(DEFAULT_STORIES);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [touchX, setTouchX] = useState(null);

  useEffect(() => {
    call('/reviews')
      .then((d) => {
        const list = (d?.reviews || []).filter((r) => r.text && r.text.trim().length > 8);
        if (list.length > 0) {
          setSlides(list.map((r) => [r.text.trim(), r.displayName || 'Verified Buyer', r.initials || 'PQ']));
          setI(0);
        }
      })
      .catch(() => {});
  }, []);

  const go = (d) => setI((cur) => (cur + d + slides.length) % slides.length);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setI((cur) => (cur + 1) % slides.length), 6500);
    return () => clearInterval(id);
  }, [slides.length, paused]);

  const current = slides[i] || DEFAULT_STORIES[0];

  return (
    <div
      className={s.slider}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => setTouchX(e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        if (touchX == null) return;
        const dx = (e.changedTouches[0]?.clientX ?? touchX) - touchX;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        setTouchX(null);
      }}
    >
      <div className={s.photo}>
        <Image src="/img/workshop1.webp" alt="A Paniquill community session" fill sizes="(max-width: 1024px) 100vw, 45vw" />
        <span><Icon name="users" />A Paniquill community session</span>
      </div>
      <div className={s.text} aria-live="polite">
        <svg className={s.mark} viewBox="0 0 28 20" aria-hidden="true"><path d="M0 20V11C0 4.6 3.4 1 9.6 0l1 2.6C7.2 3.6 5.6 5.7 5.6 9H11v11H0Zm17 0V11c0-6.4 3.4-10 9.6-11l1 2.6c-3.4 1-5 3.1-5 6.4H28v11H17Z" fill="currentColor" /></svg>
        <blockquote key={i}>{current[0]}</blockquote>
        <div className={s.who}><i>{current[2]}</i><div><b>{current[1]}</b><span>Verified buyer</span></div></div>
        <div className={s.nav}>
          <button onClick={() => go(-1)} aria-label="Previous story"><Icon name="back" /></button>
          <div className={s.dots}>{slides.map((_, k) => <button key={k} aria-label={`Story ${k + 1}`} aria-current={k === i} onClick={() => setI(k)} />)}</div>
          <button onClick={() => go(1)} aria-label="Next story"><Icon name="arrow" /></button>
        </div>
      </div>
    </div>
  );
}

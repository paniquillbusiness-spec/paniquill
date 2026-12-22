'use client';
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import s from './TherapyTabs.module.css';

const AREAS = [
  ['Anxiety', 'Racing thoughts, constant worry, a tight chest. Work with a therapist on grounding skills and gentle ways to quiet the noise.'],
  ['Depression', 'Low days that stretch into weeks. A therapist helps you find small steps back towards energy, rest and hope.'],
  ['Stress', 'Too much on your plate for too long. Learn to set limits, slow down and recover without guilt.'],
  ['PTSD and Trauma', 'Memories that still feel present. Trauma informed therapists move at your pace, with safety first.']
];

// Pick a specialty to switch the description, as in the design.
export default function TherapyTabs() {
  const [on, setOn] = useState(0);
  return (
    <div className={s.row}>
      <div className={s.tabs} role="tablist" aria-label="What we help with">
        {AREAS.map(([t], i) => (
          <button key={t} role="tab" aria-selected={on === i} className={on === i ? s.on : ''} onClick={() => setOn(i)} onMouseEnter={() => setOn(i)}>
            <small>{String(i + 1).padStart(2, '0')}</small><span>{t}</span><Icon name="arrow" />
          </button>
        ))}
        <Link href="/therapy/match" className={`btn btn-primary ${s.ctaDesk}`}>Match me with a therapist<Icon name="arrow" /></Link>
      </div>
      <div className={s.visualWrap}>
        <div className={s.visual}>
          <Image src="/img/cozy/therapyVisual.webp" alt="A therapist listening to a client" fill sizes="(max-width: 1024px) 100vw, 60vw" />
        </div>
        <div className={s.card} role="tabpanel" aria-live="polite" key={on}>
          <b>{AREAS[on][0]}</b>
          <p>{AREAS[on][1]}</p>
          <span><Icon name="clock" />First 15 minute matching call is free</span>
        </div>
        <Link href="/therapy/match" className={`btn btn-primary ${s.ctaMob}`}>Match me with a therapist<Icon name="arrow" /></Link>
      </div>
    </div>
  );
}

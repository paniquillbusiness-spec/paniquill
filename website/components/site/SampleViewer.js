'use client';
import { useState } from 'react';
import Image from 'next/image';
import Icon from '@/components/shared/Icon';

const SAMPLES = [
  { src: '/img/spread.webp', title: 'Day 12 · Grounding exercise' },
  { src: '/img/jpage.webp', title: 'Day 24 · Mindful reflection' },
  { src: '/img/reading.webp', title: 'Day 38 · Noticing triggers' },
  { src: '/img/cozy/journalSpread.webp', title: 'Day 52 · Gentle check-in' },
  { src: '/img/cozy/journalCover.webp', title: 'Hardbound · 175 GSM paper' },
  { src: '/img/boxJ.webp', title: 'Arrives in the Paniquill gift box' },
];

export default function SampleViewer() {
  const [i, setI] = useState(0);
  const go = (d) => setI((cur) => (cur + d + SAMPLES.length) % SAMPLES.length);
  const cur = SAMPLES[i];

  return (
    <div className="pages-viewer stack gap-16">
      <div className="pages-img">
        <Image
          key={cur.src}
          src={cur.src}
          alt={cur.title}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 60vw"
          style={{ objectFit: 'cover', animation: 'fadeIn .4s var(--ease)' }}
        />
      </div>

      <div className="row between" style={{ padding: '0 4px' }}>
        <button type="button" className="pv-btn" onClick={() => go(-1)} aria-label="Previous sample page">
          <Icon name="back" size={16} />
        </button>
        <div className="stack gap-4 center" aria-live="polite">
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--plum-text)', opacity: 0.72 }}>
            PAGE {i + 1} OF {SAMPLES.length}
          </span>
          <b style={{ fontSize: 14, fontWeight: 500, color: 'var(--ivory)' }}>{cur.title}</b>
        </div>
        <button type="button" className="pv-btn on" onClick={() => go(1)} aria-label="Next sample page">
          <Icon name="arrow" size={16} />
        </button>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 8 }} role="tablist" aria-label="Sample journal pages">
        {SAMPLES.map((p, k) => (
          <button
            key={p.src}
            type="button"
            role="tab"
            aria-selected={k === i}
            aria-label={`View ${p.title}`}
            onClick={() => setI(k)}
            style={{
              position: 'relative',
              aspectRatio: '4 / 3',
              borderRadius: 10,
              overflow: 'hidden',
              padding: 0,
              cursor: 'pointer',
              background: 'var(--plum-soft)',
              border: k === i ? '2px solid var(--apricot)' : '2px solid transparent',
              opacity: k === i ? 1 : 0.65,
              transition: 'opacity .2s, border-color .2s',
            }}
          >
            <Image src={p.src} alt="" fill sizes="120px" style={{ objectFit: 'cover' }} />
          </button>
        ))}
      </div>
    </div>
  );
}

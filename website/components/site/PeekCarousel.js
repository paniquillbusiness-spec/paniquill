'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Icon from '@/components/shared/Icon';

const PAGES = [['/img/spread.webp', 'The Mood Mosaic page'], ['/img/jpage.webp', 'A reflection page'], ['/img/reading.webp', 'Reading the journal'], ['/img/handPaw.webp', 'The paw print bookmark'], ['/img/cozy/journalSpread.webp', 'An open spread']];

// Sample pages you can scroll with the arrows or swipe, as in the design.
export default function PeekCarousel({ pages = PAGES }) {
  const track = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const sync = () => {
    const el = track.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  useEffect(() => {
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  const go = (d) => {
    const el = track.current;
    if (!el) return;
    const step = el.clientWidth < 640 ? el.clientWidth * 0.8 : el.clientWidth / 3 + 8;
    el.scrollBy({ left: d * step, behavior: 'smooth' });
  };

  return (
    <div className="wrap stack gap-48">
      <div className="head-row" style={{ marginBottom: 0 }}>
        <div className="stack gap-12"><p className="eyebrow">A peek inside</p><h2 className="h2">See it before it is <em className="it">yours.</em></h2></div>
        <div className="row gap-12">
          <button type="button" className={`peek-btn ${canPrev ? 'on' : ''}`} onClick={() => go(-1)} disabled={!canPrev} aria-label="Previous pages"><Icon name="back" /></button>
          <button type="button" className={`peek-btn ${canNext ? 'on' : ''}`} onClick={() => go(1)} disabled={!canNext} aria-label="Next pages"><Icon name="arrow" /></button>
        </div>
      </div>
      <div className="peek-track" ref={track} onScroll={sync}>{pages.map(([src, alt]) => <div key={src} className="peek-card"><Image src={src} alt={alt} fill sizes="(max-width: 640px) 80vw, 30vw" /></div>)}</div>
    </div>
  );
}

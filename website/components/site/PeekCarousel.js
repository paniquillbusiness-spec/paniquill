'use client';
import { useRef } from 'react';
import Image from 'next/image';
import Icon from '@/components/shared/Icon';

const PAGES = [['/img/spread.webp', 'The Mood Mosaic page'], ['/img/jpage.webp', 'A reflection page'], ['/img/reading.webp', 'Reading the journal'], ['/img/handPaw.webp', 'The paw print bookmark'], ['/img/cozy/journalSpread.webp', 'An open spread']];

// Sample pages you can scroll with the arrows, as in the design.
export default function PeekCarousel({ pages = PAGES }) {
  const track = useRef(null);
  const go = (d) => track.current?.scrollBy({ left: d * (track.current.clientWidth / 3 + 8), behavior: 'smooth' });
  return (
    <div className="wrap stack gap-48">
      <div className="head-row" style={{ marginBottom: 0 }}>
        <div className="stack gap-12"><p className="eyebrow">A peek inside</p><h2 className="h2">See it before it is <em className="it">yours.</em></h2></div>
        <div className="row gap-12">
          <button className="peek-btn" onClick={() => go(-1)} aria-label="Previous pages"><Icon name="back" /></button>
          <button className="peek-btn on" onClick={() => go(1)} aria-label="Next pages"><Icon name="arrow" /></button>
        </div>
      </div>
      <div className="peek-track" ref={track}>{pages.map(([src, alt]) => <div key={src} className="peek-card"><Image src={src} alt={alt} fill sizes="(max-width: 640px) 80vw, 30vw" /></div>)}</div>
    </div>
  );
}

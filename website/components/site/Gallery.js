'use client';
import { useState } from 'react';
import Image from 'next/image';

export default function Gallery({ images, name, badge }) {
  const [i, setI] = useState(0);
  return (
    <div className="stack gap-12">
      <div className="photo" style={{ aspectRatio: '6 / 5' }}>
        <Image key={images[i]} src={images[i]} alt={`${name}, photo ${i + 1}`} fill priority sizes="(max-width: 1024px) 100vw, 50vw" style={{ objectFit: 'cover', animation: 'fadeIn .5s' }} />
        {badge && <span className="pill" style={{ position: 'absolute', top: 16, left: 16 }}>{badge}</span>}
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10 }} role="tablist" aria-label="Product photos">
        {images.map((src, k) => (
          <button key={src} role="tab" aria-selected={k === i} onClick={() => setI(k)} className="photo" style={{ aspectRatio: '4 / 3', border: k === i ? '2px solid var(--navy)' : '2px solid transparent', padding: 0, cursor: 'pointer' }}>
            <Image src={src} alt="" fill sizes="160px" style={{ objectFit: 'cover' }} />
          </button>
        ))}
      </div>
    </div>
  );
}

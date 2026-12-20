'use client';
import { useEffect, useRef, useState } from 'react';

export default function Carousel({ cols = 3, label = 'Carousel', onProgress, children }) {
  const trackRef = useRef(null);
  const [count, setCount] = useState(0);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!trackRef.current) return;
    setCount(trackRef.current.children.length);
  }, [children]);

  const onScroll = () => {
    const el = trackRef.current;
    if (!el || !el.children[0]) return;
    const step = el.children[0].offsetWidth + 16;
    if (step <= 0) return;
    const raw = el.scrollLeft / step;
    if (onProgress) onProgress(raw);
    setIndex(Math.min(count - 1, Math.max(0, Math.round(raw))));
  };

  const go = (i) => {
    const el = trackRef.current;
    if (!el || !el.children[0]) return;
    const step = el.children[0].offsetWidth + 16;
    el.scrollTo({ left: i * step, behavior: 'smooth' });
    setIndex(i);
    if (onProgress) onProgress(i);
  };

  return (
    <div className="pq-carousel w-full">
      <div
        className="pq-track flex gap-4 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        ref={trackRef}
        tabIndex={0}
        role="group"
        aria-label={label}
        onScroll={onScroll}
        style={{ '--cols': cols }}
      >
        {children}
      </div>

      {count > 1 && (
        <div className="flex items-center gap-2 mt-4" role="tablist" aria-label={`${label} pages`}>
          {Array.from({ length: count }, (_, d) => {
            const active = d === index;
            return (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Go to item ${d + 1}`}
                onClick={() => go(d)}
                className={`h-[7px] rounded-full border-0 p-0 cursor-pointer transition-all duration-300 ease-out ${
                  active ? 'w-[22px] bg-[#003366]' : 'w-[7px] bg-[#E6CFC2] hover:bg-[#003366]/45'
                }`}
              />
            );
          })}
        </div>
      )}

      <style jsx>{`
        .pq-track > :global(*) {
          scroll-snap-align: start;
          flex: 0 0 82%;
        }
        @media (min-width: 640px) {
          .pq-track > :global(*) {
            flex: 0 0 46%;
          }
        }
        .pq-track:focus-visible {
          outline-offset: 6px;
        }
      `}</style>
    </div>
  );
}

'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/shared/Icon';
import { CircleLoader } from '@/components/shared/ui';

const SUGGESTIONS = ['Anxiety Journal', 'Care in a Box', 'Anxiety Meter', 'Therapy', 'Overthinking'];
const RECENTS_KEY = 'pq_recent_searches';

export default function SearchModal({ open, onClose }) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState([]);
  const [busy, setBusy] = useState(false);
  const [recents, setRecents] = useState([]);
  const inputRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    try {
      setRecents(JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]').slice(0, 5));
    } catch {
      setRecents([]);
    }
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setHits([]);
      setBusy(false);
      return;
    }

    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setBusy(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}&v=2`, {
          signal: ctrl.signal,
        });
        const data = await res.json().catch(() => ({}));
        setHits(Array.isArray(data) ? data : data.hits || []);
      } catch (e) {
        if (e.name !== 'AbortError') setHits([]);
      } finally {
        setBusy(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, open]);

  if (!open) return null;

  function go(url, label) {
    const term = (label || query).trim();
    if (term.length >= 2) {
      try {
        const next = [term, ...recents.filter((x) => x !== term)].slice(0, 5);
        localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
      } catch {}
    }
    onClose();
    router.push(url);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search Paniquill"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        background: 'rgba(36, 23, 43, 0.45)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: 'min(12vh, 96px) 16px 24px',
        animation: 'fadeIn 0.16s ease-out',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 620,
          background: 'var(--paper)',
          border: '1px solid var(--line)',
          borderRadius: 'var(--r)',
          boxShadow: '0 24px 64px rgba(14, 42, 71, 0.2)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '14px 18px',
            borderBottom: '1px solid var(--line)',
            background: 'var(--ivory)',
          }}
        >
          <Icon name="search" size={18} />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search journals, therapists, articles, or calm tools…"
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              outline: 'none',
              fontSize: 16,
              fontFamily: 'var(--sans)',
              color: 'var(--ink)',
            }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            style={{
              width: 32,
              height: 32,
              borderRadius: 999,
              border: '1px solid var(--line)',
              background: 'var(--paper)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'var(--ink)',
            }}
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div style={{ padding: '16px 18px', maxHeight: '62vh', overflowY: 'auto' }}>
          {busy && <CircleLoader size={20} inline label="Searching Paniquill…" />}

          {!busy && query.trim().length >= 2 && hits.length === 0 && (
            <p className="small soft">No matches for &ldquo;{query.trim()}&rdquo;. Try &ldquo;journal&rdquo; or &ldquo;therapy&rdquo;.</p>
          )}

          {!busy && hits.length > 0 && (
            <div className="stack gap-8">
              {hits.map((h) => (
                <button
                  key={`${h.type}-${h.url}`}
                  type="button"
                  onClick={() => go(h.url, h.title)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 14,
                    border: '1px solid var(--line)',
                    background: 'var(--ivory)',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                      <span
                        className="pill"
                        style={{ padding: '2px 8px', fontSize: 11, background: 'var(--sand)', border: 'none' }}
                      >
                        {h.type}
                      </span>
                      <b style={{ fontFamily: 'var(--serif)', fontSize: 20, fontWeight: 600, color: 'var(--ink)' }}>
                        {h.title}
                      </b>
                    </div>
                    {h.subtitle && (
                      <p className="small soft" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {h.subtitle}
                      </p>
                    )}
                  </div>
                  <Icon name="arrow" size={16} />
                </button>
              ))}
            </div>
          )}

          {query.trim().length < 2 && (
            <div className="stack gap-16">
              {recents.length > 0 && (
                <div className="stack gap-8">
                  <span className="eyebrow" style={{ fontSize: 11 }}>Recent searches</span>
                  <div className="wrap-row" style={{ gap: 8 }}>
                    {recents.map((r) => (
                      <button key={r} type="button" className="pill" onClick={() => setQuery(r)}>
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="stack gap-8">
                <span className="eyebrow" style={{ fontSize: 11 }}>Popular searches</span>
                <div className="wrap-row" style={{ gap: 8 }}>
                  {SUGGESTIONS.map((s) => (
                    <button key={s} type="button" className="pill" onClick={() => setQuery(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

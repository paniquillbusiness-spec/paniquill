'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Icon from './Icon';
import { rupees } from '@/lib/api';

export default function TherapistCard({ t }) {
  const [showAllExp, setShowAllExp] = useState(false);
  const initials = (t.name || 'PQ')
    .split(/\s+/)
    .filter(Boolean)
    .map((x) => x[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const specs = Array.isArray(t.specialities) ? t.specialities.filter(Boolean) : [];
  const visibleSpecs = specs.slice(0, 2);
  const extraCount = Math.max(0, specs.length - 2);
  const hasMeta = Boolean(t.sessionMinutes || t.sessionMode);
  const showFee = Boolean(t.showPrice && t.price);

  return (
    <div className="tcard" style={{ position: 'relative' }}>
      <Link href={`/therapy/${t.slug}`} className="tcard-img" aria-label={`${t.name}, view profile`}>
        {t.photo ? (
          <Image src={t.photo} alt={t.name} fill sizes="(max-width: 640px) 100vw, 25vw" />
        ) : (
          <span className="tcard-initials">
            <b>{initials}</b>
          </span>
        )}
      </Link>
      <div className="tcard-body">
        <h3>{t.name}</h3>
        {t.qualification && <p className="small muted">{t.qualification}</p>}

        {specs.length > 0 && (
          <div className="tcard-chips">
            {visibleSpecs.map((x) => (
              <span key={x}>{x}</span>
            ))}
            {extraCount > 0 && (
              <button
                type="button"
                className="tcard-more-btn"
                onClick={(e) => {
                  e.preventDefault();
                  setShowAllExp(true);
                }}
              >
                +{extraCount} · View all
              </button>
            )}
          </div>
        )}

        {hasMeta && (
          <div className="tcard-meta">
            {t.sessionMinutes && (
              <span>
                <Icon name="clock" />
                {t.sessionMinutes} min
              </span>
            )}
            {t.sessionMode && (
              <span>
                <Icon name="users" />
                {t.sessionMode}
              </span>
            )}
          </div>
        )}

        {showFee && <b className="tcard-fee">{rupees(t.price)} per session</b>}

        <div className="tcard-actions">
          <Link href={`/therapy/${t.slug}#book`} className="btn btn-primary btn-block btn-sm">
            {t.discoveryEnabled === false ? 'View profile & book' : 'Book free 15m call'}
            <Icon name="arrow" />
          </Link>
          <Link href={`/therapy/${t.slug}`} className="link small">
            View profile <Icon name="arrow" size={14} />
          </Link>
        </div>
      </div>

      {showAllExp && (
        <div className="tcard-exp-pop" role="dialog" aria-label={`All expertise for ${t.name}`}>
          <div className="tcard-exp-head">
            <strong>{t.name} — Expertise ({specs.length})</strong>
            <button
              type="button"
              className="tcard-exp-close"
              onClick={() => setShowAllExp(false)}
              aria-label="Close expertise list"
            >
              ×
            </button>
          </div>
          <div className="tcard-exp-list">
            {specs.map((x) => (
              <span key={x}>{x}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

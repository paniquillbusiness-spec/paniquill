'use client';
import { useState } from 'react';
import Icon from '@/components/shared/Icon';

/**
 * Smooth single-open FAQ accordion with CSS Grid height + opacity animation
 * on both open and close, matching Paniquill's exact FAQ visual design.
 */
export default function FaqAccordion({ items = [], defaultOpen = 0, variant = 'home' }) {
  const [openIdx, setOpenIdx] = useState(defaultOpen);
  const toggle = (i) => setOpenIdx((cur) => (cur === i ? -1 : i));

  return (
    <div style={{ flex: 1, width: '100%' }}>
      {items.map(([q, a], i) => {
        const isOpen = openIdx === i;
        return (
          <div
            key={q}
            style={{
              borderBottom: '1px solid var(--line)',
              padding: variant === 'home' ? '24px 0' : '20px 0',
            }}
          >
            <button
              type="button"
              onClick={() => toggle(i)}
              aria-expanded={isOpen}
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 24,
                background: 'none',
                border: 'none',
                padding: 0,
                textAlign: 'left',
                cursor: 'pointer',
                font: variant === 'home' ? '500 26px/1.25 var(--serif)' : '600 24px/1.2 var(--serif)',
                color: 'var(--ink)',
              }}
            >
              <span>{q}</span>
              <span
                aria-hidden="true"
                style={{
                  width: 40,
                  height: 40,
                  flex: 'none',
                  borderRadius: 999,
                  border: `1px solid ${isOpen ? 'var(--apricot)' : 'var(--line)'}`,
                  background: isOpen ? 'var(--apricot)' : 'var(--paper)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--ink)',
                  transition: 'background 0.28s ease, border-color 0.28s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
                  transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                }}
              >
                <Icon name={isOpen ? 'minus' : 'plus'} size={18} />
              </span>
            </button>

            <div
              style={{
                display: 'grid',
                gridTemplateRows: isOpen ? '1fr' : '0fr',
                opacity: isOpen ? 1 : 0,
                transition:
                  'grid-template-rows 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease',
              }}
            >
              <div style={{ overflow: 'hidden' }}>
                <p
                  style={{
                    marginTop: 12,
                    marginBottom: 0,
                    fontSize: 16,
                    lineHeight: 1.65,
                    color: 'var(--ink-soft)',
                    paddingRight: 48,
                  }}
                >
                  {a}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

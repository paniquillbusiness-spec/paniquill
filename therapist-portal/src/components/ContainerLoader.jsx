'use client';

export default function ContainerLoader({ label = 'Loading…', compact = false }) {
  return (
    <div className={`pq-loader ${compact ? 'pq-loader--compact' : ''}`} role="status" aria-live="polite">
      <span className="pq-spinner" aria-hidden="true" />
      {label && <span className="pq-loader-label">{label}</span>}

      <style jsx>{`
        .pq-loader {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 36px 16px;
          width: 100%;
          min-height: 120px;
          color: var(--muted, #64748b);
        }
        .pq-loader--compact {
          flex-direction: row;
          padding: 12px 8px;
          min-height: 0;
          gap: 8px;
        }
        .pq-spinner {
          width: 26px;
          height: 26px;
          border-radius: 50%;
          border: 2.5px solid rgba(18, 38, 64, 0.14);
          border-top-color: var(--ink, #122640);
          animation: pqSpin 0.7s linear infinite;
          flex-shrink: 0;
        }
        .pq-loader--compact .pq-spinner {
          width: 18px;
          height: 18px;
          border-width: 2px;
        }
        .pq-loader-label {
          font-size: 0.84rem;
          font-weight: 500;
          color: var(--muted, #64748b);
        }
        @keyframes pqSpin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

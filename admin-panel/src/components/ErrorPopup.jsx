'use client';
import { useEffect, useRef, useState } from 'react';

const ERR_SELECTOR = '[role="alert"], .alert-error, .notice--warn';

function extractErrorText(node) {
  if (!node || node.nodeType !== 1) return '';
  if (node.closest?.('[data-pq-error-popup]')) return '';
  const target = node.matches?.(ERR_SELECTOR) ? node : node.querySelector?.(ERR_SELECTOR);
  if (!target || target.closest?.('[data-pq-error-popup]')) return '';
  // Ignore button text like "Dismiss" / "Retry" inside alert banners
  const clone = target.cloneNode(true);
  clone.querySelectorAll('button').forEach((b) => b.remove());
  return (clone.textContent || '').replace(/\s+/g, ' ').trim();
}

export default function ErrorPopup() {
  const [message, setMessage] = useState('');
  const lastRef = useRef({ text: '', time: 0 });

  const openPopup = (raw) => {
    const text = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    const now = Date.now();
    // Deduplicate identical error fired by both parseApiError and inline alert render
    if (lastRef.current.text === text && now - lastRef.current.time < 1500) return;
    lastRef.current = { text, time: now };
    setMessage(text);
  };

  useEffect(() => {
    const onCustom = (e) => openPopup(e?.detail?.message);
    window.addEventListener('pq-admin-error', onCustom);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'childList') {
          for (const added of m.addedNodes) {
            const text = extractErrorText(added);
            if (text) { openPopup(text); return; }
          }
        } else if (m.type === 'characterData') {
          const parent = m.target?.parentElement;
          const alertEl = parent?.closest?.(ERR_SELECTOR);
          if (alertEl) {
            const text = extractErrorText(alertEl);
            if (text) { openPopup(text); return; }
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });

    const onKey = (e) => { if (e.key === 'Escape') setMessage(''); };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('pq-admin-error', onCustom);
      window.removeEventListener('keydown', onKey);
      observer.disconnect();
    };
  }, []);

  if (!message) return null;

  return (
    <div
      className="pq-err-overlay"
      data-pq-error-popup="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pq-err-title"
      onClick={() => setMessage('')}
    >
      <div className="pq-err-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pq-err-head">
          <div className="pq-err-title-wrap">
            <span className="pq-err-icon" aria-hidden="true">!</span>
            <h3 id="pq-err-title">Action could not be completed</h3>
          </div>
          <button type="button" className="pq-err-close" onClick={() => setMessage('')} aria-label="Close error popup">
            ×
          </button>
        </div>
        <p className="pq-err-msg">{message}</p>
        <div className="pq-err-foot">
          <button type="button" className="pq-err-btn" onClick={() => setMessage('')}>
            OK
          </button>
        </div>
      </div>

      <style jsx>{`
        .pq-err-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;
          background: rgba(0, 24, 51, 0.42);
          backdrop-filter: blur(2px);
          display: grid;
          place-items: center;
          padding: 20px;
        }
        .pq-err-modal {
          width: min(460px, 100%);
          background: #ffffff;
          border: 1px solid #f2c4be;
          border-top: 4px solid #c0392b;
          border-radius: 16px;
          padding: 20px 22px 18px;
          box-shadow: 0 24px 60px rgba(0, 30, 66, 0.22);
          animation: pqPopIn 0.16s ease-out;
        }
        .pq-err-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 10px;
        }
        .pq-err-title-wrap {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .pq-err-icon {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: #fdecea;
          color: #b42318;
          font-weight: 700;
          font-size: 0.95rem;
          display: grid;
          place-items: center;
          flex-shrink: 0;
        }
        .pq-err-head h3 {
          margin: 0;
          font-size: 0.96rem;
          font-weight: 600;
          color: #003366;
        }
        .pq-err-close {
          border: 0;
          background: transparent;
          color: #6b7280;
          font-size: 1.35rem;
          line-height: 1;
          padding: 2px 6px;
          cursor: pointer;
          border-radius: 8px;
        }
        .pq-err-close:hover {
          background: #f5ece5;
          color: #003366;
        }
        .pq-err-msg {
          margin: 0 0 18px;
          font-size: 0.88rem;
          line-height: 1.55;
          color: #3a302b;
          background: #fdf6f5;
          border: 1px solid #f7dcd8;
          border-radius: 10px;
          padding: 12px 14px;
          word-break: break-word;
        }
        .pq-err-foot {
          display: flex;
          justify-content: flex-end;
        }
        .pq-err-btn {
          border: 0;
          background: #003366;
          color: #ffffff;
          font-size: 0.84rem;
          font-weight: 600;
          padding: 8px 22px;
          border-radius: 10px;
          cursor: pointer;
        }
        .pq-err-btn:hover {
          background: #00264d;
        }
        @keyframes pqPopIn {
          from { opacity: 0; transform: translateY(-6px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
    </div>
  );
}

'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';

function isSearchOrFilterControl(el) {
  if (!el || el.nodeType !== 1) return true;
  if (el.closest('[data-no-dirty], [role="search"], .dt-controls, .dt-search, .dt-filters, .dt-toolbar, .cmd-modal, .unsaved-modal-backdrop')) {
    return true;
  }
  const type = (el.getAttribute('type') || '').toLowerCase();
  if (type === 'search') return true;
  const placeholder = (el.getAttribute('placeholder') || '').trim().toLowerCase();
  const ariaLabel = (el.getAttribute('aria-label') || '').trim().toLowerCase();
  if (placeholder.startsWith('search') || placeholder.startsWith('filter')) return true;
  if (ariaLabel.startsWith('search') || ariaLabel.startsWith('filter')) return true;
  // Ignore standalone table filter <select> outside a <form> or editor card
  if (el.tagName === 'SELECT' && !el.closest('form, .prof-card, .card--white, .modal, .drawer, .editor')) {
    return true;
  }
  return false;
}

function isSaveButton(btn) {
  if (!btn || btn.disabled) return false;
  if (btn.closest('.unsaved-modal-backdrop')) return false;
  if ((btn.getAttribute('type') || '').toLowerCase() === 'submit') return true;
  const txt = (btn.textContent || '').trim();
  return /^(save|update|create|publish|apply)\b/i.test(txt);
}

function isBackOrCancelButton(btn) {
  if (!btn || btn.disabled) return false;
  if (btn.closest('.unsaved-modal-backdrop')) return false;
  if (btn.classList.contains('back')) return true;
  const txt = (btn.textContent || '').trim();
  if (/^(←\s*)?back\b/i.test(txt)) return true;
  if (/^cancel$/i.test(txt)) return true;
  return false;
}

function findSaveAction(dirtyForm, mainEl) {
  if (dirtyForm && dirtyForm.isConnected) {
    return {
      label: 'Save & continue',
      run: () => {
        if (typeof dirtyForm.requestSubmit === 'function') dirtyForm.requestSubmit();
        else dirtyForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      },
      canValidate: () => (typeof dirtyForm.checkValidity === 'function' ? dirtyForm.checkValidity() : true),
    };
  }
  const scope = mainEl || document.querySelector('main');
  if (!scope) return null;
  const buttons = Array.from(scope.querySelectorAll('button'));
  const saveBtn = buttons.find((b) => isSaveButton(b) && b.offsetParent !== null);
  if (!saveBtn) return null;
  return {
    label: 'Save & continue',
    run: () => saveBtn.click(),
    canValidate: () => true,
  };
}

export default function UnsavedChangesGuard({ containerSelector = 'main' }) {
  const pathname = usePathname();
  const router = useRouter();

  const [dirty, setDirty] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [canSave, setCanSave] = useState(false);

  const dirtyRef = useRef(false);
  const dirtyFormRef = useRef(null);
  const dirtyTargetRef = useRef(null);
  const pendingActionRef = useRef(null);
  const bypassRef = useRef(false);
  const historyGuardPushedRef = useRef(false);

  const clearDirty = useCallback(() => {
    dirtyRef.current = false;
    dirtyFormRef.current = null;
    dirtyTargetRef.current = null;
    setDirty(false);
    setModalOpen(false);
  }, []);

  const markDirty = useCallback((target) => {
    if (bypassRef.current) return;
    dirtyTargetRef.current = target || null;
    dirtyFormRef.current = target?.closest?.('form') || dirtyFormRef.current;
    if (!dirtyRef.current) {
      dirtyRef.current = true;
      setDirty(true);
      if (!historyGuardPushedRef.current && typeof window !== 'undefined') {
        try {
          window.history.pushState({ pqUnsavedGuard: true, path: window.location.pathname }, '');
          historyGuardPushedRef.current = true;
        } catch { /* ignore */ }
      }
    }
  }, []);

  // Reset on route change
  useEffect(() => {
    historyGuardPushedRef.current = false;
    pendingActionRef.current = null;
    clearDirty();
  }, [pathname, clearDirty]);

  // Auto-clear if the edited form/control unmounts (e.g., modal/editor closed after save)
  useEffect(() => {
    if (!dirty) return;
    const timer = setInterval(() => {
      const form = dirtyFormRef.current;
      const target = dirtyTargetRef.current;
      if (form && !form.isConnected) {
        clearDirty();
      } else if (!form && target && !target.isConnected) {
        clearDirty();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [dirty, clearDirty]);

  // Listen for user edits inside <main> and saves/submits
  useEffect(() => {
    const getMain = () => document.querySelector(containerSelector) || document.querySelector('main');

    const onInputOrChange = (e) => {
      const main = getMain();
      const target = e.target;
      if (!main || !target || !main.contains(target)) return;
      const tag = target.tagName;
      const isEditable = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
      if (!isEditable || isSearchOrFilterControl(target)) return;
      markDirty(target);
    };

    const onSubmit = (e) => {
      const main = getMain();
      if (!main || !main.contains(e.target)) return;
      clearDirty();
    };

    const onClickCapture = (e) => {
      if (bypassRef.current) return;
      const target = e.target;
      if (!target || target.nodeType !== 1) return;
      if (target.closest('.unsaved-modal-backdrop')) return;

      const main = getMain();

      // Detect therapist/admin toggle switches & slot pills inside <main>
      const toggleBtn = target.closest('button[role="switch"], button.slot-pill');
      if (toggleBtn && main && main.contains(toggleBtn)) {
        markDirty(toggleBtn);
        return;
      }

      // Clicking a Save/Update/Create button clears dirty state
      const clickedBtn = target.closest('button');
      if (clickedBtn && main && main.contains(clickedBtn) && isSaveButton(clickedBtn)) {
        clearDirty();
        return;
      }

      if (!dirtyRef.current) return;

      // 1. Intercept internal navigation links (<a href="/...">)
      const anchor = target.closest('a[href]');
      if (anchor) {
        if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;
        const href = anchor.getAttribute('href') || '';
        if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
        let destUrl;
        try {
          destUrl = new URL(anchor.href, window.location.href);
        } catch {
          return;
        }
        if (destUrl.origin === window.location.origin && destUrl.pathname === window.location.pathname && destUrl.search === window.location.search) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        const saveAction = findSaveAction(dirtyFormRef.current, main);
        setCanSave(Boolean(saveAction));
        pendingActionRef.current = {
          type: 'navigate',
          run: () => {
            if (destUrl.origin === window.location.origin) {
              router.push(destUrl.pathname + destUrl.search + destUrl.hash);
            } else {
              window.location.href = destUrl.href;
            }
          },
        };
        setModalOpen(true);
        return;
      }

      // 2. Intercept in-page "← Back" / "Cancel" buttons while editing
      if (clickedBtn && main && main.contains(clickedBtn) && isBackOrCancelButton(clickedBtn)) {
        e.preventDefault();
        e.stopPropagation();
        const saveAction = findSaveAction(dirtyFormRef.current, main);
        setCanSave(Boolean(saveAction));
        pendingActionRef.current = {
          type: 'button',
          run: () => {
            bypassRef.current = true;
            try { clickedBtn.click(); } finally { setTimeout(() => { bypassRef.current = false; }, 120); }
          },
        };
        setModalOpen(true);
      }
    };

    // 3. Intercept browser Back / Forward button
    const onPopState = () => {
      if (bypassRef.current || !dirtyRef.current) return;
      historyGuardPushedRef.current = false;
      const saveAction = findSaveAction(dirtyFormRef.current, getMain());
      setCanSave(Boolean(saveAction));
      pendingActionRef.current = {
        type: 'history-back',
        run: () => {
          bypassRef.current = true;
          window.history.back();
          setTimeout(() => { bypassRef.current = false; }, 200);
        },
      };
      setModalOpen(true);
    };

    // 4. Intercept browser tab close / reload
    const onBeforeUnload = (e) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };

    document.addEventListener('input', onInputOrChange, true);
    document.addEventListener('change', onInputOrChange, true);
    document.addEventListener('submit', onSubmit, true);
    document.addEventListener('click', onClickCapture, true);
    window.addEventListener('popstate', onPopState);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      document.removeEventListener('input', onInputOrChange, true);
      document.removeEventListener('change', onInputOrChange, true);
      document.removeEventListener('submit', onSubmit, true);
      document.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [containerSelector, markDirty, clearDirty, router]);

  // Escape closes modal (keeps editing)
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') handleStay();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleStay = () => {
    setModalOpen(false);
    // Re-arm history guard if we arrived here from browser Back
    if (pendingActionRef.current?.type === 'history-back' && !historyGuardPushedRef.current) {
      try {
        window.history.pushState({ pqUnsavedGuard: true, path: window.location.pathname }, '');
        historyGuardPushedRef.current = true;
      } catch { /* ignore */ }
    }
    pendingActionRef.current = null;
  };

  const handleDiscard = () => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    clearDirty();
    if (action?.run) action.run();
  };

  const handleSaveAndContinue = () => {
    const main = document.querySelector(containerSelector) || document.querySelector('main');
    const saveAction = findSaveAction(dirtyFormRef.current, main);
    const pending = pendingActionRef.current;
    setModalOpen(false);
    if (!saveAction) return;

    if (!saveAction.canValidate()) {
      // Let browser display validation messages on the form
      saveAction.run();
      pendingActionRef.current = null;
      return;
    }

    bypassRef.current = true;
    saveAction.run();
    clearDirty();
    setTimeout(() => {
      bypassRef.current = false;
      // Navigate only if leaving the page (for in-page Back/Cancel, Save already closes/persists the form)
      if (pending?.type === 'navigate' || pending?.type === 'history-back') {
        pending.run();
      }
      pendingActionRef.current = null;
    }, 350);
  };

  return (
    <>
      {dirty && !modalOpen && (
        <div className="unsaved-pill" role="status" aria-live="polite">
          <span className="unsaved-dot" aria-hidden="true" />
          <span>Unsaved changes</span>
        </div>
      )}

      {modalOpen && (
        <div className="unsaved-modal-backdrop" onClick={handleStay}>
          <div
            className="unsaved-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="unsaved-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="unsaved-icon" aria-hidden="true">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <h3 id="unsaved-modal-title" className="unsaved-title">You have unsaved changes</h3>
            <p className="unsaved-desc">
              If you leave now, your recent edits on this page won&apos;t be saved. Would you like to save before leaving?
            </p>
            <div className="unsaved-actions">
              <button type="button" className="u-btn u-btn--ghost" onClick={handleStay}>
                Keep editing
              </button>
              <button type="button" className="u-btn u-btn--danger" onClick={handleDiscard}>
                Discard &amp; leave
              </button>
              {canSave && (
                <button type="button" className="u-btn u-btn--primary" onClick={handleSaveAndContinue}>
                  Save changes
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .unsaved-pill {
          position: fixed;
          right: 22px;
          bottom: 22px;
          z-index: 140;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 14px;
          border-radius: 999px;
          background: var(--plum, #24172b);
          color: var(--ivory, #faf6f0);
          font-size: 0.78rem;
          font-weight: 500;
          box-shadow: 0 10px 28px rgba(36, 23, 43, 0.22);
          pointer-events: none;
        }
        .unsaved-dot {
          width: 8px;
          height: 8px;
          border-radius: 999px;
          background: var(--apricot, #f2ce9e);
        }
        .unsaved-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1200;
          background: rgba(36, 23, 43, 0.48);
          backdrop-filter: blur(4px);
          display: grid;
          place-items: center;
          padding: 20px;
          animation: uFadeIn 0.16s ease-out;
        }
        .unsaved-modal {
          width: 100%;
          max-width: 450px;
          background: var(--paper, #fffcf7);
          border: 1px solid var(--border, #e8dfd4);
          border-radius: 22px;
          padding: 28px 26px 24px;
          box-shadow: 0 24px 60px rgba(36, 23, 43, 0.24);
          display: flex;
          flex-direction: column;
          gap: 12px;
          animation: uSlideUp 0.18s ease-out;
        }
        .unsaved-icon {
          width: 46px;
          height: 46px;
          border-radius: 14px;
          background: var(--apricot, #f2ce9e);
          color: var(--plum, #24172b);
          display: grid;
          place-items: center;
        }
        .unsaved-title {
          margin: 4px 0 0;
          font-family: var(--font-head, Georgia, serif);
          font-size: 1.55rem;
          font-weight: 500;
          color: var(--ink, #1f1724);
          line-height: 1.15;
        }
        .unsaved-desc {
          margin: 0;
          font-size: 0.9rem;
          line-height: 1.5;
          color: var(--muted, #6a5f6f);
        }
        .unsaved-actions {
          display: flex;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: 10px;
        }
        .u-btn {
          border-radius: 12px;
          padding: 10px 16px;
          font-size: 0.86rem;
          font-weight: 600;
          cursor: pointer;
          border: 1px solid transparent;
          transition: transform 0.12s ease, background 0.14s ease, border-color 0.14s ease;
          font-family: inherit;
        }
        .u-btn:active { transform: scale(0.98); }
        .u-btn--ghost {
          background: transparent;
          border-color: var(--border, #e2d8cc);
          color: var(--ink, #1f1724);
        }
        .u-btn--ghost:hover { background: var(--canvas, #faf6f0); }
        .u-btn--danger {
          background: #fdecea;
          border-color: #f3c6c0;
          color: #a62b21;
        }
        .u-btn--danger:hover { background: #fbdcd8; }
        .u-btn--primary {
          background: var(--plum, #24172b);
          color: var(--ivory, #faf6f0);
        }
        .u-btn--primary:hover { opacity: 0.92; }

        @keyframes uFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes uSlideUp {
          from { opacity: 0; transform: translateY(10px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @media (max-width: 767px) {
          .unsaved-pill { bottom: 76px; right: 14px; }
        }
        @media (max-width: 520px) {
          .unsaved-modal { padding: 22px 18px 20px; border-radius: 18px; }
          .unsaved-actions { flex-direction: column-reverse; }
          .u-btn { width: 100%; text-align: center; }
        }
      `}</style>
    </>
  );
}

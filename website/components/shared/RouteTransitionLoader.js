'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import PaniquillLoader from './PaniquillLoader';

/**
 * Global client-side route transition loader.
 * Shows the centered Paniquill liquid logo loader whenever a client-side navigation
 * takes longer than 220ms, with a safety timeout so it can never get stuck.
 */
export default function RouteTransitionLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams ? searchParams.toString() : '';
  const [visible, setVisible] = useState(false);

  const showTimerRef = useRef(null);
  const safetyTimerRef = useRef(null);

  const clearTimers = () => {
    clearTimeout(showTimerRef.current);
    clearTimeout(safetyTimerRef.current);
  };

  useEffect(() => {
    clearTimers();
    setVisible(false);
  }, [pathname, searchKey]);

  useEffect(() => {
    const onDocumentClick = (e) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const anchor = e.target?.closest?.('a[href]');
      if (!anchor) return;
      if (anchor.hasAttribute('download')) return;
      const target = anchor.getAttribute('target');
      if (target && target !== '_self') return;

      const rawHref = anchor.getAttribute('href');
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
        return;
      }

      let dest;
      try {
        dest = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (dest.origin !== window.location.origin) return;

      const currentPath = `${window.location.pathname}${window.location.search}`;
      const nextPath = `${dest.pathname}${dest.search}`;
      if (currentPath === nextPath) return;

      clearTimers();
      showTimerRef.current = setTimeout(() => setVisible(true), 220);
      safetyTimerRef.current = setTimeout(() => setVisible(false), 8000);
    };

    const onPopState = () => {
      clearTimers();
      setVisible(false);
    };

    document.addEventListener('click', onDocumentClick, false);
    window.addEventListener('popstate', onPopState);
    return () => {
      clearTimers();
      document.removeEventListener('click', onDocumentClick, false);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(250, 246, 240, 0.92)',
        backdropFilter: 'blur(4px)',
      }}
    >
      <PaniquillLoader variant="inline" surface="light" size={124} delayMs={0} label="Preparing your calm space…" />
    </div>
  );
}

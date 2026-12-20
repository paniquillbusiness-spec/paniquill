'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import PaniquillLoader from './PaniquillLoader';

/**
 * Global client-side route transition loader.
 * In Next.js App Router, loading.jsx only shows for async Server Components;
 * this catches slow client-route navigations (> 90ms) and displays the full-screen
 * centered PaniquillLoader until the destination route finishes mounting.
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

  // Hide immediately when the route completes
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
      // Only show if navigation genuinely stalls (> 300ms) so fast transitions stay loader-free
      showTimerRef.current = setTimeout(() => {
        setVisible(true);
      }, 300);

      // Safety auto-clear so a cancelled navigation can never lock the screen
      safetyTimerRef.current = setTimeout(() => {
        setVisible(false);
      }, 8000);
    };

    const onPopState = () => {
      clearTimers();
      setVisible(false);
    };

    // Use bubble phase (false) so e.defaultPrevented reflects React onClick preventDefault() calls
    document.addEventListener('click', onDocumentClick, false);
    window.addEventListener('popstate', onPopState);
    return () => {
      clearTimers();
      document.removeEventListener('click', onDocumentClick, false);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="pq-route-loader"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="fixed top-[68px] left-0 right-0 bottom-0 z-40 flex items-center justify-center bg-white/95 backdrop-blur-sm"
        >
          <PaniquillLoader
            variant="section"
            surface="light"
            delayMs={0}
            label="Preparing your calm space…"
            className="!min-h-0 h-full !bg-transparent"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

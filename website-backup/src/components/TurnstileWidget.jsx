'use client';
import { useEffect, useRef } from 'react';

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '';

/**
 * Lightweight Cloudflare Turnstile widget for public forms.
 * Renders nothing when NEXT_PUBLIC_TURNSTILE_SITE_KEY is unset in local dev.
 */
export default function TurnstileWidget({ onToken }) {
  const boxRef = useRef(null);
  const widgetIdRef = useRef(null);

  useEffect(() => {
    if (!SITE_KEY || !boxRef.current) return;
    let active = true;

    function mount() {
      if (!active || !boxRef.current || !window.turnstile) return;
      if (widgetIdRef.current !== null) return;
      widgetIdRef.current = window.turnstile.render(boxRef.current, {
        sitekey: SITE_KEY,
        theme: 'light',
        callback: (token) => onToken?.(token),
        'expired-callback': () => onToken?.(''),
        'error-callback': () => onToken?.(''),
      });
    }

    if (window.turnstile) {
      mount();
    } else {
      const existing = document.querySelector('script[data-pq-turnstile="1"]');
      if (existing) {
        existing.addEventListener('load', mount, { once: true });
      } else {
        const s = document.createElement('script');
        s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        s.async = true;
        s.defer = true;
        s.dataset.pqTurnstile = '1';
        s.addEventListener('load', mount, { once: true });
        document.head.appendChild(s);
      }
    }

    return () => {
      active = false;
      if (widgetIdRef.current !== null && window.turnstile) {
        try { window.turnstile.remove(widgetIdRef.current); } catch {}
        widgetIdRef.current = null;
      }
    };
  }, [onToken]);

  if (!SITE_KEY) return null;
  return <div ref={boxRef} className="my-2" />;
}

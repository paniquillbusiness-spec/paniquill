'use client';
import { useEffect } from 'react';
import Script from 'next/script';
import { usePathname, useSearchParams } from 'next/navigation';

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || '';
const GA4_ID = process.env.NEXT_PUBLIC_GA4_ID || '';
const GADS_ID = process.env.NEXT_PUBLIC_GADS_ID || '';

export function trackEvent(eventName, params = {}) {
  if (typeof window === 'undefined') return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: eventName, ...params });
  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}

export function getSavedAttribution() {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)pq_attr=([^;]+)/);
  if (!match) return null;
  try {
    return JSON.parse(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
}

export default function Analytics() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Capture UTM / gclid / fbclid on arrival and persist in 30-day first-party cookie
  useEffect(() => {
    try {
      const utmSource = searchParams?.get('utm_source') || undefined;
      const utmMedium = searchParams?.get('utm_medium') || undefined;
      const utmCampaign = searchParams?.get('utm_campaign') || undefined;
      const utmTerm = searchParams?.get('utm_term') || undefined;
      const utmContent = searchParams?.get('utm_content') || undefined;
      const gclid = searchParams?.get('gclid') || undefined;
      const fbclid = searchParams?.get('fbclid') || undefined;

      const hasMarketingParams = Boolean(utmSource || utmMedium || utmCampaign || gclid || fbclid);
      if (hasMarketingParams) {
        const payload = {
          utmSource,
          utmMedium,
          utmCampaign,
          utmTerm,
          utmContent,
          gclid,
          fbclid,
          landingPath: pathname || '/',
          referrer: typeof document !== 'undefined' ? (document.referrer || '').slice(0, 300) : undefined,
        };
        const maxAge = 30 * 24 * 3600;
        document.cookie = `pq_attr=${encodeURIComponent(JSON.stringify(payload))}; path=/; max-age=${maxAge}; SameSite=Lax`;

        // Non-blocking first-party attribution log (never blocks or crashes UI)
        const sentKey = `pq_attr_sent_${pathname}_${utmCampaign || gclid || fbclid || utmSource}`;
        if (!sessionStorage.getItem(sentKey)) {
          sessionStorage.setItem(sentKey, '1');
          fetch('/api/marketing/attribution', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            keepalive: true,
          }).catch(() => {});
        }
      }

      trackEvent('page_view', { page_path: pathname });
    } catch {
      // Never impact storefront rendering
    }
  }, [pathname, searchParams]);

  if (!GTM_ID && !GA4_ID && !GADS_ID) return null;

  return (
    <>
      {/* Google Consent Mode v2 default */}
      <Script id="pq-consent-v2" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('consent', 'default', {
            analytics_storage: 'granted',
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied',
            wait_for_update: 500
          });
        `}
      </Script>

      {GTM_ID && (
        <Script id="pq-gtm" strategy="afterInteractive">
          {`
            (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
            new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
            j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
            'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
            })(window,document,'script','dataLayer','${GTM_ID}');
          `}
        </Script>
      )}

      {!GTM_ID && (GA4_ID || GADS_ID) && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID || GADS_ID}`}
            strategy="afterInteractive"
          />
          <Script id="pq-gtag-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              ${GA4_ID ? `gtag('config', '${GA4_ID}', { send_page_view: true });` : ''}
              ${GADS_ID ? `gtag('config', '${GADS_ID}');` : ''}
            `}
          </Script>
        </>
      )}
    </>
  );
}

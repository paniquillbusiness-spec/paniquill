import { Suspense } from 'react';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import './globals.css';
import './site.css';
import { Providers } from '@/components/shared/Providers';
import RouteTransitionLoader from '@/components/shared/RouteTransitionLoader';

export const metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'http://localhost:3000'),
  title: { default: 'Paniquill · Turning panic into pages', template: '%s · Paniquill' },
  description: 'A 90 day guided anxiety journal, calm digital tools and qualified therapists, in one private place.',
  openGraph: { siteName: 'Paniquill', images: ['/img/sceneJournal.webp'] },
  icons: { icon: '/img/logo.png' },
};

export const viewport = { themeColor: '#faf6f0' };

export default function RootLayout({ children }) {
  return (
    <html lang="en-IN">
      <body>
        <Providers>
          <Suspense fallback={null}>
            <RouteTransitionLoader />
          </Suspense>
          {children}
        </Providers>
      </body>
    </html>
  );
}

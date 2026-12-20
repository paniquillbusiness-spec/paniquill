import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/700-italic.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/400-italic.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fortawesome/fontawesome-free/css/all.min.css';
import '../styles/globals.css';

import { Suspense } from 'react';
import StyledJsxRegistry from './registry';
import { AuthProvider } from '../lib/auth';
import { CartProvider } from '../lib/cart';
import Header from '../components/Header';
import Footer from '../components/Footer';
import RouteTransitionLoader from '../components/RouteTransitionLoader';
import Analytics from '../components/Analytics';

export const metadata = {
  title: 'Paniquill | Turn Panic Into Pages — Find Calm Within',
  description: 'A mindful space where journaling meets therapy — supported by modern science and ancient wisdom.',
  icons: {
    icon: '/images/logo.webp',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <StyledJsxRegistry>
          <AuthProvider>
            <CartProvider>
              <Header />
              <main id="main-content" className="relative">
                <Suspense fallback={null}>
                  <RouteTransitionLoader />
                  <Analytics />
                </Suspense>
                {children}
              </main>
              <Footer />
            </CartProvider>
          </AuthProvider>
        </StyledJsxRegistry>
      </body>
    </html>
  );
}


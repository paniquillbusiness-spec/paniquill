import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/700-italic.css';
import '@fontsource/poppins/300.css';
import '@fontsource/poppins/300-italic.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/400-italic.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/500-italic.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/600-italic.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/700-italic.css';
import '@fontsource/poppins/800.css';
import '../styles/globals.css';

import StyledJsxRegistry from './registry';
import { AdminAuthProvider } from '../lib/auth';
import AdminShell from '../components/AdminShell';
import ErrorPopup from '../components/ErrorPopup';

export const metadata = {
  title: 'Paniquill Admin | Operations & Management',
  description: 'Enterprise operator management console for Paniquill',
  icons: { icon: '/images/logo.webp' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <StyledJsxRegistry>
          <AdminAuthProvider>
            <AdminShell>{children}</AdminShell>
            <ErrorPopup />
          </AdminAuthProvider>
        </StyledJsxRegistry>
      </body>
    </html>
  );
}


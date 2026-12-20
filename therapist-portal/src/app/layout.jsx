import '../styles/globals.css';

import StyledJsxRegistry from './registry';
import { TherapistAuthProvider } from '../lib/auth';
import TherapistShell from '../components/TherapistShell';

export const metadata = {
  title: 'Paniquill Therapist Workspace',
  description: 'Manage therapy appointments, Google Meet video sessions, weekly availability and monthly earnings.',
  icons: { icon: '/images/logo.webp' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=DM+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <StyledJsxRegistry>
          <TherapistAuthProvider>
            <TherapistShell>{children}</TherapistShell>
          </TherapistAuthProvider>
        </StyledJsxRegistry>
      </body>
    </html>
  );
}

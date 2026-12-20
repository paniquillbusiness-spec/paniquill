'use client';

import { Suspense } from 'react';
import AuthView from '../../components/AuthView';
import PaniquillLoader from '../../components/PaniquillLoader';

export default function SignupPage() {
  return (
    <Suspense fallback={<PaniquillLoader variant="section" surface="light" label="Loading…" />}>
      <AuthView defaultTab="signup" />
    </Suspense>
  );
}

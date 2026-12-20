'use client';

import { Suspense } from 'react';
import ResetPasswordView from '../../components/ResetPasswordView';
import PaniquillLoader from '../../components/PaniquillLoader';

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<PaniquillLoader variant="section" surface="peach" label="Loading…" />}>
      <ResetPasswordView />
    </Suspense>
  );
}

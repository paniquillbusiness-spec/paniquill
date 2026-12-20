import { Suspense } from 'react';
import { ResetForm } from '@/components/shared/AuthForm';
export const metadata = { title: 'Choose a new password' };
export default function Page() { return <div className="auth-solo craft"><Suspense><ResetForm /></Suspense></div>; }

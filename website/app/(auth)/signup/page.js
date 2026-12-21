import { Suspense } from 'react';
import { SignupForm } from '@/components/shared/AuthForm';
import AuthSplit from '@/components/auth/AuthSplit';
export const metadata = { title: 'Start your free week' };
export default function Page() { return <AuthSplit kind="signup"><Suspense><SignupForm /></Suspense></AuthSplit>; }

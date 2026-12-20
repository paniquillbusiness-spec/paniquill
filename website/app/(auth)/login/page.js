import { Suspense } from 'react';
import { LoginForm } from '@/components/shared/AuthForm';
import AuthSplit from '@/components/auth/AuthSplit';
export const metadata = { title: 'Log in' };
export default function Page() { return <AuthSplit kind="login"><Suspense><LoginForm /></Suspense></AuthSplit>; }

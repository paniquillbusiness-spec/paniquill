import Header from '@/components/site/Header';

export const dynamic = 'force-dynamic';

export default function AuthLayout({ children }) {
  return (<><Header /><main id="main">{children}</main></>);
}

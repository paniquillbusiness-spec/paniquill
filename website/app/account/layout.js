import Header from '@/components/site/Header';
import AccountShell from '@/components/account/AccountShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: { default: 'My account', template: '%s · Paniquill' }, robots: { index: false } };

export default function AccountLayout({ children }) {
  return (<><Header /><main id="main"><AccountShell>{children}</AccountShell></main></>);
}

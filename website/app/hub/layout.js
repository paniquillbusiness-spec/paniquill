import Header from '@/components/site/Header';
import HubShell from '@/components/hub/HubShell';

export const dynamic = 'force-dynamic';
export const metadata = { title: { default: 'Journal Hub', template: '%s · Journal Hub' }, robots: { index: false } };

export default function HubLayout({ children }) {
  return (<><Header /><main id="main"><HubShell>{children}</HubShell></main></>);
}

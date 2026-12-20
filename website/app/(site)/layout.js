// Pages render on request and reuse cached API data, so a build never bakes in empty content.
export const dynamic = 'force-dynamic';

import Header from '@/components/site/Header';
import Footer from '@/components/site/Footer';

export default function SiteLayout({ children }) {
  return (<><Header /><main id="main">{children}</main><Footer /></>);
}

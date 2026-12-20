import Link from 'next/link';
import Header from '@/components/site/Header';
import Footer from '@/components/site/Footer';
import Icon from '@/components/shared/Icon';
import { Btn } from '@/components/shared/ui';

const QUICK = [['users', 'Therapy', '/therapy'], ['sparkle', 'Journal Hub', '/journal-hub'], ['book', 'Blog', '/blog'], ['mail', 'Contact', '/contact']];

export default function NotFound() {
  return (
    <>
      <Header />
      <main id="main" className="nf craft">
        <img src="/img/cozy/illoQuillBook.png" alt="" className="nf-ghost" width="80" height="80" />
        <div className="wrap stack gap-16" style={{ alignItems: 'center', textAlign: 'center', position: 'relative' }}>
          <p className="nf-num" aria-label="404">4<img src="/img/cozy/illoQuillBook.png" alt="" width="120" height="120" />4</p>
          <p className="eyebrow">Page not found</p>
          <h1 className="h2" style={{ fontSize: 44 }}>This page took a deep breath and <em className="it">wandered off.</em></h1>
          <p className="soft">Let us help you find your way back.</p>
          <div className="wrap-row" style={{ justifyContent: 'center', gap: 12, marginTop: 8 }}><Btn href="/">Back to home</Btn><Btn href="/shop" kind="secondary" arrow={false}>Visit the shop</Btn></div>
          <div className="wrap-row" style={{ justifyContent: 'center', gap: 10, marginTop: 8 }}>{QUICK.map(([k, l, h]) => <Link key={h} href={h} className="nf-chip"><Icon name={k} size={14} />{l}</Link>)}</div>
        </div>
        <span className="watermark" aria-hidden="true">breathe</span>
      </main>
      <Footer />
    </>
  );
}

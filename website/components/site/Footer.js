'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import Icon from '@/components/shared/Icon';
import { useSiteSettings } from '@/components/shared/Providers';
import { call } from '@/lib/api';
import s from './Footer.module.css';

// Newsletter sign up, used in the footer and on the blog.
export function Newsletter({ id = 'fe' }) {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const sub = async (e) => {
    e.preventDefault();
    try { await call('/subscribe', { method: 'POST', body: { email } }); setMsg('Thank you. You are on the list.'); setEmail(''); }
    catch (err) { setMsg(err.message); }
  };
  return (
    <div className="stack gap-8">
      <form onSubmit={sub} className={s.form}>
        <label className="sr" htmlFor={id}>Your email address</label>
        <input id={id} type="email" required placeholder="Your email address" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn btn-dark btn-sm">Subscribe</button>
      </form>
      {msg && <p className="small" role="status">{msg}</p>}
    </div>
  );
}

export default function Footer() {
  const cfg = useSiteSettings();
  const supportEmail = cfg.site_email || 'support@paniquill.com';
  const supportPhone = cfg.site_phone || '';
  const supportHours = cfg.support_hours || 'Mon–Sat, 10am–6pm IST';
  const phoneHref = supportPhone ? `tel:${supportPhone.replace(/[^+\d]/g, '')}` : null;
  return (
    <footer className={`bg-plum on-dark craft ${s.footer}`}>
      <div className="wrap">
        <div className={s.grid}>
          <div className="stack gap-16">
            <Link href="/" className={s.brand}><Image src="/img/logo.png" alt="" width={40} height={40} /> PANIQUILL</Link>
            <p className={s.tag}>your mind, your calm, your pace, your pages.</p>
            <a href="https://instagram.com/paniquill" className={s.social} target="_blank" rel="noreferrer"><Icon name="insta" size={16} /> @paniquill</a>
          </div>
          <div className={s.cols}>
            <div className="stack gap-12"><p className="eyebrow">Explore</p>{[['Shop', '/shop'], ['Therapy', '/therapy'], ['Journal Hub', '/journal-hub'], ['Blog', '/blog'], ['About', '/about']].map(([l, h]) => <Link key={h} href={h}>{l}</Link>)}</div>
            <div className="stack gap-12"><p className="eyebrow">Support</p>{[['FAQ', '/faq'], ['Shipping and returns', '/faq#shipping'], ['Privacy', '/privacy'], ['Terms', '/terms'], ['Careers', '/careers']].map(([l, h]) => <Link key={l} href={h}>{l}</Link>)}</div>
          </div>
          <div className="stack gap-16">
            <p className="eyebrow">Letters, not spam</p>
            <p>One gentle prompt and one useful read, now and then.</p>
            <Newsletter />
            <a href={`mailto:${supportEmail}`} className={s.social}><Icon name="mail" size={16} /> {supportEmail}</a>
            {phoneHref ? (
              <a href={phoneHref} className={s.social}><Icon name="phone" size={16} /> {supportPhone} · {supportHours}</a>
            ) : (
              <span className={s.social}><Icon name="phone" size={16} /> {supportHours}</span>
            )}
          </div>
        </div>
        <div className={s.crisis}>If you are in crisis or thinking about harming yourself, please contact someone you trust or a helpline right away. Paniquill and its therapy sessions are not an emergency service. Tele-MANAS: 14416 / 1800-891-4416 (24×7 India)</div>
        <div className={s.bottom}><span>© {new Date().getFullYear()} Paniquill · Koramangala, Bangalore</span><span><Link href="/privacy">Privacy Policy</Link> · <Link href="/terms">Terms of Service</Link></span></div>
      </div>
      <div className={s.word} aria-hidden="true">PANIQUILL</div>
    </footer>
  );
}

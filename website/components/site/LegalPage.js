import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { Crumbs } from '@/components/shared/ui';
import { getPublicSettings } from '@/lib/api';

function buildCopy(email, phone, hours) {
  const phonePart = phone ? ` or call/WhatsApp ${phone}` : '';
  return {
    privacy: {
      'What we collect': 'When you order from our shop, book a therapy session, or open a Journal Hub account, we collect only what is needed to serve you: your name, email address, phone number, delivery address for physical orders, and basic account preferences.',
      'How we use it': 'We use your details strictly to pack and deliver orders, send session confirmations and video session links, provide membership access, and respond when you write to us. We never sell or rent your data to third parties or advertisers.',
      'Your journal stays private': 'Your Journal Hub entries, Anxiety Meter scores, and Mood Mirror check-ins are encrypted in our database and visible only to you. Paniquill staff and admins never read your private journal writing.',
      'Sharing and storage': 'Payments are processed securely via Razorpay and shipments via our delivery partners, who receive only the address details needed to fulfil your order. Account data is stored over encrypted connections.',
      'Your choices': 'You can export your progress and journal summary as a monthly PDF report or request permanent account deletion (verified by 6-digit email OTP) at any time from your My Data page.',
      'Contact us': `For privacy questions or data requests, email ${email}${phonePart} or write to Paniquill, Koramangala, Bangalore.`,
    },
    terms: {
      'Using Paniquill': 'Paniquill offers guided physical journals, mindfulness tools, and access to independent verified therapists for adults (18+). By creating an account or placing an order, you agree to use the platform respectfully and lawfully.',
      'Orders and payments': `All shop prices are listed in INR with free standard shipping across India. Orders are paid securely online via Razorpay. Damaged or defective items qualify for a 7-day free replacement or full refund by contacting ${email}.`,
      'The Journal Hub': 'New accounts receive a 7-day free trial of the Journal Hub tools with no card required upfront. After your trial, you may continue with a paid membership plan or keep using our free self-check tools.',
      'Therapy sessions': 'Booked therapy slots are held exclusively for you. Sessions may be rescheduled directly from My Orders up to 1 hour before the scheduled start time. Free 15-minute matching calls help you find the right therapist before committing.',
      'Not an emergency service': 'Paniquill, the Journal Hub, AI Companion, and therapy bookings are not crisis or emergency services. If you are in immediate distress or thinking about harming yourself, please call Tele-MANAS at 14416 or 1800-891-4416 (24×7 India) or visit the nearest hospital.',
      'Contact us': `Questions about these terms, your order, or a therapy session? Reach us at ${email}${phonePart} (${hours}).`,
    },
  };
}

// Shared layout for the privacy policy and terms, as in the design.
export default async function LegalPage({ current, sections }) {
  const cfg = await getPublicSettings();
  const COPY = buildCopy(cfg.site_email || 'support@paniquill.com', cfg.site_phone || '', cfg.support_hours || 'Mon–Sat, 10am–6pm IST');
  const map = COPY[current] || COPY.privacy;
  return (
    <>
      <section className="legal-hero craft">
        <span className="watermark" aria-hidden="true">trust</span>
        <div className="wrap stack gap-16">
          <Crumbs items={[['Home', '/'], ['Privacy and terms']]} />
          <p className="eyebrow">Legal</p>
          <h1 className="h1">Privacy and <em className="it">terms.</em></h1>
          <p>How we look after your information, and the terms for using Paniquill.</p>
          <div className="wrap-row"><Link href="/privacy" className={`legal-tab ${current === 'privacy' ? 'on' : ''}`}>Privacy policy</Link><Link href="/terms" className={`legal-tab ${current === 'terms' ? 'on' : ''}`}>Terms of service</Link></div>
        </div>
      </section>
      <section className="section bg-ivory">
        <div className="wrap legal-row">
          <nav className="legal-nav sticky-side" aria-label="On this page"><p className="eyebrow">On this page</p>{sections.map((s, i) => <a key={s} href={'#s' + i}><small>0{i + 1}</small>{s}</a>)}</nav>
          <div className="stack gap-24">
            <p className="legal-note"><Icon name="shield" />Your inner world stays yours. We write our policies in plain language so you know how your information is protected.</p>
            <p className="small muted">Last updated: December 2026</p>
            {sections.map((s, i) => <section key={s} id={'s' + i} className="legal-sec"><h2>{s}</h2><p>{map[s] || ''}</p></section>)}
          </div>
        </div>
      </section>
    </>
  );
}

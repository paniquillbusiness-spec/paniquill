import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { Banner, Crumbs, Title, Btn, SectionHead, SafetyNote } from '@/components/shared/ui';
import MessageForm from '@/components/site/MessageForm';
import { getPublicSettings } from '@/lib/api';

export const metadata = { title: 'Contact', description: 'Questions about an order, therapy or working together? Write to us.' };

export default async function Contact() {
  const cfg = await getPublicSettings();
  const supportEmail = cfg.site_email || 'support@paniquill.com';
  const supportPhone = cfg.site_phone || '';
  const supportHours = cfg.support_hours || 'Mon–Sat, 10am–6pm IST';
  const phoneLabel = supportPhone ? `${supportPhone} (${supportHours})` : supportHours;
  const phoneHref = supportPhone ? `tel:${supportPhone.replace(/[^+\d]/g, '')}` : null;
  return (
    <>
      <Banner word="hello" bg="bg-sage">
        <div className="split contact-hero">
          <div className="stack gap-20">
            <Crumbs items={[['Home', '/'], ['Contact']]} />
            <p className="eyebrow">Contact</p>
            <Title as="h1" className="display" text="Get in touch with us." it="with us." />
            <p className="body-l soft max-560">Questions about an order, therapy or working together? Write to us and we will get back to you soon.</p>
            <div className="wrap-row" style={{ gap: 16 }}><Btn href="#write">Write to us</Btn><Link href="/faq" className="link">Read the FAQ <Icon name="arrow" /></Link></div>
          </div>
          <div className="letter-stack" aria-hidden="true"><span className="letter-back"><i><img src="/img/cozy/illoQuillBook.png" alt="" /></i></span><div className="letter">
            <p className="quote" style={{ fontSize: 30 }}>Dear Paniquill,</p>
            <p className="letter-line">I had a question about my order, and a little note to say thank you.</p>
            <p className="small soft" style={{ marginTop: 24 }}>Write to us about anything. We read every message.</p>
            <p className="quote" style={{ fontSize: 24, marginTop: 16, color: 'var(--terracotta)' }}>With care,</p>
          </div></div>
        </div>
      </Banner>
      <section className="section tight bg-paper"><div className="wrap grid g4">
        {[['mail', 'Email', supportEmail, `mailto:${supportEmail}`], ['phone', 'Phone', phoneLabel, phoneHref], ['insta', 'Instagram', '@paniquill', 'https://instagram.com/paniquill'], ['pin', 'Based in', 'Koramangala, Bangalore', null]].map(([k, l, v, h]) => (
          <div key={l} className="card stack gap-8"><span className="icon-circle" style={{ background: 'var(--rose)', color: 'var(--terracotta)' }}><Icon name={k} /></span><span className="small muted">{l}</span>{h ? <a href={h} style={{ fontWeight: 600 }}>{v}</a> : <b style={{ fontWeight: 600 }}>{v}</b>}</div>
        ))}
      </div></section>
      <section className="section bg-ivory" id="write">
        <div className="wrap contact-form-row">
          <div className="stack gap-20">
            <SectionHead eyebrow="Write to us" title="We would love to hear from you." it="hear from you." sub={`We usually reply within 24 hours (${supportHours}).`} />
            <SafetyNote>Need help right now? If you are in crisis or thinking about harming yourself, please contact someone you trust or call a helpline right away. This inbox is not monitored for emergencies.</SafetyNote>
          </div>
          <MessageForm kind="contact" topics={['Order', 'Therapy', 'Journal Hub', 'Collaboration', 'Other']} />
        </div>
      </section>
      <section className="section bg-sand"><div className="wrap grid g3">
        {[['Questions, answered', 'Delivery, the Hub, therapy and privacy.', 'Read the FAQ', '/faq'], ['Work with us', 'Partnerships, creators and bulk gifting.', 'Collaborate', '/collaborate'], ['Join the team', 'Small team, careful work, calm tools.', 'See careers', '/careers']].map(([t, d, l, h]) => (
          <Link key={t} href={h} className="more-card"><i><Icon name={['sparkle', 'users', 'feather'][['/faq', '/collaborate', '/careers'].indexOf(h)]} /></i><b>{t}</b><span>{d}</span><span className="link">{l} <Icon name="arrow" /></span></Link>
        ))}
      </div></section>
    </>
  );
}

'use client';
import { useState } from 'react';
import Icon from '@/components/shared/Icon';
import { useSiteSettings } from '@/components/shared/Providers';
import FaqAccordion from '@/components/site/FaqAccordion';

export const FAQS = {
  Journal: [['What is inside the journal?', 'Ninety days of guided pages across three monthly chapters, with prompts, anxiety worksheets, mindfulness exercises and reflection pages.'], ['Who is it for?', 'Anyone who wants a gentle place to begin, from students and overthinkers to busy professionals.'], ['Is it a replacement for therapy?', 'No. The journal is a companion. If anxiety is affecting your daily life, a qualified therapist can help.']],
  'Orders and delivery': [['How long does delivery take?', 'Orders are packed by hand in Bangalore and usually arrive in 3–5 business days across India.'], ['Is shipping free?', 'Yes, across India.'], ['Can I return or replace an item?', 'We offer a 7-day free replacement or full refund for any damaged or defective item.'], ['Which payment methods do you accept?', 'UPI, cards and netbanking, securely through Razorpay.']],
  'Journal Hub': [['Is the Hub free?', 'Every tool is free for 7 days. After that, choose a monthly or yearly plan, or keep using the free tools.'], ['Who can read my entries?', 'Only you. Entries and notes are encrypted before they are saved, and no one on our team can read them.'], ['Can I delete my data?', 'Yes. You can download or delete everything from My Data at any time.']],
  Therapy: [['How do I choose a therapist?', 'Use the Matchmaker or browse profiles. Your first 15 minute call is free.'], ['Are sessions recorded?', 'No. Sessions are private and never recorded on the site.'], ['Is this an emergency service?', 'No. If you are in crisis, contact someone you trust or a helpline right away. Tele-MANAS: 14416 / 1800-891-4416 (24×7 India)']],
  Privacy: [['Do you sell my data?', 'No. Never.'], ['What does the team see?', 'Counts and plan status only. Never what you write.']]
};

const ICONS = { Journal: 'book', 'Orders and delivery': 'truck', 'Journal Hub': 'sparkle', Therapy: 'users', Privacy: 'lock' };

// The whole FAQ page body: centered search and topics, then grouped questions.
export default function FaqList({ Crumbs }) {
  const cfg = useSiteSettings();
  const supportEmail = cfg.site_email || 'support@paniquill.com';
  const [tab, setTab] = useState('All');
  const [q, setQ] = useState('');
  const groups = Object.entries(FAQS).filter(([g]) => tab === 'All' || g === tab)
    .map(([g, items]) => [g, items.filter(([a, b]) => !q || (a + b).toLowerCase().includes(q.toLowerCase()))]).filter(([, i]) => i.length);
  return (
    <>
      <section className="faq-hero craft">
        <span className="watermark" aria-hidden="true">ask</span>
        <div className="wrap stack gap-16" style={{ alignItems: 'center', textAlign: 'center' }}>
          {Crumbs}
          <p className="eyebrow">Help centre</p>
          <h1 className="h1">Questions, answered <em className="it">gently.</em></h1>
          <p className="soft">Everything about the journal, orders, the Journal Hub, therapy and your privacy.</p>
          <label className="faq-search"><Icon name="search" /><span className="sr">Search a question</span><input placeholder="Search a question" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <div className="wrap-row" style={{ justifyContent: 'center' }} role="group" aria-label="Topics">{['All', ...Object.keys(FAQS)].map((g) => <button key={g} className="pill" aria-pressed={tab === g} onClick={() => setTab(g)}>{g}</button>)}</div>
        </div>
      </section>
      <section className="section bg-ivory">
        <div className="wrap stack gap-64">
          {groups.map(([g, items]) => (
            <div key={g} id={g === 'Orders and delivery' ? 'shipping' : undefined} className="faq-group">
              <div className="stack gap-16"><span className="icon-circle" style={{ background: 'var(--rose)', color: 'var(--terracotta)' }}><Icon name={ICONS[g] || 'sparkle'} /></span><h2 className="h3">{g}</h2></div>
              <FaqAccordion items={items} defaultOpen={g === groups[0]?.[0] ? 0 : -1} variant="sub" />
            </div>
          ))}
          {!groups.length && <p className="soft">Nothing matches yet. Try another word, or write to us.</p>}
          <div className="help-band"><div className="stack gap-8"><p className="eyebrow">Still need help?</p><h2 className="h2">We are <em className="it">a message away.</em></h2></div><div className="wrap-row" style={{ gap: 18 }}><a href="/contact" className="btn btn-dark">Contact us<Icon name="arrow" /></a><a href={`mailto:${supportEmail}`} className="link" style={{ color: 'var(--apricot)' }}>Email {supportEmail} <Icon name="arrow" /></a></div></div>
        </div>
      </section>
    </>
  );
}

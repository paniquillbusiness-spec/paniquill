import Icon from '@/components/shared/Icon';
import Image from 'next/image';
import { Crumbs, SectionHead } from '@/components/shared/ui';
import MessageForm from '@/components/site/MessageForm';

export const metadata = { title: 'Collaborate', description: 'Partners, creators, workshops and bulk gifting.' };

export default function Collaborate() {
  return (
    <>
      <section className="collab-hero">
        <Image src="/img/workshopAI.webp" alt="" fill priority sizes="100vw" className="bg" />
        <div className="wrap stack gap-20 inner">
          <Crumbs items={[['Home', '/'], ['Collaborate']]} />
          <p className="eyebrow">Collaborate</p>
          <h1 className="display" style={{ fontSize: 68 }}>Let us create <em className="it">calm together.</em></h1>
          <p className="body-l max-560">Partners, creators and bulk orders. Tell us a little and the right person will reply.</p>
          <div className="wrap-row" style={{ gap: 16 }}><a href="#idea" className="btn btn-dark">Share your idea<Icon name="arrow" /></a><a href="#idea" className="link" style={{ color: 'var(--apricot)' }}>Bulk gifting <Icon name="arrow" /></a></div>
        </div>
      </section>
      <section className="section bg-ivory"><div className="wrap">
        <SectionHead eyebrow="Ways to work together" title="Where we can help." it="help." />
        <div className="grid g4">{[['gift', 'Corporate wellness', 'Bulk gifting of the journal for teams and festive seasons.'], ['users', 'Workshops', 'Community sessions on journaling and calm.'], ['shield', 'Therapist partners', 'Join our network of verified therapists.'], ['sparkle', 'Creators', 'Thoughtful collaborations around mental health.']].map(([k, t, d], i) => <div key={t} className="human-card" style={{ background: ['var(--sage)', 'var(--apricot)', 'var(--rose)', 'var(--paper)'][i], border: i === 3 ? '1px solid var(--line)' : 0 }}><i><Icon name={k} /></i><b>{t}</b><span>{d}</span></div>)}</div>
      </div></section>
      <section className="section bg-sand" id="idea"><div className="wrap contact-form-row">
        <SectionHead eyebrow="Tell us your idea" title="A few details, and we will take it from there." it="from there." />
        <MessageForm kind="collaboration" topics={['Partnership', 'Creator', 'Bulk order', 'Workshop', 'Therapist partner', 'Other']} extra={[['organisation', 'Organisation', 'Company or community name'], ['quantity', 'Approximate quantity', 'For example, 50 journals'], ['link', 'Link (optional)', 'https://']]} bodyLabel="Tell us more" bodyPlaceholder="Describe your idea, timeline and anything we should know" submit="Send my idea" />
      </div></section>
    </>
  );
}

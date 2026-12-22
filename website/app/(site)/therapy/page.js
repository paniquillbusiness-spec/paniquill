import Icon from '@/components/shared/Icon';
import Image from 'next/image';
import { Crumbs, Btn, SectionHead } from '@/components/shared/ui';
import TherapyTabs from '@/components/home/TherapyTabs';
import TherapistList from '@/components/site/TherapistList';
import FaqAccordion from '@/components/site/FaqAccordion';
import { safeApi } from '@/lib/api';

export const metadata = { title: 'Therapy', description: 'Certified therapists who listen first. Start with a free 15 minute matching call.' };

const FAQ = [
  ['What happens in the free 15 minute call?', 'A short, no pressure video chat to see if you and the therapist feel like a good fit before booking a full session.'],
  ['Are sessions recorded?', 'No. Sessions are private and never recorded on the site.'],
  ['Can I change my therapist?', 'Yes, any time. Tell us and we will help you find someone who fits better, with no awkwardness.'],
  ['Is therapy here for emergencies?', 'No. If you are in crisis, please contact someone you trust or a helpline right away. Tele-MANAS: 14416 / 1800-891-4416 (24×7 India)']
];

export default async function Therapy() {
  const { therapists } = await safeApi('/therapists', { therapists: [] }, { revalidate: 0 });
  return (
    <>
      <section className="therapy-hero craft">
        <span className="therapy-rings" aria-hidden="true"><i /><i /><i /></span>
        <span className="watermark" aria-hidden="true">breathe</span>
        <div className="wrap therapy-hero-inner">
          <Crumbs items={[['Home', '/'], ['Therapy']]} />
          <p className="eyebrow">Therapy</p>
          <h1 className="display">Breathe. You do not have to <em className="it">carry this alone.</em></h1>
          <p className="body-l">Certified therapists who listen first. Start with a free 15 minute matching call and go at your own pace.</p>
          <div className="therapy-chips">{[['shield', 'Verified professionals'], ['lock', 'Confidential sessions'], ['heart', 'Personal care plans']].map(([k, t]) => <span key={t}><Icon name={k} />{t}</span>)}</div>
          <div className="wrap-row" style={{ gap: 20, justifyContent: 'center' }}><Btn href="/therapy/match" kind="dark">Find my therapist</Btn><a href="#therapists" className="link" style={{ color: 'var(--apricot)' }}>Book a free 15 min call <Icon name="arrow" /></a></div>
          <div className="therapy-avatars">{therapists.filter((t) => t.photo).slice(0, 3).map((t) => <Image key={t.slug} src={t.photo} alt="" width={44} height={44} />)}<span>Partner therapists, ready to listen</span></div>
        </div>
      </section>

      <section className="section bg-ivory">
        <div className="wrap stack gap-48">
          <SectionHead eyebrow="How it works" title="Your path to healing, simplified." it="simplified." sub="Three gentle steps, and you never have to figure it out alone." />
          <div className="grid g3 reveal">{[['01', 'Tell us how you feel', 'Answer a few mindful questions so we understand what you need.', 'feather'], ['02', 'Meet your match', 'We suggest a therapist who fits, and your first 15 minute call is free.', 'users'], ['03', 'Begin your sessions', 'Pick a time, pay securely and join by video from your account.', 'heart']].map(([n, t, d, k], i) => (
            <div key={n} className="step-card" style={{ background: ['var(--sage)', 'var(--apricot)', 'var(--rose)'][i] }}><div className="row between"><b>{n}</b><i><Icon name={k} /></i></div><h3>{t}</h3><span>{d}</span></div>
          ))}</div>
        </div>
      </section>

      <section className="section bg-sand">
        <div className="wrap stack gap-48">
          <SectionHead eyebrow="What we help with" title="Find the help you need today." it="help" sub="Our partner therapists specialise in anxiety, stress and emotional resilience." />
          <TherapyTabs />
        </div>
      </section>

      <section className="section bg-ivory" id="therapists">
        <div className="wrap stack gap-48">
          <SectionHead eyebrow="Our therapists" title="Meet the minds and hearts behind your healing." it="minds and hearts" />
          <TherapistList therapists={therapists} />
        </div>
      </section>

      <section className="section bg-navy on-dark">
        <div className="wrap stack gap-48">
          <SectionHead eyebrow="Why people trust us" title="Care that feels safe from the first hello." it="safe" />
          <div className="grid g4 keep2 reveal">{[['shield', 'Certified experts', 'Partner therapists with checked credentials and registrations.'], ['heart', 'Tailored support', 'Every session adapts to your story and comfort.'], ['lock', 'Confidential', 'Sessions are private and never recorded on the site.'], ['feather', 'Holistic healing', 'Therapy, journaling and mindful tools, together.']].map(([k, t, d]) => (
            <div key={t} className="trust-card"><i><Icon name={k} /></i><b>{t}</b><span>{d}</span></div>
          ))}</div>
        </div>
      </section>

      <section className="section bg-ivory">
        <div className="wrap">
          <div className="match-band reveal">
            <div className="stack gap-12">
              <p className="eyebrow">Not sure who to choose?</p>
              <b>Take the first step toward calm. Your story deserves to be heard.</b>
              <div className="steps">{['Share', 'Match', 'Meet free for 15 min'].map((t, i) => <span key={t} className="row gap-8">{i > 0 && <Icon name="arrow" />}<em>{t}</em></span>)}</div>
            </div>
            <Btn href="/therapy/match">Find my match</Btn>
            <img src="/img/cozy/illoPlantClay.png" alt="" className="plant" />
          </div>
        </div>
      </section>

      <section className="section bg-paper">
        <div className="wrap faq-row">
          <SectionHead eyebrow="FAQ" title="About therapy." it="therapy." />
          <FaqAccordion items={FAQ} defaultOpen={0} variant="sub" />
        </div>
      </section>
    </>
  );
}

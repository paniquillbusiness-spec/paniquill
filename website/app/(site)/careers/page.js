import Icon from '@/components/shared/Icon';
import { Crumbs, SectionHead } from '@/components/shared/ui';
import MessageForm from '@/components/site/MessageForm';

export const metadata = { title: 'Careers', description: 'We are a small team building calm, careful tools for people living with anxiety.' };

// Add open roles here when they open. Leave the list empty to show the friendly empty state.
const ROLES = [];

export default function Careers() {
  return (
    <>
      <section className="careers-hero craft">
        <span className="watermark" aria-hidden="true">join us</span>
        <div className="wrap stack gap-16" style={{ alignItems: 'center', textAlign: 'center' }}>
          <Crumbs items={[['Home', '/'], ['Careers']]} />
          <p className="eyebrow">Join us</p>
          <h1 className="display" style={{ fontSize: 68 }}>Careers at <em className="it">Paniquill.</em></h1>
          <p className="body-l soft max-560">We are a small team building calm, careful tools for people living with anxiety. Roles will be listed here when they open.</p>
          <a href="#roles" className="btn btn-primary">See open roles<Icon name="arrow" /></a>
        </div>
        <div className="wrap polaroid-row" aria-hidden="true">{[['/img/team.webp', 'A small, kind team', -4], ['/img/designer.webp', 'Careful design', 2], ['/img/studio.webp', 'A calm place to work', -3]].map(([src, c, r]) => <figure key={src} style={{ transform: `rotate(${r}deg)` }}><div><img src={src} alt="" /></div><figcaption>{c}</figcaption></figure>)}</div>
      </section>
      <section className="section bg-ivory"><div className="wrap">
        <SectionHead eyebrow="How we work" title="Care first, always." it="always." />
        <div className="grid g3 work-cards">{[['Care first', 'We build for people on their hardest days, so we move with care.'], ['Calm by design', 'Quiet interfaces, honest words and nothing that rushes you.'], ['Small and kind', 'A small team that listens, shares the load and grows together.']].map(([t, d], i) => <div key={t} className="approach-card" style={{ background: ['var(--sage)', 'var(--apricot)', 'var(--rose)'][i], minHeight: 200 }}><small>0{i + 1}</small><b style={{ fontStyle: 'normal', fontSize: 30 }}>{t}</b><span>{d}</span></div>)}</div>
      </div></section>
      <section className="section bg-sand" id="roles"><div className="wrap">
        <SectionHead eyebrow="Open roles" title="Roles open right now." it="right now." />
        {ROLES.length ? <div className="stack gap-12">{ROLES.map((r) => <div key={r.title} className="card row between"><div><b className="h4">{r.title}</b><p className="small soft">{r.team} · {r.location} · {r.type}</p></div><a href="#apply" className="link">Apply <Icon name="arrow" /></a></div>)}</div>
          : <div className="card stack gap-8 center" style={{ padding: 48 }}><Icon name="feather" size={28} /><b className="h4">No open roles right now</b><p className="soft">You can still send a note below and we will keep it on file.</p></div>}
      </div></section>
      <section className="section bg-ivory" id="apply"><div className="wrap contact-form-row">
        <div className="stack gap-24"><SectionHead eyebrow="Apply or say hello" title="Tell us about you." it="about you." sub="Share a link to your work and a few words. We read every note." /><img src="/img/cozy/illoQuillBook.png" alt="" width="80" height="80" /></div>
        <MessageForm kind="careers" extra={[['role', 'Role you are interested in', 'Role title or General'], ['link', 'Resume or portfolio link', 'https://']]} bodyLabel="A few words about you" bodyPlaceholder="Tell us a little about yourself" consent="I agree to Paniquill storing my details to contact me about roles." submit="Send" />
      </div></section>
    </>
  );
}

import { notFound } from 'next/navigation';
import Image from 'next/image';
import Icon from '@/components/shared/Icon';
import { Crumbs, SectionHead, TherapistCard, Title } from '@/components/shared/ui';
import Booking from '@/components/site/Booking';
import { safeApi, rupees } from '@/lib/api';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const d = await safeApi(`/therapists/${slug}`, null, { revalidate: 0 });
  return d ? { title: d.therapist.name + ', therapist' } : {};
}

export default async function TherapistPage({ params }) {
  const { slug } = await params;
  const [d, all] = await Promise.all([safeApi(`/therapists/${slug}`, null, { revalidate: 0 }), safeApi('/therapists', { therapists: [] }, { revalidate: 0 })]);
  if (!d) notFound();
  const t = d.therapist;
  const initials = (t.name || 'PQ').split(/\s+/).filter(Boolean).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
  const infoItems = [
    t.languages?.length ? ['chat', 'Languages', t.languages.join(', ')] : null,
    t.sessionMinutes ? ['clock', 'Session', `${t.sessionMinutes} minutes`] : null,
    t.showPrice && t.price ? ['sparkle', 'Fee', rupees(t.price)] : null,
  ].filter(Boolean);
  return (
    <>
      <section className="section bg-sand craft" style={{ paddingTop: 40 }}>
        <div className="wrap">
          <Crumbs items={[['Home', '/'], ['Therapy', '/therapy'], [t.name]]} />
          <div className="profile-row">
            <div className="profile-photo">
              {t.photo ? (
                <Image src={t.photo} alt={t.name} fill priority sizes="(max-width: 1024px) 100vw, 300px" />
              ) : (
                <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', background: 'var(--apricot)', borderRadius: 'inherit' }}>
                  <span style={{ width: 96, height: 96, borderRadius: '999px', background: 'var(--paper)', display: 'grid', placeItems: 'center', font: '500 32px var(--serif)', color: 'var(--ink)' }}>{initials}</span>
                </div>
              )}
            </div>
            <div className="stack gap-20">
              <span className="pill sage" style={{ alignSelf: 'flex-start' }}><Icon name="shield" />Verified partner therapist</span>
              <h1 className="h1">{t.name}</h1>
              {(t.qualification || t.years || t.city) && (
                <p className="small muted">
                  {[t.qualification, t.years ? `${t.years} years of practice` : '', t.city].filter(Boolean).join(' · ')}
                </p>
              )}
              {t.specialities?.length > 0 && (
                <div className="wrap-row">{t.specialities.map((s) => <span key={s} className="pill">{s}</span>)}</div>
              )}
              {infoItems.length > 0 && (
                <div className="grid g3" style={{ gap: 12 }}>
                  {infoItems.map(([i, k, v]) => <div key={k} className="info-box"><span><Icon name={i} /></span><p><small>{k}</small><b>{v}</b></p></div>)}
                </div>
              )}
              {t.bio && <p className="profile-bio">{t.bio}</p>}
              <div className="wrap-row" style={{ gap: 12 }}>
                <a href="#book" className="btn btn-primary">{t.discoveryEnabled === false ? 'View availability' : 'Book free 15 min call'}<Icon name="arrow" /></a>
              </div>
            </div>
          </div>
        </div>
        <span className="watermark" aria-hidden="true">listen</span>
      </section>

      <section className="section bg-sand" id="book" style={{ paddingTop: 48 }}>
        <div className="wrap">
          <SectionHead eyebrow="Availability" title="Pick a time that suits you." it="suits you." sub="Real availability from the therapist. Times shown in IST. Free cancellation up to 24 hours before." />
          <Booking therapist={t} slots={d.slots} />
        </div>
      </section>

      <section className="section bg-ivory">
        <div className="wrap">
          <SectionHead eyebrow="What to expect" title="Gentle from start to finish." it="Gentle" />
          <div className="grid g3">{[['Pick a time', 'Choose a slot that suits your day.'], ['Pay securely', 'Online payment, confirmed by email.'], ['Join by video', 'From your account, with a gentle reminder before.']].map(([a, b], i) => <div key={a} className="expect-card"><b>0{i + 1}</b><p><strong>{a}</strong><span>{b}</span></p></div>)}</div>
        </div>
      </section>

      <section className="section bg-paper">
        <div className="wrap">
          <SectionHead eyebrow="You may also like" title="Other therapists." it="therapists." right={<a href="/therapy#therapists" className="link">See all therapists <Icon name="arrow" /></a>} />
          <div className="grid g3">{all.therapists.filter((x) => x.slug !== t.slug).map((x) => <TherapistCard key={x.slug} t={x} />)}</div>
        </div>
      </section>
    </>
  );
}

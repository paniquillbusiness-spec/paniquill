import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { Crumbs, SectionHead } from '@/components/shared/ui';
import { safeApi } from '@/lib/api';

export const metadata = { title: 'About', description: 'Paniquill blends gentle technology, human understanding and mindful journaling to help you slow down, reflect and breathe a little easier.' };

const STRIP = [['/img/reading.webp', 'arch'], ['/img/community1.webp', 'rect'], ['/img/workshop1.webp', 'tall'], ['/img/workshop4.webp', 'rect'], ['/img/workshop2.webp', 'arch']];

export default async function About() {
  const { therapists } = await safeApi('/therapists', { therapists: [] }, { revalidate: 0 });
  return (
    <>
      <section className="about-hero craft">
        <span className="watermark" aria-hidden="true">story</span>
        <div className="wrap stack gap-16" style={{ alignItems: 'center', textAlign: 'center' }}>
          <Crumbs items={[['Home', '/'], ['About']]} />
          <p className="eyebrow">About Paniquill</p>
          <h1 className="display" style={{ fontSize: 68 }}>Turning panic into pages, <span style={{ display: 'block' }}>and <em className="it">pages into peace.</em></span></h1>
          <p className="body-l max-560">Paniquill blends gentle technology, human understanding and mindful journaling to help you slow down, reflect and breathe a little easier.</p>
        </div>
        <div className="about-strip" aria-hidden="true">{STRIP.map(([src, shape], i) => <div key={i} className={shape}><Image src={src} alt="" fill sizes="25vw" priority={i < 3} /></div>)}</div>
      </section>

      <section className="section bg-ivory">
        <div className="wrap story-row">
          <div className="story-collage">
            <div className="a"><Image src="/img/workshop5.webp" alt="A Paniquill journaling session" fill sizes="(max-width: 1024px) 70vw, 320px" /></div>
            <div className="b"><Image src="/img/community2.webp" alt="The Paniquill community together" fill sizes="(max-width: 1024px) 50vw, 220px" /></div>
          </div>
          <div className="stack gap-20">
            <p className="eyebrow">Our story</p>
            <h2 className="h2">Began as a journal. Grew into a <em className="it">safe space.</em></h2>
            <p className="soft">Paniquill began as a heartfelt attempt to make anxiety management feel gentler, more personal and more human. It is more than journaling: it is about slowing down, reflecting and finding calm amid chaos.</p>
            <p className="soft">In a world where millions silently struggle with stress and anxiety, Paniquill aims to be your safe space, where you can turn panic into pages and reflection into healing.</p>
            <ul className="deeper-list">{['Understand your emotional triggers', 'Build self awareness and acceptance', 'Track your moods and patterns over time', 'Cultivate mindfulness and emotional balance'].map((x) => <li key={x}><i style={{ background: 'var(--sand)' }}><Icon name="feather" /></i>{x}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="section bg-navy">
        <div className="wrap mission-row">
          <div className="stack gap-16"><p className="eyebrow" style={{ color: 'var(--apricot)' }}>Our mission</p><span className="mission-icon"><Icon name="heart" /></span></div>
          <blockquote>To give people a structured, supportive journaling experience that builds lasting habits of <em>mindfulness, reflection and emotional regulation</em>, while spreading awareness about mental health and holistic wellbeing.</blockquote>
        </div>
      </section>

      <section className="section bg-sand">
        <div className="wrap stack gap-48">
          <SectionHead eyebrow="Our approach" title="Science meets soul." it="soul." sub="Three gentle movements that shape everything we make." />
          <div className="grid g3">{[['Reflect', 'Guided journaling tools for self awareness.', 'book', 'var(--sage)'], ['Reframe', 'CBT inspired prompts and reflections.', 'sparkle', 'var(--apricot)'], ['Reconnect', 'Therapy and companion tools for ongoing support.', 'users', 'var(--rose)']].map(([t, d, k, c], i) => (
            <div key={t} className="approach-card" style={{ background: c }}><div className="row between"><small>0{i + 1}</small><i><Icon name={k} /></i></div><b>{t}</b><span>{d}</span></div>
          ))}</div>
        </div>
      </section>

      <section className="section bg-ivory">
        <div className="wrap stack gap-48">
          <SectionHead eyebrow="Community" title="Moments from our community sessions." it="community sessions." />
          <div className="moments">{[['/img/workshop1.webp', -2], ['/img/community1.webp', 1.5], ['/img/workshop4.webp', -1], ['/img/workshop2.webp', 2]].map(([src, r], i) => <div key={src} style={{ transform: `rotate(${r}deg)`, marginTop: i % 2 ? 24 : 0 }}><Image src={src} alt="A Paniquill community session" fill sizes="(max-width: 640px) 50vw, 25vw" /></div>)}</div>
        </div>
      </section>

      <section className="section bg-rose">
        <div className="wrap stack gap-48">
          <SectionHead eyebrow="Our therapists" title="The minds and hearts behind Paniquill." it="minds and hearts" right={<Link href="/therapy#therapists" className="link">Meet all therapists <Icon name="arrow" /></Link>} />
          <div className="grid g4 keep2 about-team">
            {therapists.slice(0, 3).map((t) => (
              <Link key={t.slug} href={`/therapy/${t.slug}`} className="team-card"><div>{t.photo && <Image src={t.photo} alt={t.name} fill sizes="(max-width: 640px) 100vw, 25vw" />}</div><b>{t.name}</b><span>{t.qualification}</span></Link>
            ))}
            <div className="join-card"><img src="/img/cozy/illoPlantClay.png" alt="" /><b>Are you a therapist?</b><span>Join our partner network and meet people looking for gentle, steady care.</span><Link href="/careers" className="link" style={{ color: 'var(--apricot)' }}>Join as a therapist <Icon name="arrow" /></Link></div>
          </div>
        </div>
      </section>

      <section className="section bg-paper">
        <div className="wrap author-row">
          <div className="author-arch"><Image src="/img/author.webp" alt="Tejaswini Akula, author and founder of Paniquill" fill sizes="(max-width: 1024px) 100vw, 360px" /></div>
          <div className="stack gap-20">
            <img src="/img/cozy/illoQuillBook.png" alt="" width="64" height="64" />
            <p className="eyebrow">A note from the author</p>
            <blockquote className="author-quote">“I wrote Paniquill to be a companion for anyone who does not know where to start, a place to turn panic into writing, one page at a time.”</blockquote>
            <div><b className="author-sign">Tejaswini Akula</b><p className="small muted">Author and founder, Paniquill</p></div>
          </div>
        </div>
      </section>

      <section className="section bg-plum on-dark">
        <div className="wrap stack gap-20" style={{ alignItems: 'center', textAlign: 'center' }}>
          <p className="eyebrow">Your next step</p>
          <h2 className="h2" style={{ color: 'var(--ivory)' }}>Begin your <em className="it" style={{ color: 'var(--apricot)' }}>calm journey</em> today.</h2>
          <p>Write your first page, or talk to someone who understands.</p>
          <div className="wrap-row" style={{ gap: 16, justifyContent: 'center' }}><Link href="/shop/journal" className="btn btn-dark">Start journaling<Icon name="arrow" /></Link><Link href="/therapy" className="link" style={{ color: 'var(--apricot)' }}>Book a therapy session <Icon name="arrow" /></Link></div>
        </div>
      </section>
    </>
  );
}

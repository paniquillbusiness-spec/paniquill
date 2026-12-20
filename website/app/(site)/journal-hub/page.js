import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { Crumbs, SectionHead } from '@/components/shared/ui';
import { rupees, safeApi } from '@/lib/api';
import h from '@/components/home/home.module.css';

export const metadata = { title: 'Journal Hub', description: 'A gentle, private space to learn about anxiety, check in with yourself and write. Try it free for 7 days.' };

const BARS = [['M', 46, 'var(--sage)'], ['T', 70, 'var(--apricot)'], ['W', 36, 'var(--rose)'], ['T', 84, 'var(--apricot)'], ['F', 60, 'var(--sage)'], ['S', 94, 'var(--apricot)'], ['S', 76, 'var(--clay)']];
const Bars = ({ scale = 1 }) => <div className={h.bars} style={{ height: 130 * scale }}>{BARS.map(([d, v, c], i) => <span key={i}><i style={{ height: v * scale, background: c }} />{d}</span>)}</div>;

export default async function JournalHub() {
  const [{ posts }, rawPlans, { products }] = await Promise.all([
    safeApi('/posts', { posts: [] }, { revalidate: 0 }),
    safeApi('/plans', [], { revalidate: 0 }),
    safeApi('/products', { products: [] }, { revalidate: 0 }),
  ]);

  const plans = Array.isArray(rawPlans) ? rawPlans : rawPlans?.plans || [];
  const journal = products.find((p) => p.slug === 'journal') || products[0];
  const articles = posts.slice(0, 3);

  const fmtPeriod = (d) => (d === 30 ? 'per month' : d === 90 ? 'per quarter' : d === 365 ? 'per year' : `for ${d} days`);
  const planCards = [
    [
      'Free trial',
      '₹0',
      'for 7 days',
      ['Every Hub tool unlocked', 'Mood Mirror & Anxiety Meter', 'Private encrypted entries'],
      'Start free',
      '/signup',
      false,
      null,
    ],
    ...plans.slice(0, 2).map((p, idx) => [
      p.name,
      rupees(p.pricePaise),
      fmtPeriod(p.periodDays),
      Array.isArray(p.features) && p.features.length
        ? p.features
        : ['Unlimited reflection prompts', 'Monthly PDF progress report', 'AI Companion access'],
      `Choose ${p.name}`,
      '/account/plan',
      idx === 0,
      idx === 0 ? (p.badge || 'Most loved') : null,
    ]),
  ];

  return (
    <>
      <section className="hub-hero craft">
        <span className="watermark" aria-hidden="true">pages</span>
        <div className="wrap hub-hero-row">
          <div className="stack gap-20">
            <Crumbs items={[['Home', '/'], ['Journal Hub']]} />
            <p className="eyebrow">Journal Hub · 7 days free</p>
            <h1 className="display" style={{ fontSize: 68 }}>Turn panic into pages, <em className="it" style={{ display: 'block' }}>one page at a time.</em></h1>
            <p className="body-l soft max-560">A gentle space to learn about anxiety, understand your inner world and use tools that support your wellbeing, at your own pace.</p>
            <div className="wrap-row" style={{ gap: 12 }}><Link href="/signup" className="btn btn-primary">Start my free trial<Icon name="arrow" /></Link><Link href="/free-tools" className="btn btn-secondary">Try free tools</Link></div>
          </div>
          <div className="hub-collage" aria-hidden="true">
            <div className="prompt"><small>TODAY&apos;S PROMPT</small><q>What is one worry you can set down today?</q><span>05:00 soft timer</span></div>
            <span className="private">Only you can see this</span>
            <div className="week"><small>THIS WEEK</small><Bars scale={0.8} /></div>
            <span className="meter">Anxiety Meter: Low</span>
          </div>
        </div>
      </section>

      <section className="section bg-ivory">
        <div className="wrap stack gap-48">
          <SectionHead eyebrow="Understanding anxiety" title="Learn gently, at your own pace." it="gently," right={<Link href="/blog" className="link">All articles <Icon name="arrow" /></Link>} />
          <div className="grid g3">
            {articles.map((p) => (
              <Link key={p.slug} href={`/blog/${p.slug}`} className="article-card">
                <div><Image src={p.cover || '/img/stressedDesk.webp'} alt={p.title} fill sizes="(max-width: 640px) 100vw, 33vw" /></div>
                <h3>{p.title}</h3>
                <p>{p.subtitle || 'Gentle guidance for navigating anxious moments with clarity.'}</p>
                <span className="link">Read more <Icon name="arrow" /></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section bg-rose">
        <div className="wrap why-row">
          <div className="stack gap-16"><p className="eyebrow">Why journaling helps</p><h2 className="h2">Small pages, <em className="it">real relief.</em></h2><p className="soft">Writing gives anxious thoughts somewhere to land. Over time, the page becomes a quiet place you can come back to.</p></div>
          <div className="why-grid">{[['sparkle', 'Slows racing thoughts'], ['heart', 'Helps process emotions'], ['feather', 'Encourages emotional release'], ['mirror', 'Builds emotional clarity'], ['book', 'Self awareness without judgment'], ['clock', 'Reduces mental clutter']].map(([k, t]) => <span key={t}><i><Icon name={k} /></i>{t}</span>)}</div>
        </div>
      </section>

      <section className={`section ${h.hub} ${h.onDark}`}>
        <div className="wrap stack gap-48">
          <div className={h.headRow}>
            <div className={h.head}><p className="eyebrow">Free tools</p><h2>Check in with yourself, <em>gently</em> and privately.</h2><p className={h.sub}>You do not need to buy anything to begin.</p></div>
            <Link href="/signup" className="btn btn-dark">Start my free trial<Icon name="arrow" /></Link>
          </div>
          <div className="hub-tools">
            <div className={h.tile}><p className="eyebrow">Check in</p><h3>Anxiety Meter</h3><p>Seven private questions and a gentle summary of how you are doing.</p>
              <div className={h.dial} style={{ transform: 'scale(.85)', transformOrigin: 'left top', marginBottom: -28 }}><img src="/img/cozy/dial.svg" alt="" style={{ position: 'absolute', left: 20, top: 10, width: 260, height: 140 }} /><img src="/img/cozy/needle.svg" alt="" style={{ position: 'absolute', left: 50, top: 40, width: 200, height: 200, transform: 'rotate(-62deg)' }} /><b>Low</b></div>
              <Link href="/free-tools/anxiety-meter" className={h.tileLink}>Take the test<Icon name="arrow" /></Link></div>
            <div className={h.tile}><p className="eyebrow">Track</p><h3>Mood Mirror</h3><p>Tap how you feel each day and watch your week take shape.</p>
              <div className={h.weekBox} style={{ alignItems: 'center' }}><Bars /></div>
              <Link href="/free-tools/mood-mirror" className={h.tileLink}>Check in today<Icon name="arrow" /></Link></div>
            <div className={h.tile}><p className="eyebrow">Write</p><h3>Reflection Prompts</h3><p>Short, guided questions to help you pause and reflect.</p>
              <div className={h.promptCard}><q>What would you tell a friend who felt this way?</q><span><Icon name="clock" />5:00 soft timer</span></div>
              <Link href="/free-tools/reflection-prompts" className={h.tileLink}>Start writing<Icon name="arrow" /></Link></div>
            <div className={h.tile}><p className="eyebrow">Peek</p><h3>Sample Journal Pages</h3><p>See how guided journaling feels before you commit.</p>
              <div className={h.spreadPhoto} style={{ height: 220 }}><img src="/img/cozy/journalSpread.webp" alt="" loading="lazy" /></div>
              <Link href="/free-tools/sample-pages" className={h.tileLink}>Peek inside<Icon name="arrow" /></Link></div>
          </div>
        </div>
      </section>

      <section className="section bg-ivory" id="plans">
        <div className="wrap stack gap-48">
          <SectionHead center eyebrow="Plans" title="Simple plans after your free week." it="free week." sub="Try every tool free for 7 days. Cancel any time." />
          <div className="grid g3 plans">
            {planCards.map(([n, p, per, items, cta, href, hot, badge]) => (
              <div key={n} className={`plan ${hot ? 'hot' : ''}`}>
                <div className="row between"><p className="eyebrow">{n}</p>{badge && <span className="pill plum" style={{ padding: '4px 10px', fontSize: 12 }}>{badge}</span>}</div>
                <p className="plan-price"><b>{p}</b><span>{per}</span></p>
                <ul>{items.map((x) => <li key={x}><Icon name="sparkle" />{x}</li>)}</ul>
                <Link href={href} className={`btn ${hot ? 'btn-primary' : 'btn-secondary'}`}>{cta}{hot && <Icon name="arrow" />}</Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section bg-sand">
        <div className="wrap deeper-row">
          <div className="deeper-photo"><Image src={journal?.images?.[1] || '/img/cozy/journalCover.webp'} alt={journal?.name || 'The Anxiety Management Journal'} fill sizes="(max-width: 1024px) 100vw, 420px" /></div>
          <div className="stack gap-20">
            <p className="eyebrow">Go deeper</p>
            <h2 className="h2">Start your <em className="it">journaling journey</em> today.</h2>
            <p className="soft">If the free tools feel helpful and you want steadier support, the Anxiety Management Journal gives you a gentle 90 day framework.</p>
            <ul className="deeper-list">{['Support emotional awareness', 'Reduce overwhelm', 'Build a regular journaling habit', 'Feel more grounded over time'].map((x) => <li key={x}><i><Icon name="feather" /></i>{x}</li>)}</ul>
            <div className="wrap-row" style={{ gap: 14 }}><Link href="/shop/journal" className="btn btn-primary">Explore journals<Icon name="arrow" /></Link><span className="small muted">{journal ? rupees(journal.price) : '₹2,500'} · Free shipping</span></div>
          </div>
        </div>
      </section>

      <section className="section bg-ivory">
        <div className="wrap stack gap-48">
          <SectionHead eyebrow="Need more personal support?" title="Some days need a human." it="a human." sub="Some people benefit from more customised guidance and ongoing support." right={<div className="wrap-row" style={{ gap: 12 }}><Link href="/therapy" className="btn btn-primary">Explore therapy<Icon name="arrow" /></Link><Link href="/contact" className="btn btn-secondary">Talk to us</Link></div>} />
          <div className="grid g3">{[['users', 'Tailored support', 'Every session adapts to your needs, comfort level and personal journey.', 'var(--sage)'], ['heart', 'Personalised care', 'Support that feels aligned with you: gentle, flexible and responsive.', 'var(--apricot)'], ['clock', 'Ongoing guidance', 'Consistent support to help you navigate emotions and patterns over time.', 'var(--rose)']].map(([k, t, d, c]) => (
            <div key={t} className="human-card" style={{ background: c }}><i><Icon name={k} /></i><b>{t}</b><span>{d}</span></div>
          ))}</div>
        </div>
      </section>

      <section className="section quote-band">
        <div className="wrap stack gap-24" style={{ alignItems: 'center', textAlign: 'center' }}>
          <img src="/img/cozy/illoQuillBook.png" alt="" className="quote-illo" />
          <blockquote>“You do not have to understand everything today. You do not have to heal all at once. Learning, noticing and writing is already a meaningful beginning.”</blockquote>
          <Link href="/signup" className="btn btn-dark">Begin with a free week<Icon name="arrow" /></Link>
        </div>
      </section>
    </>
  );
}

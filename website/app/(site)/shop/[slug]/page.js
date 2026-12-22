import { notFound } from 'next/navigation';
import Icon from '@/components/shared/Icon';
import { Crumbs, Title, SectionHead, ProductCard, Photo } from '@/components/shared/ui';
import Gallery from '@/components/site/Gallery';
import Stories from '@/components/home/Stories';
import PeekCarousel from '@/components/site/PeekCarousel';
import BuyBox from '@/components/site/BuyBox';
import { safeApi, rupees } from '@/lib/api';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const d = await safeApi(`/products/${slug}`, null, { revalidate: 0 });
  return d ? { title: d.product.name, description: d.product.tagline, openGraph: { images: [d.product.images[0]] } } : {};
}

const INSIDE = {
  journal: { title: 'Inside the journal.', sub: 'Three monthly chapters, from mindfulness techniques to finding peace through acceptance and surrender.', items: [['feather', 'Daily prompts', 'Gentle questions that meet you where you are'], ['book', 'Anxiety worksheets', 'Name your triggers, patterns and what helps'], ['clock', 'Mindfulness exercises', 'Breathwork, body scans and sensory check ins'], ['heart', 'Reflection pages', 'Look back each month and see how far you came']] },
  careinabox: { title: 'Inside the box.', sub: 'Small, thoughtful things that say I am thinking of you.', items: [['gift', 'Gift box', 'Packed by hand, ready to give'], ['heart', 'Keepsake cards', 'Kind words for the harder days'], ['feather', 'Mindful moments', 'Small rituals to help you slow down'], ['sparkle', 'Cheerful extras', 'Little surprises to smile at']] },
  bundle: { title: 'What is in the bundle.', sub: 'One gift for the start of a calmer journey.', items: [['book', 'The journal', '90 days of guided pages'], ['gift', 'Care in a Box', 'The full gift box of keepsakes'], ['heart', 'Keepsakes', 'Affirmations card, bookmark and sticker'], ['feather', 'Gift ready', 'Add a personal note at checkout']] }
};

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const [d, all] = await Promise.all([
    safeApi(`/products/${slug}`, null, { revalidate: 0 }),
    safeApi('/products', { products: [] }, { revalidate: 0 }),
  ]);
  if (!d) notFound();
  const p = d.product;
  const inside = INSIDE[p.slug] || INSIDE.journal;
  return (
    <>
      <section className="section bg-ivory" style={{ paddingTop: 40 }}>
        <div className="wrap">
          <Crumbs items={[['Home', '/'], ['Shop', '/shop'], [p.name]]} />
          <div className="split" style={{ alignItems: 'start', marginTop: 24 }}>
            <Gallery images={p.images} name={p.name} badge={p.badge} />
            <div className="stack gap-20 sticky-side">
              {p.badge && <span className="pill rose" style={{ alignSelf: 'flex-start' }}><Icon name="sparkle" />{p.badge}</span>}
              <h1 className="h1">{p.name}</h1>
              <p className="quote" style={{ fontSize: 26, color: 'var(--terracotta)' }}>{p.tagline}</p>
              <div className="row gap-16"><span className="h2">{rupees(p.price)}</span><span className="pill sage"><Icon name="truck" />Free shipping across India</span></div>
              <p className="soft">{p.description}</p>
              {p.details && <p className="small muted" style={{ borderBottom: '1px solid var(--line)', paddingBottom: 18 }}>{p.details}</p>}
              <BuyBox slug={p.slug} inStock={p.inStock} stock={p.stock} />
            </div>
          </div>
        </div>
      </section>

      <section className="section bg-sand">
        <div className="wrap stack gap-48">
          <SectionHead eyebrow="What you get" title={inside.title} it={inside.title.split(' ').slice(-1)[0]} sub={inside.sub} />
          <div className="grid g4 keep2 reveal">{inside.items.map(([, t, dsc], i) => (
            <div key={t} className="inside-card" style={{ background: ['var(--sage)', 'var(--apricot)', 'var(--rose)', 'var(--paper)'][i] }}><b>{String(i + 1).padStart(2, '0')}</b><h3>{t}</h3><span>{dsc}</span></div>
          ))}</div>
        </div>
      </section>

      <section className="section bg-plum on-dark">
        <PeekCarousel pages={p.slug === 'journal' ? undefined : p.slug === 'careinabox' ? p.images.slice(1).concat(p.images[0]).map((src) => [src, p.name]) : [['/img/boxJ.webp', 'The bundle box'], ['/img/careBox.webp', 'Care in a Box'], ['/img/spread.webp', 'A journal spread'], ['/img/jpage.webp', 'A reflection page'], ['/img/reading.webp', 'Reading the journal']]} />
      </section>

      <section className="section bg-ivory">
        <div className="wrap who-row">
          <div className="stack gap-24">
            <p className="eyebrow">Who is this for</p>
            <h2 className="h2">Made for anyone who needs a <em className="it">gentle place</em> to begin.</h2>
            <div className="wrap-row">{[['book', 'Students'], ['sparkle', 'Overthinkers'], ['clock', 'Busy professionals'], ['heart', 'Anyone living with anxiety'], ['users', 'Someone you want to care for']].map(([k, t]) => <span key={t} className="pill"><Icon name={k} />{t}</span>)}</div>
          </div>
          <img src="/img/cozy/illoPlantClay.png" alt="" className="who-illo" />
        </div>
      </section>

      <section className="section bg-rose">
        <div className="wrap stack gap-64">
          <SectionHead eyebrow="What our readers say" title="In their own words." it="own words." />
          <Stories />
        </div>
      </section>

      <section className="section bg-paper">
        <div className="wrap stack gap-48">
          <SectionHead eyebrow="Keep exploring" title="You may also like." it="also like." right={<a className="link" href="/shop">Back to shop <Icon name="arrow" /></a>} />
          <div className="grid g2 also-like">{all.products.filter((x) => x.slug !== p.slug).slice(0, 2).map((x) => <ProductCard key={x.slug} p={x} />)}</div>
        </div>
      </section>
    </>
  );
}

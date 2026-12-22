import Image from 'next/image';
import Link from 'next/link';
import Stories from '@/components/home/Stories';
import Icon from '@/components/shared/Icon';
import { Banner, Crumbs, Title, Btn, SectionHead, Photo } from '@/components/shared/ui';
import ShopGrid from '@/components/site/ShopGrid';
import FaqAccordion from '@/components/site/FaqAccordion';
import { safeApi, rupees } from '@/lib/api';

export const metadata = { title: 'Shop', description: 'Mindful journals and thoughtful gifts, packed by hand in Bangalore and delivered free across India.' };

const FAQ = [
  ['How long does delivery take?', 'Orders are packed by hand in Bangalore and usually arrive in 3–5 business days across India. You will get an email when your order ships.'],
  ['Is shipping free?', 'Yes. Shipping is free across India.'],
  ['Can I send it as a gift?', 'Yes. Add a personal note at checkout and ship straight to their address. Prices are not shown on the invoice inside the box.'],
  ['What if something arrives damaged?', 'We offer a 7-day free replacement or full refund for any damaged or defective item. Write to support@paniquill.com with a photo and we will make it right.']
];

export default async function Shop() {
  const { products } = await safeApi('/products', { products: [] }, { revalidate: 0 });
  const journal = products.find((p) => p.slug === 'journal');
  const bundle = products.find((p) => p.slug === 'bundle');
  return (
    <>
      <Banner bg="bg-sand">
        <div className="split shop-hero-split">
          <div className="stack gap-20">
            <Crumbs items={[['Home', '/'], ['Shop']]} />
            <p className="eyebrow">The Paniquill shop</p>
            <h1 className="display">Your healing, <em className="it" style={{ display: 'block' }}>your way.</em></h1>
            <p className="body-l soft max-560">Mindful journals and thoughtful gifts, packed by hand in Bangalore and delivered free across India.</p>
            <div className="wrap-row">{[['truck', 'Free shipping'], ['lock', 'Secure online payment'], ['heart', 'Gift notes']].map(([k, t]) => <span key={t} className="pill"><Icon name={k} />{t}</span>)}</div>
            <div className="wrap-row" style={{ gap: 16 }}><Btn href="/shop/bundle">Shop the bundle</Btn><a href="#products" className="link">See all products <Icon name="arrow" /></a></div>
          </div>
          <div className="shop-hero-arch">
            <div><Image src={bundle?.images?.[1] || bundle?.images?.[0] || '/img/sceneBundlePeach.webp'} alt={bundle?.name || 'Complete Healing Bundle'} fill priority sizes="(max-width: 1024px) 100vw, 50vw" /></div>
            <div className="tag-wrap">
              {journal && <Link href="/shop/journal" className="tag"><b>{journal.name}</b><span>{rupees(journal.price)} <Icon name="arrow" /></span></Link>}
              <span className="dot" aria-hidden="true" />
            </div>
            {bundle && <Link href="/shop/bundle" className="chip">{bundle.name} · {rupees(bundle.price)}</Link>}
          </div>
        </div>
      </Banner>

      <section className="section bg-ivory" id="products">
        <div className="wrap">
          <ShopGrid products={products} />
        </div>
      </section>

      {bundle && (
        <section className="section bundle-band">
          <div className="wrap split reveal">
            <Photo src={bundle.images?.[0] || '/img/sceneBundle.webp'} alt={bundle.name} ratio="540 / 420" />
            <div className="stack gap-20">
              <p className="eyebrow" style={{ color: 'var(--apricot)' }}>{bundle.badge || 'Best value'}</p>
              <Title as="h2" className="h1" text={bundle.name} it="Healing" />
              <p className="body-l">{bundle.description}</p>
              <div className="bundle-items">{[['book', 'Anxiety Management Journal', '90 days of guided pages'], ['heart', 'Care in a Box', 'Keepsake cards and cheerful extras'], ['feather', 'Paw print bookmark', 'For the page you paused on']].map(([k, t, d]) => (
                <div key={t}><i><Icon name={k} /></i><p><b>{t}</b><span>{d}</span></p></div>
              ))}</div>
              <div className="bundle-price"><b>{rupees(bundle.price)}</b><span>Free shipping across India</span></div>
              <div className="wrap-row" style={{ gap: 16 }}><Btn href="/shop/bundle" kind="dark">Add bundle to bag</Btn><Link href="/shop/bundle" className="link" style={{ color: 'var(--apricot)' }}>See what is inside <Icon name="arrow" /></Link></div>
            </div>
          </div>
        </section>
      )}

      <section className="section tight bg-ivory">
        <div className="wrap grid g4 keep2">
          {[['feather', 'Thoughtfully designed', 'Every page and keepsake chosen with care'], ['shield', 'Therapist approved', 'Prompts shaped with mental health experts'], ['truck', 'Pan India delivery', 'Free shipping to every pincode we reach'], ['heart', 'Packed by hand', 'In the Paniquill gift box, ready to give']].map(([k, t, d]) => (
            <div key={t} className="value-card"><span className="icon-circle" style={{ background: 'var(--sand)' }}><Icon name={k} /></span><b>{t}</b><span>{d}</span></div>
          ))}
        </div>
      </section>

      <section className="section gift-band">
        <div className="wrap split reveal">
          <div className="stack gap-20">
            <p className="eyebrow">Gifting</p>
            <Title text="Send calm to someone you love." it="someone you love." />
            <p className="body-l soft">Add a personal note at checkout, ship straight to their door and hide prices on the invoice.</p>
            <div className="gift-steps">{['Add a personal note', 'Ship to their address', 'Hide prices on the invoice'].map((t, i) => <div key={t}><b>0{i + 1}</b>{t}</div>)}</div>
            <Btn href="/shop/careinabox" style={{ alignSelf: "flex-start" }}>Send a gift</Btn>
          </div>
          <div className="gift-collage">
            <div className="a"><Image src="/img/giftWrap.webp" alt="A Paniquill gift being wrapped" fill sizes="(max-width: 1024px) 60vw, 30vw" /></div>
            <div className="b"><Image src="/img/careBox.webp" alt="Care in a Box with keepsakes" fill sizes="(max-width: 1024px) 40vw, 20vw" /></div>
            <img src="/img/cozy/illoQuillBook.png" alt="" className="illo" />
          </div>
        </div>
      </section>

      <section className="section bg-paper">
        <div className="wrap stack gap-64">
          <SectionHead eyebrow="What our readers say" title="Loved by journalers." it="journalers." />
          <Stories />
        </div>
      </section>

      <section className="section bg-ivory">
        <div className="wrap faq-row">
          <SectionHead eyebrow="Orders" title="Before you order." it="order." sub="Still unsure? Write to support@paniquill.com." />
          <FaqAccordion items={FAQ} defaultOpen={0} variant="sub" />
        </div>
      </section>
    </>
  );
}

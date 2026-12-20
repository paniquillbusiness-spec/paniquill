import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { Banner, Crumbs, Title } from '@/components/shared/ui';
import { Newsletter } from '@/components/site/Footer';
import BlogList from '@/components/site/BlogList';
import { safeApi } from '@/lib/api';

export const metadata = { title: 'Blog', description: 'Gentle reads on anxiety, sleep, self care and journaling.' };

export default async function Blog() {
  const { posts } = await safeApi('/posts', { posts: [] }, { revalidate: 0 });
  const [lead, ...rest] = posts;
  return (
    <>
      <Banner word="read" bg="bg-sand">
        <div className="stack gap-16 max-760" style={{ marginBottom: 40 }}>
          <Crumbs items={[['Home', '/'], ['Blog']]} />
          <p className="eyebrow">The Paniquill blog</p>
          <Title as="h1" className="h1" text="Read, reflect, breathe." it="breathe." />
          <p className="soft">Gentle reads on anxiety, healing and the small habits that help.</p>
        </div>
        {lead && (
          <Link href={`/blog/${lead.slug}`} className="featured-post">
            <div className="img"><Image src={lead.cover || '/img/nightAwake.webp'} alt="" fill priority sizes="(max-width: 1024px) 100vw, 50vw" /></div>
            <div className="body">
              <div className="wrap-row"><span className="pill navy-pill">Featured</span>{lead.category && <span className="pill rose-pill">{lead.category}</span>}</div>
              <h2 className="h1" style={{ fontSize: 44 }}>{lead.title}</h2>
              <p className="soft">{lead.subtitle}</p>
              <p className="small muted row gap-8"><span className="avatar-xs">PQ</span>{lead.author_name || 'Paniquill team'} · {lead.minutes || 6} min read</p>
              <span className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Read article<Icon name="arrow" /></span>
            </div>
          </Link>
        )}
      </Banner>
      <section className="section bg-ivory"><div className="wrap"><BlogList posts={rest} /></div></section>
      <section className="section bg-plum on-dark" style={{ paddingTop: 64, paddingBottom: 64 }}>
        <div className="wrap split" style={{ alignItems: 'center' }}>
          <div className="stack gap-12"><p className="eyebrow">Letters, not spam</p><h2 className="h2" style={{ color: 'var(--ivory)' }}>One <em className="it" style={{ color: 'var(--apricot)' }}>gentle prompt</em> and one useful read, now and then.</h2></div>
          <Newsletter id="be" />
        </div>
      </section>
    </>
  );
}

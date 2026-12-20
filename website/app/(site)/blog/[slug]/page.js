import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { Crumbs, PostCard, SectionHead, SafetyNote } from '@/components/shared/ui';
import Markdown from '@/components/shared/Markdown';
import { safeApi } from '@/lib/api';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const d = await safeApi(`/posts/${slug}`, null, { revalidate: 0 });
  return d ? { title: d.post.title, description: d.post.subtitle, openGraph: { images: d.post.cover ? [d.post.cover] : [] } } : {};
}

export default async function Post({ params }) {
  const { slug } = await params;
  const [d, all] = await Promise.all([
    safeApi(`/posts/${slug}`, null, { revalidate: 0 }),
    safeApi('/posts', { posts: [] }, { revalidate: 0 }),
  ]);
  if (!d) notFound();
  const p = d.post;
  return (
    <>
      <article className="section bg-ivory article" style={{ paddingTop: 40 }}>
        <div className="wrap stack gap-24">
          <div className="article-col stack gap-16">
            <Crumbs items={[['Home', '/'], ['Blog', '/blog'], [p.category || p.title]]} />
            {p.category && <span className="post-cat" style={{ alignSelf: 'flex-start' }}>{p.category}</span>}
            <h1 className="h1">{p.title}</h1>
            {p.subtitle && <p className="quote" style={{ fontSize: 24, color: 'var(--ink-soft)' }}>{p.subtitle}</p>}
            <p className="small muted row gap-12"><span className="avatar-xs" style={{ width: 36, height: 36 }}>PQ</span><span><b style={{ color: 'var(--ink)' }}>By {p.author_name || 'the Paniquill team'}</b><br />{new Date(p.published_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} · {p.minutes || 5} min read</span></p>
          </div>
          {p.cover && <div className="article-cover"><Image src={p.cover} alt="" fill priority sizes="(max-width: 1024px) 100vw, 1200px" /></div>}
          <div className="article-col stack gap-24">
            {p.bodyHtml ? (
              <div className="prose stack gap-16" dangerouslySetInnerHTML={{ __html: p.bodyHtml }} />
            ) : (
              <Markdown text={p.body} />
            )}
            <div className="article-cta"><div><p className="eyebrow">Try this tonight</p><b>A five minute reflection prompt, with a soft timer.</b></div><Link href="/free-tools/reflection-prompts" className="btn btn-dark">Open prompts<Icon name="arrow" /></Link></div>
            <div className="row between" style={{ borderTop: '1px solid var(--line)', paddingTop: 20, flexWrap: 'wrap', gap: 12 }}>
              <div className="wrap-row">{(p.tags || []).map((t) => <span key={t} className="pill">{t}</span>)}</div>
              <span className="row gap-8 small muted">Share <a className="share-btn" href={`https://wa.me/?text=${encodeURIComponent(p.title)}`} target="_blank" rel="noreferrer" aria-label="Share on WhatsApp"><Icon name="chat" /></a><a className="share-btn" href={`mailto:?subject=${encodeURIComponent(p.title)}`} aria-label="Share by email"><Icon name="mail" /></a></span>
            </div>
            <div className="author-box"><img src="/img/cozy/illoQuillBook.png" alt="" /><div><b>Written by {p.author_name || 'the Paniquill team'}</b><span>Gentle reads on anxiety and healing. Not a substitute for professional care.</span></div></div>
            <SafetyNote>If anything here feels heavy, please be gentle with yourself. If you are in crisis, contact someone you trust or a helpline right away. Tele-MANAS: 14416 / 1800-891-4416 (24×7 India)</SafetyNote>
          </div>
        </div>
      </article>
      <section className="section bg-paper"><div className="wrap"><SectionHead eyebrow="Keep reading" title="More gentle reads." it="gentle reads." right={<Link href="/blog" className="link">All articles <Icon name="arrow" /></Link>} /><div className="grid g3">{all.posts.filter((x) => x.slug !== p.slug).slice(0, 3).map((x) => <PostCard key={x.slug} p={x} />)}</div></div></section>
    </>
  );
}

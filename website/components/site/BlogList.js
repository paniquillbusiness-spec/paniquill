'use client';
import { useState } from 'react';
import Icon from '@/components/shared/Icon';
import { PostCard } from '@/components/shared/ui';

export default function BlogList({ posts }) {
  const cats = ['All', ...new Set(posts.map((p) => p.category).filter(Boolean))];
  const [cat, setCat] = useState('All');
  const [qs, setQs] = useState('');
  const list = posts.filter((p) => (cat === 'All' || p.category === cat) && (!qs || (p.title + ' ' + (p.subtitle || '')).toLowerCase().includes(qs.toLowerCase())));
  return (
    <>
      <div className="head-row">
        <div className="wrap-row" role="group" aria-label="Categories">{cats.map((c) => <button key={c} className="pill" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}</div>
        <label className="row gap-8 input" style={{ maxWidth: 300 }}><Icon name="search" /><span className="sr">Search posts</span><input style={{ border: 'none', outline: 'none', background: 'none', width: '100%' }} placeholder="Search posts" value={qs} onChange={(e) => setQs(e.target.value)} /></label>
      </div>
      <div className="grid g3" style={{ rowGap: 40 }}>{list.map((p) => <PostCard key={p.slug} p={p} />)}</div>
      {!list.length && <p className="soft">No posts match yet.</p>}
    </>
  );
}

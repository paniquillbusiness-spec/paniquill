'use client';
import { useState } from 'react';
import { ProductCard, Title } from '@/components/shared/ui';

const TABS = [['all', 'All'], ['journal', 'Journals'], ['gift', 'Gift boxes'], ['bundle', 'Bundles']];

const matchesTab = (p, t) => {
  const c = `${p.category || ''} ${p.slug || ''}`.toLowerCase();
  if (t === 'all') return true;
  if (t === 'journal') return c.includes('journal') && !c.includes('bundle');
  if (t === 'gift') return c.includes('gift') || c.includes('care');
  if (t === 'bundle') return c.includes('bundle');
  return true;
};

export default function ShopGrid({ products }) {
  const [tab, setTab] = useState('all');
  const list = products.filter((p) => matchesTab(p, tab));
  return (
    <>
      <div className="head-row">
        <div className="stack gap-12"><p className="eyebrow">Choose what you need today</p><Title text="Three ways to begin." it="begin." /></div>
        <div className="filters" role="group" aria-label="Filter products">
          {TABS.map(([k, l]) => <button key={k} className="pill" aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>)}
        </div>
      </div>
      <div className="grid g3">{list.map((p) => <ProductCard key={p.slug} p={p} />)}</div>
      {!list.length && <p className="soft">Nothing here yet. Try another filter.</p>}
    </>
  );
}

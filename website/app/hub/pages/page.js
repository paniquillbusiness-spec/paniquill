'use client';
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import PageHead from '@/components/hub/PageHead';
import Icon from '@/components/shared/Icon';
import { Btn } from '@/components/shared/ui';
import { useApi } from '@/lib/useApi';

const PAGES = [['/img/spread.webp', 'A two page spread'], ['/img/jpage.webp', 'A daily page'], ['/img/reading.webp', 'Reading a page'], ['/img/handPaw.webp', 'Writing in the journal']];
const MONTHS = ['Mindfulness Techniques', 'Connection to the Present Moment', 'Acceptance and Surrender'];

export default function Pages() {
  const [i, setI] = useState(0);
  const days = useApi('/hub/journey').data?.daysShowingUp || 0;
  const go = (d) => setI((i + d + PAGES.length) % PAGES.length);
  return (
    <>
      <PageHead eyebrow="Sample pages" title="Inside your 90 days." it="90 days." sub="Peek at pages from the journal. If you have the book, follow along day by day." right={<Btn href="/shop/journal" kind="secondary" arrow={false}>Get the journal</Btn>} />
      <div className="pages-row">
        <div className="pages-viewer">
          <div className="pages-img"><Image src={PAGES[i][0]} alt={PAGES[i][1]} fill sizes="(max-width: 1100px) 100vw, 620px" style={{ objectFit: 'cover' }} /></div>
          <div className="row between" style={{ padding: '14px 8px 0' }}>
            <button className="pv-btn" onClick={() => go(-1)} aria-label="Previous page"><Icon name="back" size={16} /></button>
            <div className="center"><p className="eyebrow" style={{ color: 'var(--apricot)', fontSize: 11 }}>Sample {i + 1} of {PAGES.length}</p><p className="small" style={{ color: 'var(--ivory)' }}>{PAGES[i][1]}</p></div>
            <button className="pv-btn on" onClick={() => go(1)} aria-label="Next page"><Icon name="arrow" size={16} /></button>
          </div>
        </div>
        <div className="card stack gap-12" style={{ padding: 24 }}>
          <p className="eyebrow">Your 90 day path</p>
          {MONTHS.map((t, m) => { const done = Math.max(0, Math.min(30, days - m * 30)); return (
            <div key={t} className="stack gap-6" style={{ borderTop: m ? '1px solid var(--line)' : 0, paddingTop: m ? 12 : 0 }}>
              <div className="row between small"><span className="muted">Month {m + 1}</span><span className="muted">{done ? `${done} of 30 days` : 'Not started'}</span></div>
              <b>{t}</b>
              {done > 0 && <div style={{ height: 4, background: 'var(--line)', borderRadius: 9 }}><div style={{ width: `${(done / 30) * 100}%`, height: '100%', background: 'var(--terracotta)', borderRadius: 9 }} /></div>}
            </div>); })}
        </div>
      </div>
      <div className="grid g3">
        {[['feather', 'Try today’s page', 'Write your own answer to today’s prompt here in the Hub.', '/hub/prompts', 'bg-sand'], ['clock', 'Breathe first', 'A two minute breathing space before you write.', '/hub/breathe', 'bg-sage'], ['heart', 'Check in', 'Name how you feel and your garden grows a leaf.', '/hub/mood', 'bg-rose']].map(([k, t, s, h, bg]) => (
          <Link key={t} href={h} className={`tile ${bg} stack gap-8 lift`} style={{ padding: 24 }}><span className="icon-circle" style={{ background: 'var(--paper)' }}><Icon name={k} /></span><b className="serif-h">{t}</b><span className="small soft">{s}</span></Link>
        ))}
      </div>
    </>
  );
}

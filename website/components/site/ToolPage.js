import Image from 'next/image';
import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { Crumbs } from '@/components/shared/ui';
import ToolSwitcher from './ToolSwitcher';
import { getPublicSettings } from '@/lib/api';

const TOOLS = [['gauge', 'Anxiety Meter Test', 'Check in on how you feel.', '/free-tools/anxiety-meter'], ['book', 'Sample Journal Pages', 'Peek inside the journal.', '/free-tools/sample-pages'], ['feather', 'Reflection Prompts', 'One question a day.', '/free-tools/reflection-prompts'], ['mirror', 'Mood Mirror', 'Name how you feel.', '/free-tools/mood-mirror']];

// Shared layout for the four free tools, as in the design: hero with art, the tool, then gentle next steps.
export default async function ToolPage({ current, word, bg, dark, eyebrow, title, it, breakIt, sub, crumb, chips = [], art, children, after, journalImg = '/img/cozy/journalCover.webp', therapistImg = '/img/videoCall.webp' }) {
  const cfg = await getPublicSettings();
  const supportEmail = cfg.site_email || 'support@paniquill.com';
  return (
    <>
      <ToolSwitcher />
      <section className={`tool-hero craft ${bg} ${dark ? 'on-dark' : ''}`}>
        <div className="tool-hero-top">
          <span className="watermark" aria-hidden="true">{word}</span>
          <div className="wrap tool-hero-row">
            <div className="stack gap-16">
              <Crumbs items={[['Home', '/'], ['Journal Hub', '/journal-hub'], [crumb]]} />
              <p className="eyebrow">{eyebrow}</p>
              <h1 className="h1" style={{ fontSize: 60, lineHeight: 1.06 }}>{title.replace(it, '')}<em className="it" style={breakIt ? { display: 'block' } : undefined}>{it}</em></h1>
              <p className="soft" style={{ maxWidth: 480 }}>{sub}</p>
              <div className="wrap-row">{chips.map(([k, t]) => <span key={t} className="tool-chip"><Icon name={k} />{t}</span>)}</div>
            </div>
            <div className="tool-art" aria-hidden="true">{art}</div>
          </div>
        </div>
        <div className="wrap tool-body">{children}</div>
      </section>
      {after}
      <section className="section bg-ivory">
        <div className="wrap stack gap-40">
          <div className="stack gap-12"><p className="eyebrow">Where to go from here</p><h2 className="h2">Keep going, <em className="it">gently.</em></h2></div>
          <div className="grid g2">
            <Link href="/shop/journal" className="go-card" style={{ background: 'var(--sand)' }}><div><Image src={journalImg} alt="" fill sizes="140px" /></div><p><b>Keep writing with the journal</b><span>A 90 day guided journal with prompts, worksheets and grounding exercises.</span><em className="link">Explore the journal <Icon name="arrow" /></em></p></Link>
            <Link href="/therapy/match" className="go-card" style={{ background: 'var(--sage)' }}><div><Image src={therapistImg} alt="" fill sizes="140px" /></div><p><b>Talk to a therapist</b><span>Get matched with a certified therapist in your language and budget. The first 15 minutes are free.</span><em className="link">Match me with a therapist <Icon name="arrow" /></em></p></Link>
          </div>
        </div>
      </section>
      <section className="section bg-plum on-dark">
        <div className="wrap stack gap-40">
          <div className="head-row" style={{ marginBottom: 0 }}><div className="stack gap-12"><p className="eyebrow">More free tools</p><h2 className="h2" style={{ color: 'var(--ivory)' }}>Try another <em className="it" style={{ color: 'var(--apricot)' }}>gentle</em> check in.</h2></div><Link href="/journal-hub" className="btn btn-dark">Open Journal Hub<Icon name="arrow" /></Link></div>
          <div className="grid g4 keep2">{TOOLS.map(([k, t, d, h]) => (
            <Link key={h} href={h} className={`more-tool ${h.endsWith(current) ? 'on' : ''}`}><div className="row between"><i><Icon name={k} /></i>{h.endsWith(current) && <span className="pill plum" style={{ padding: '3px 10px', fontSize: 12 }}>You are here</span>}</div><b>{t}</b><span>{d}</span></Link>
          ))}</div>
        </div>
      </section>
      <section className="bg-sand" style={{ padding: '40px 0' }}>
        <div className="wrap row between" style={{ gap: 20, flexWrap: 'wrap' }}>
          <div className="row gap-16"><span className="icon-circle" style={{ background: 'var(--paper)', color: 'var(--terracotta)' }}><Icon name="mail" /></span><div><b className="h4">Questions about this tool?</b><p className="small soft">Write to <a href={`mailto:${supportEmail}`} style={{ color: 'inherit', textDecoration: 'underline' }}>{supportEmail}</a>. We read every message.</p></div></div>
          <Link href="/contact" className="btn btn-secondary">Contact us</Link>
        </div>
      </section>
    </>
  );
}

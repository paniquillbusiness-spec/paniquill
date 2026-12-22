import Link from 'next/link';
import Icon from '@/components/shared/Icon';
import { Banner, Crumbs, Title, Btn, SectionHead, Photo, SafetyNote } from '@/components/shared/ui';
import Gauge from '@/components/site/Gauge';
import MoodPreview from '@/components/site/MoodPreview';

export const metadata = { title: 'Free tools', description: 'Four gentle check ins you can use any time. Free, private and no sign up.' };

const TOOLS = [
  ['Anxiety Meter', 'A private 7 question check in based on the GAD 7, with gentle tips after.', 'Take the test', '/free-tools/anxiety-meter', '/img/breathWindow.webp', '2 minutes'],
  ['Mood Mirror', 'Name how you feel, set how strong it is, and watch your week take shape.', 'Check in', '/free-tools/mood-mirror', '/img/handsFidget.webp', '30 seconds'],
  ['Reflection Prompts', 'One kind question a day, with a soft five minute timer.', 'Start writing', '/free-tools/reflection-prompts', '/img/chaiNote.webp', '5 minutes'],
  ['Sample Journal Pages', 'Flip through real pages from the 90 day journal and try a prompt.', 'Peek inside', '/free-tools/sample-pages', '/img/jpage.webp', 'Any time']
];

export default function FreeTools() {
  return (
    <>
      <Banner word="begin" bg="bg-sage">
        <div className="split">
          <div className="stack gap-20">
            <Crumbs items={[['Home', '/'], ['Journal Hub', '/journal-hub'], ['Free tools']]} />
            <p className="eyebrow">Free · private · no sign up</p>
            <Title as="h1" className="display" text="Small tools for a calmer you." it="calmer you." />
            <p className="body-l soft max-560">Four gentle check ins you can use any time. Each takes a few minutes, and nothing is saved unless you choose to.</p>
            <div className="wrap-row" style={{ gap: 16 }}><Btn href="/free-tools/anxiety-meter">Take the Anxiety Meter</Btn><a href="#all" className="link">See all four <Icon name="arrow" /></a></div>
          </div>
          <div className="grid g2 keep2" style={{ gap: 12 }}>
            <Link href="/free-tools/anxiety-meter" className="tile stack gap-8 center" style={{ background: 'var(--plum)', color: 'var(--apricot)', padding: 16 }}><p className="eyebrow" style={{ fontSize: 11 }}>Anxiety Meter</p><Gauge score={6} label="Low" size={126} /></Link>
            <Link href="/free-tools/mood-mirror" className="tile stack gap-8" style={{ background: 'var(--paper)', padding: 16 }}><p className="eyebrow" style={{ fontSize: 11 }}>Mood Mirror</p><div style={{ background: 'var(--plum)', borderRadius: 14, padding: '4px 10px' }}><MoodPreview height={72} /></div></Link>
            <Link href="/free-tools/reflection-prompts" className="tile stack gap-8 bg-rose" style={{ padding: 16 }}><p className="eyebrow" style={{ fontSize: 11 }}>One question a day</p><p className="quote" style={{ fontSize: 20 }}>What can wait until tomorrow?</p></Link>
            <Link href="/free-tools/sample-pages" className="tile stack gap-8 bg-apricot" style={{ padding: 16 }}><p className="eyebrow" style={{ color: 'var(--plum)', fontSize: 11 }}>Peek inside</p><Photo src="/img/spread.webp" alt="" ratio="16 / 10" radius="12px" sizes="240px" /></Link>
          </div>
        </div>
      </Banner>

      <section className="section bg-ivory">
        <div className="wrap">
          <SectionHead eyebrow="A gentle routine" title="Check in, name it, write it." it="write it." sub="Use them on their own, or together as a five minute routine." />
          <div className="grid g3">{[['01', 'gauge', 'Check in', 'See how you are doing with the Anxiety Meter.', 'bg-sage'], ['02', 'mirror', 'Name it', 'Tap a mood in the Mood Mirror.', 'bg-rose'], ['03', 'feather', 'Write it', 'Answer one gentle prompt for five minutes.', 'bg-apricot']].map(([n, k, t, d, bg]) => (
            <div key={n} className={`tile stack gap-12 ${bg}`}><div className="row between"><span className="h2">{n}</span><span className="icon-circle"><Icon name={k} /></span></div><b className="h4">{t}</b><span className="small soft">{d}</span></div>
          ))}</div>
        </div>
      </section>

      <section className="section bg-paper" id="all">
        <div className="wrap stack gap-64">
          <SectionHead eyebrow="The tools" title="Pick what you need today." it="today." />
          {TOOLS.map(([t, d, l, h, img, tm], i) => (
            <div key={t} className={`split tool-split reveal ${i % 2 ? 'rev' : ''}`}>
              <div className="stack gap-16"><p className="eyebrow">0{i + 1} · {tm}</p><h2 className="h2">{t}</h2><p className="body-l soft">{d}</p><Btn href={h} style={{ alignSelf: 'flex-start' }}>{l}</Btn></div>
              <Photo src={img} alt="" ratio="16 / 10" />
            </div>
          ))}
        </div>
      </section>

      <section className="section bg-plum on-dark craft">
        <div className="wrap split">
          <div className="stack gap-16"><p className="eyebrow">Journal Hub · 7 days free</p><Title text="Keep everything in one private place." it="one private place." /><p className="body-l">Save your check ins and entries, and let gentle AI help you notice what works for you.</p><Btn href="/signup" kind="dark">Start my free week</Btn></div>
          <div className="grid g2 keep2" style={{ gap: 12 }}>{[['sparkle', 'Prompts picked for your mood'], ['chat', 'Voice journaling'], ['heart', 'Weekly AI insights'], ['users', 'Companion, any time']].map(([k, t]) => <div key={t} className="tile row gap-12" style={{ background: 'var(--plum-soft)', padding: '16px 14px' }}><Icon name={k} /><span>{t}</span></div>)}</div>
        </div>
      </section>
      <section className="section tight bg-ivory"><div className="wrap"><SafetyNote>These tools are self checks, not a diagnosis. If you feel unsafe, please contact someone you trust or a helpline right away. Tele-MANAS: 14416 / 1800-891-4416 (24×7 India)</SafetyNote></div></section>
    </>
  );
}

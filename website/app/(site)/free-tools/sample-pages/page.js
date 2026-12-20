import ToolPage from '@/components/site/ToolPage';
import Gallery from '@/components/site/Gallery';
import { Btn } from '@/components/shared/ui';

export const metadata = { title: 'Sample journal pages', description: 'Flip through real pages from the 90 day Anxiety Management Journal.' };

export default function Page() {
  return (
    <ToolPage after={<section className="section bg-ivory"><div className="wrap stack gap-40"><div className="stack gap-12"><p className="eyebrow">What is inside the 90 days</p><h2 className="h2">Three <em className="it">gentle months.</em></h2></div><div className="grid g3">{[['Month 1', 'Mindfulness Techniques', 'Learn to notice your breath, body and thoughts without judgment.', 'var(--sage)'], ['Month 2', 'Deepening Connection to the Present Moment', 'Small daily practices that bring you back to now.', 'var(--apricot)'], ['Month 3', 'Finding Peace Through Acceptance and Surrender', 'Soften the struggle, and make room for calm.', 'var(--rose)']].map(([m, t, d, c]) => <div key={m} className="human-card" style={{ background: c, minHeight: 0 }}><p className="eyebrow" style={{ color: 'var(--ink)' }}>{m}</p><b>{t}</b><span>{d}</span></div>)}</div></div></section>} current="sample-pages" word="peek" bg="bg-sand" crumb="Peek inside the journal" therapistImg="/img/cozy/therapyVisual.webp" chips={[['clock', '90 days'], ['book', 'A5 · hardcase'], ['feather', '189 pages']]} art={<div className="art-photos"><div style={{ left: 20, top: 30, transform: 'rotate(-6deg)' }}><img src="/img/spread.webp" alt="" /></div><div style={{ left: 190, top: 50, transform: 'rotate(5deg)' }}><img src="/img/jpage.webp" alt="" /></div></div>} eyebrow="See inside" title="Peek inside the journal." it="journal." sub="Flip through pages from the 90 day Paniquill journal and try a prompt yourself.">
      <div className="split" style={{ alignItems: 'start' }}>
        <Gallery images={['/img/spread.webp', '/img/jpage.webp', '/img/reading.webp', '/img/handPaw.webp']} name="Journal page" />
        <div className="card stack gap-16">
          <p className="eyebrow">Try one prompt</p>
          <p className="quote">“What is one thing your mind keeps circling back to today?”</p>
          <textarea className="textarea" aria-label="Try the prompt" placeholder="Start writing here…" />
          <Btn href="/shop/journal" style={{ alignSelf: 'flex-start' }}>Get the journal</Btn>
          <p className="small soft">Want 90 days of these? The journal arrives in the Paniquill gift box.</p>
        </div>
      </div>
    </ToolPage>
  );
}

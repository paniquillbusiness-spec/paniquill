import ToolPage from '@/components/site/ToolPage';
import SampleViewer from '@/components/site/SampleViewer';
import { Btn } from '@/components/shared/ui';

export const metadata = { title: 'Sample journal pages', description: 'Flip through real pages from the 90 day Anxiety Management Journal.' };

export default function Page() {
  return (
    <ToolPage after={<section className="section bg-ivory" style={{ paddingBottom: 16 }}><div className="wrap stack gap-40"><div className="stack gap-12"><p className="eyebrow">What is inside the 90 days</p><h2 className="h2">Three <em className="it">gentle months.</em></h2></div><div className="grid g3">{[['Month 1', 'Mindfulness Techniques', 'Learn to notice your breath, body and thoughts without judgment.', 'var(--sage)'], ['Month 2', 'Deepening Connection to the Present Moment', 'Small daily practices that bring you back to now.', 'var(--apricot)'], ['Month 3', 'Finding Peace Through Acceptance and Surrender', 'Soften the struggle, and make room for calm.', 'var(--rose)']].map(([m, t, d, c]) => <div key={m} className="human-card" style={{ background: c, minHeight: 0 }}><p className="eyebrow" style={{ color: 'var(--ink)' }}>{m}</p><b>{t}</b><span>{d}</span></div>)}</div></div></section>} current="sample-pages" word="peek" bg="bg-sand" crumb="Peek inside the journal" therapistImg="/img/cozy/therapyVisual.webp" chips={[['clock', '90 days'], ['book', 'A5 · hardcase'], ['feather', '189 pages']]} art={<div className="art-photos"><div style={{ left: 16, top: 44, transform: 'rotate(4deg)', zIndex: 2 }}><img src="/img/spread.webp" alt="" /></div><div style={{ left: 200, top: 48, transform: 'rotate(-6deg)', zIndex: 1 }}><img src="/img/jpage.webp" alt="" /></div></div>} eyebrow="See inside" title="Peek inside the journal." it="journal." sub="Flip through pages from the 90 day Paniquill journal and try a prompt yourself.">
      <div className="pages-row">
        <SampleViewer />
        <div className="card stack gap-16" style={{ padding: 28 }}>
          <p className="eyebrow">Try one prompt</p>
          <p className="quote" style={{ fontSize: 26 }}>“What is one thing your mind keeps circling back to today?”</p>
          <textarea className="textarea" style={{ minHeight: 150, background: 'var(--ivory)' }} aria-label="Try the prompt" placeholder="Start writing here…" />
          <Btn href="/shop/journal" style={{ alignSelf: 'flex-start' }}>Get the journal</Btn>
          <p className="small muted">Want 90 days of these? The journal arrives in the Paniquill gift box.</p>
        </div>
      </div>
    </ToolPage>
  );
}

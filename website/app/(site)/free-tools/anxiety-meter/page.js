import ToolPage from '@/components/site/ToolPage';
import AnxietyMeter, { QuestionList } from '@/components/site/AnxietyMeter';
import { SectionHead, SafetyNote } from '@/components/shared/ui';
import Icon from '@/components/shared/Icon';

export const metadata = { title: 'Anxiety Meter', description: 'A private 7 question check in based on the GAD 7, with gentle tips after.' };

export default function Page() {
  return (
    <ToolPage current="anxiety-meter" dark word="check in" bg="bg-plum" crumb="How is your anxiety right now" chips={[['clock', '2 minutes'], ['book', '7 questions'], ['lock', '100% private']]} art={<><div className="art-gauge"><div className="dialbox"><img src="/img/cozy/dial.svg" alt="" style={{ position: 'absolute', left: 20, top: 10, width: 260, height: 140 }} /><img src="/img/cozy/needle.svg" alt="" style={{ position: 'absolute', left: 50, top: 40, width: 200, height: 200, transform: 'rotate(-62deg)' }} /><b>Low</b></div></div><span className="art-chip">Mild · just now</span></>} eyebrow="Free tool · 2 minutes" title="How is your anxiety right now?" it="right now?" sub="A quick, private check in based on the GAD 7, a widely used screening. No sign up, and nothing is saved unless you are signed in."
      after={<section className="section" style={{ background: '#f1ece3' }}><div className="wrap stack gap-32"><SectionHead eyebrow="What we ask" title="The 7 questions, all in one place." it="all in one place." sub="Each asks about the last 2 weeks. Answer: Not at all, Several days, More than half the days, or Nearly every day. Based on the GAD 7, a widely used screening questionnaire. It is a self check, not a diagnosis." /><QuestionList /></div></section>}>
      <div className="stack gap-20">
        <div className="meter-row">
          <AnxietyMeter />
          <div className="meter-preview">
            <p className="eyebrow">What the result looks like</p>
            <div className="dialbox-wrap"><div style={{ position: 'relative', width: 300, height: 190 }}><img src="/img/cozy/dial.svg" alt="" style={{ position: 'absolute', left: 20, top: 10, width: 260, height: 140 }} /><img src="/img/cozy/needle.svg" alt="" style={{ position: 'absolute', left: 50, top: 40, width: 200, height: 200, transform: 'rotate(-62deg)' }} /><b style={{ position: 'absolute', left: 0, right: 0, top: 158, textAlign: 'center', font: '600 24px/1.2 var(--serif)', color: 'var(--ivory)' }}>Low</b></div></div>
            <div className="meter-bands">{[['Minimal', 'var(--sage)'], ['Mild', 'var(--apricot)'], ['Moderate', 'var(--clay)'], ['Severe', 'var(--terracotta)']].map(([t, c]) => <span key={t} className={`meter-band ${t === 'Mild' ? 'on' : ''}`}><i style={{ background: c }} />{t}</span>)}</div>
            <h3 className="h3" style={{ color: 'var(--ivory)' }}>Mild anxiety</h3>
            <p className="small" style={{ color: 'var(--plum-text)' }}>Some everyday worry is showing up. A few small habits, like guided journaling and grounding exercises, can help you feel steadier.</p>
            <ul>{['Write one worry down, then one small next step', 'Breathe out longer than you breathe in', 'Step outside for five slow minutes'].map((x) => <li key={x}><Icon name="sparkle" />{x}</li>)}</ul>
          </div>
        </div>
        <SafetyNote>This is a self check, not a diagnosis. If you feel unsafe or in distress, please contact a local helpline or someone you trust right now. Tele-MANAS: 14416 / 1800-891-4416 (24×7 India)</SafetyNote>
      </div>
    </ToolPage>
  );
}

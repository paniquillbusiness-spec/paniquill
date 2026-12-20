import Icon from '@/components/shared/Icon';
import ToolPage from '@/components/site/ToolPage';
import Prompts from '@/components/site/Prompts';

export const metadata = { title: 'Reflection Prompts', description: 'One kind question a day, with a soft five minute timer.' };

export default function Page() {
  return (
    <ToolPage after={<section className="section bg-ivory"><div className="wrap stack gap-40"><div className="stack gap-12"><p className="eyebrow">More prompts to try</p><h2 className="h2">Small questions, <em className="it">kind answers.</em></h2></div><div className="grid g3">{['Name three things you can see, hear and feel right now.', 'What would you tell a friend who had this same thought?', 'Who made today a little easier, and how?', 'What is one thing you handled well this week?', 'What is left unfinished that can wait until tomorrow?', 'Where in your body do you feel tension, and what does it need?'].map((t, i) => <div key={t} className="prompt-card-sm"><small>0{i + 1}</small><q>{t}</q><a href="#main" className="link">Write this <Icon name="arrow" /></a></div>)}</div></div></section>} current="reflection-prompts" word="write" bg="bg-rose" crumb="One question a day" journalImg="/img/nightJournal.webp" therapistImg="/img/chaiHands.webp" chips={[['clock', '5 minutes'], ['sparkle', 'Free'], ['lock', 'Private']]} art={<><div className="art-prompt"><small>TODAY&apos;S PROMPT</small><q>What would you tell a friend who had this same thought?</q></div><span className="art-timer">05:00</span></>} eyebrow="Daily habit" title="One question a day." it="a day." sub="Pick a mood, get a gentle prompt, and write for five minutes. Your words stay on your device.">
      <Prompts />
    </ToolPage>
  );
}

import ToolPage from '@/components/site/ToolPage';
import MoodMirror from '@/components/site/MoodMirror';

export const metadata = { title: 'Mood Mirror', description: 'Name how you feel, set how strong it is, and watch your week take shape.' };

export default function Page() {
  return (
    <ToolPage current="mood-mirror" word="feel" bg="bg-sage" crumb="Name what you are feeling" therapistImg="/img/therapistSmile.webp" journalImg="/img/cozy/deskPhoto.webp" chips={[['clock', '30 seconds'], ['lock', 'Private'], ['sparkle', 'Free']]} art={<div className="art-bubbles">{[['Calm', 110, 40, 0, 'var(--paper)', '2px solid var(--navy)'], ['Hopeful', 84, 240, -10, 'var(--apricot)'], ['Tired', 74, 340, 56, 'var(--clay)'], ['Anxious', 92, 195, 96, 'var(--rose)'], ['Happy', 64, 54, 136, '#f2d48a'], ['Sad', 60, 326, 146, '#8aa0b8'], ['Overwhelmed', 96, 142, 192, '#4a2a3a']].map(([t, d, x, y, c, b]) => <span key={t} style={{ width: d, height: d, left: x, top: y + 20, background: c, border: b, color: t === 'Overwhelmed' ? 'var(--ivory)' : undefined, fontSize: t === 'Overwhelmed' || d < 70 ? 12 : 14, textAlign: 'center', padding: '0 6px' }}>{t}</span>)}</div>} eyebrow="Check in" title="Name what you are feeling." it="feeling." sub="Choose a mood, set how strong it is, and watch your week take shape.">
      <MoodMirror />
    </ToolPage>
  );
}

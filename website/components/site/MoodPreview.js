// A small week of mood bars, drawn with CSS.
const COLORS = { Calm: 'var(--sage)', Happy: '#f2d48a', Angry: '#8e3b26', Hopeful: 'var(--apricot)', Tired: 'var(--rose)', Anxious: 'var(--clay)', Sad: '#8aa0b8', Overwhelmed: '#4a2a3a' };
const SAMPLE = [['M', 'Calm', 3], ['T', 'Hopeful', 4], ['W', 'Tired', 2], ['T', 'Hopeful', 5], ['F', 'Calm', 3], ['S', 'Hopeful', 5], ['S', 'Anxious', 4]];

export default function MoodPreview({ week = SAMPLE, height = 120, dark = true }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: height + 24, padding: '12px 0 0' }} aria-label="Mood this week">
      {week.map(([d, m, v], i) => (
        <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <div title={m} style={{ width: '100%', maxWidth: 28, height: Math.max(10, (v / 5) * height), borderRadius: 999, background: COLORS[m] || 'var(--sand)', transition: 'height .6s' }} />
          <span className="small" style={{ color: dark ? 'var(--plum-text)' : 'var(--muted)', fontSize: 11 }}>{d}</span>
        </div>
      ))}
    </div>
  );
}

export { COLORS as MOOD_COLORS };

import Link from 'next/link';

export function Ritual({ ritual }) {
  const steps = [['Check in', ritual.checkin, '/hub/mood'], ['Breathe', ritual.breathe, '/hub/breathe'], ['Write', ritual.write, '/hub/prompts']];
  const done = steps.filter((x) => x[1]).length;
  const C = 2 * Math.PI * 36;
  return (
    <div className="card row gap-24" style={{ flexWrap: 'wrap' }}>
      <svg width="84" height="84" viewBox="0 0 84 84" role="img" aria-label={`${done} of 3 steps done today`}>
        <circle cx="42" cy="42" r="36" fill="none" stroke="var(--line)" strokeWidth="8" />
        <circle cx="42" cy="42" r="36" fill="none" stroke="var(--terracotta)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(C * done) / 3} ${C}`} transform="rotate(-90 42 42)" style={{ transition: 'stroke-dasharray .6s' }} />
        <text x="42" y="47" textAnchor="middle" style={{ font: '600 16px var(--serif)', fill: 'var(--ink)' }}>{done} of 3</text>
      </svg>
      <div className="stack gap-8" style={{ flex: 1, minWidth: 220 }}>
        <p className="eyebrow">Today&apos;s ritual</p>
        <b>{done === 3 ? 'All three done. Your garden grew today.' : `${done} gentle step${done === 1 ? '' : 's'} done. Each one grows a new leaf.`}</b>
        <div className="wrap-row">{steps.map(([l, d, h]) => <Link key={l} href={h} className={`pill ${d ? 'sage' : ''}`}>{d ? '✓ ' : ''}{l}</Link>)}</div>
      </div>
    </div>
  );
}

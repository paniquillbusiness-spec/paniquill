// Semicircle gauge for the Anxiety Meter. score 0 to 21.
export default function Gauge({ score = 6, label, size = 220 }) {
  const a = Math.PI * (1 - Math.min(21, Math.max(0, score)) / 21);
  const cx = 100, cy = 100, r = 78;
  const nx = cx + Math.cos(a) * (r - 18), ny = cy - Math.sin(a) * (r - 18);
  const arc = (from, to, color) => {
    const p = (t) => [cx + Math.cos(Math.PI * (1 - t)) * r, cy - Math.sin(Math.PI * (1 - t)) * r];
    const [x1, y1] = p(from), [x2, y2] = p(to);
    return <path d={`M${x1} ${y1} A${r} ${r} 0 0 1 ${x2} ${y2}`} stroke={color} strokeWidth="12" fill="none" strokeLinecap="round" />;
  };
  return (
    <svg viewBox="0 0 200 130" width={size} role="img" aria-label={`Score ${score} of 21${label ? ', ' + label : ''}`}>
      {arc(0.02, 0.3, '#d8d5b0')}{arc(0.36, 0.64, '#f2ce9e')}{arc(0.7, 0.98, '#c9733f')}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#fffcf7" strokeWidth="4" strokeLinecap="round" style={{ transition: 'all .8s' }} />
      <circle cx={cx} cy={cy} r="7" fill="#f2ce9e" />
      {label && <text x={cx} y={cy + 26} textAnchor="middle" fill="#fffcf7" style={{ font: '500 16px var(--serif)' }}>{label}</text>}
    </svg>
  );
}

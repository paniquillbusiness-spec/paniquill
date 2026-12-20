// The calm garden. One leaf per day of showing up. It never wilts.
export default function Garden({ leaves = 0, size = 240, dark = true }) {
  const n = Math.min(leaves, 30);
  const L = [];
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0;
    const y = 150 - t * 105; const left = i % 2 === 0; const len = 34 - t * 12;
    L.push(<ellipse key={i} cx={left ? 100 - len / 2 : 100 + len / 2} cy={y} rx={len / 2} ry={len / 4.4} fill={i % 3 === 0 ? '#d8d5b0' : '#7a9a6b'} transform={`rotate(${left ? 25 : -25} ${left ? 100 - len / 2 : 100 + len / 2} ${y})`} style={{ animation: `fadeIn .6s ${i * 0.05}s both` }} />);
  }
  const top = n ? 150 - 105 - 8 : 140;
  return (
    <svg viewBox="0 0 200 240" width={size} height={size * 1.2} role="img" aria-label={`Your calm garden has ${leaves} leaves`}>
      <circle cx="100" cy="110" r="96" fill="#f2ce9e" opacity={dark ? 0.16 : 0.35} />
      <path d={`M100 170 C 95 ${120} 106 ${90} 100 ${top}`} stroke="#5f7a52" strokeWidth="4" fill="none" strokeLinecap="round" />
      {L}
      {n > 0 && <circle cx="100" cy={top - 4} r="9" fill="#f2ce9e" />}
      <rect x="54" y="166" width="92" height="12" rx="5" fill="#c9733f" />
      <path d="M60 176 H140 L130 232 H70 Z" fill="#8e3b26" />
    </svg>
  );
}

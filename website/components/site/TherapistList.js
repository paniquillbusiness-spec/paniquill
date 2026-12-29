'use client';
import { useMemo, useState } from 'react';
import { TherapistCard } from '@/components/shared/ui';

const FEES = [['Any fee', () => true], ['Under ₹1,500', (p) => p && p < 150000], ['₹1,500 to ₹2,500', (p) => p && p >= 150000 && p <= 250000], ['Above ₹2,500', (p) => p && p > 250000]];

export default function TherapistList({ therapists }) {
  const safeList = Array.isArray(therapists) ? therapists : [];
  const hasVisiblePrice = safeList.some((t) => t.showPrice && t.price);
  const concerns = useMemo(() => ['Any concern', ...new Set(safeList.flatMap((t) => t.specialities || []))], [safeList]);
  const langs = useMemo(() => ['Any language', ...new Set(safeList.flatMap((t) => t.languages || []))], [safeList]);
  const [c, setC] = useState('Any concern');
  const [l, setL] = useState('Any language');
  const [f, setF] = useState('Any fee');
  const fee = FEES.find((x) => x[0] === f)[1];
  const list = safeList.filter((t) => (c === 'Any concern' || (t.specialities || []).includes(c)) && (l === 'Any language' || (t.languages || []).includes(l)) && (!hasVisiblePrice || f === 'Any fee' || fee(t.price)));
  const box = (id, label, value, set, opts) => (
    <label className="filter-box" htmlFor={id}><span>{label}</span><select id={id} value={value} onChange={(e) => set(e.target.value)}>{opts.map((x) => <option key={x}>{x}</option>)}</select></label>
  );
  return (
    <div className="stack gap-40">
      <div className="tfilters">
        {box('fc', 'Concern', c, setC, concerns)}
        {box('fm', 'Mode', 'Video', () => {}, ['Video'])}
        {langs.length > 1 && box('fl', 'Language', l, setL, langs)}
        {hasVisiblePrice && box('ff', 'Fee', f, setF, FEES.map((x) => x[0]))}
      </div>
      <div className="grid g4 tgrid">{list.map((t) => <TherapistCard key={t.slug} t={t} />)}</div>
      {!list.length && <p className="soft">No therapist matches those filters yet. Try another option, or use the Matchmaker.</p>}
    </div>
  );
}

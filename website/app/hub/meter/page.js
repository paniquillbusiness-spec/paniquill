'use client';
import PageHead from '@/components/hub/PageHead';
import AnxietyMeter from '@/components/site/AnxietyMeter';
import { CircleLoader } from '@/components/shared/ui';
import { useApi } from '@/lib/useApi';

export default function Meter() {
  const { data, loading, reload } = useApi('/hub/meter');
  return (
    <>
      <PageHead eyebrow="Anxiety Meter" title="How is your anxiety right now?" it="right now?" sub="Results are saved to your Hub so you can see how things change. It is a self check, not a diagnosis." />
      <AnxietyMeter onDone={reload} />
      <div className="card stack gap-12">
        <h2 className="h3">Recent results</h2>
        {loading ? (
          <CircleLoader label="Loading your recent results…" />
        ) : (
          <>
            <div className="wrap-row">{(data?.results || []).map((r, i) => <span key={i} className={`pill ${r.band === 'Minimal' || r.band === 'Mild' ? 'sage' : 'apricot'}`}>{new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {r.band} ({r.score})</span>)}</div>
            {!(data?.results || []).length && <p className="soft">Your results will appear here.</p>}
          </>
        )}
      </div>
    </>
  );
}

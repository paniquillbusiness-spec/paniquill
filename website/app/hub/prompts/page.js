'use client';
import { useState } from 'react';
import PageHead from '@/components/hub/PageHead';
import Writer from '@/components/hub/Writer';
import { useApi } from '@/lib/useApi';
import { call } from '@/lib/api';
import Icon from '@/components/shared/Icon';
import { CircleLoader } from '@/components/shared/ui';

const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export default function PromptsPage() {
  const [n, setN] = useState(0);
  const p = useApi(`/hub/prompt?n=${n}`);
  const e = useApi('/hub/entries');
  const [open, setOpen] = useState(null);
  const del = async (id) => { await call(`/hub/entries/${id}`, { method: 'DELETE' }); e.reload(); };
  const based = p.data?.basedOn;
  return (
    <>
      <PageHead eyebrow="Reflection Prompts" title="Write what is on your mind." it="on your mind." sub={based ? `You told us you are feeling ${based.toLowerCase()} today, so this prompt is picked for that.` : 'Write or speak. The page holds it for you, privately.'} />
      {p.data ? <Writer prompt={p.data.prompt} basedOn={based} onAnother={() => setN(n + 1)} onSaved={e.reload} /> : <div className="card"><CircleLoader label="Finding a prompt for you…" /></div>}
      <div className="card stack gap-4" id="entries" style={{ padding: 28 }}>
        <div className="row between" style={{ marginBottom: 8 }}><h2 className="h3">Your recent entries</h2><span className="small muted">Encrypted. Only you can read these.</span></div>
        {e.loading && <CircleLoader label="Loading your entries…" />}
        {(e.data?.entries || []).map((x) => (
          <div key={x.id} className="mem-row stack gap-8">
            <button onClick={() => setOpen(open === x.id ? null : x.id)} className="row gap-16" style={{ background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', padding: 0, width: '100%' }} aria-expanded={open === x.id}>
              <span className="small muted" style={{ width: 56, flex: 'none' }}>{fmt(x.created_at)}</span><span style={{ flex: 1 }}>{x.prompt || 'A free page'}</span><Icon name="arrow" size={14} />
            </button>
            {open === x.id && <><p style={{ whiteSpace: 'pre-wrap', paddingLeft: 72 }}>{x.body}</p><button className="link small" style={{ marginLeft: 72, alignSelf: 'flex-start', color: 'var(--terracotta)' }} onClick={() => del(x.id)}>Delete this page</button></>}
          </div>
        ))}
        {!e.loading && !(e.data?.entries || []).length && <p className="soft mem-row">Your pages will appear here. The first one earns a milestone.</p>}
      </div>
    </>
  );
}

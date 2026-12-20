'use client';
import { useState } from 'react';
import Icon from '@/components/shared/Icon';
import { AnimatedCheck } from '@/components/shared/ui';
import { call } from '@/lib/api';

// One form used by Contact, Collaborate and Careers. Extra fields are sent as meta.
export default function MessageForm({ kind, topics, extra = [], bodyLabel = 'Your message', bodyPlaceholder = 'How can we help?', consent = 'I agree to Paniquill using my details to reply to this message.', submit = 'Send message' }) {
  const [f, setF] = useState({ name: '', email: '', phone: '', body: '', topic: topics?.[0] || '', ok: false });
  const [meta, setMeta] = useState({});
  const [state, setState] = useState({ busy: false, error: '', done: false });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const send = async (e) => {
    e.preventDefault();
    setState({ busy: true, error: '', done: false });
    try {
      await call('/messages', { method: 'POST', body: { kind, name: f.name, email: f.email, phone: f.phone || undefined, body: f.body, meta: { ...(f.topic ? { topic: f.topic } : {}), ...meta } } });
      setState({ busy: false, error: '', done: true });
    } catch (err) { setState({ busy: false, error: err.message, done: false }); }
  };
  if (state.done) {
    return (
      <div
        className="card stack gap-12 center"
        style={{
          padding: '56px 36px',
          background: 'var(--sage)',
          border: 'none',
          justifyContent: 'center',
          textAlign: 'center',
          minHeight: 'clamp(360px, 50vh, 480px)',
        }}
      >
        <AnimatedCheck />
        <h3 className="h3">Thank you. We have your note.</h3>
        <p className="soft">We read every message and will reply soon.</p>
      </div>
    );
  }
  return (
    <form onSubmit={send} className="card stack gap-16">
      <div className="grid g2">
        <div className="field"><label htmlFor={`${kind}n`}>Full name</label><input id={`${kind}n`} className="input" required placeholder="Your name" value={f.name} onChange={set('name')} autoComplete="name" /></div>
        <div className="field"><label htmlFor={`${kind}e`}>Email address</label><input id={`${kind}e`} className="input" type="email" required placeholder="you@example.com" value={f.email} onChange={set('email')} autoComplete="email" /></div>
      </div>
      {kind !== 'careers' && <div className="field"><label htmlFor={`${kind}p`}>Contact number</label><input id={`${kind}p`} className="input" inputMode="tel" placeholder="10 digit mobile number" value={f.phone} onChange={set('phone')} autoComplete="tel" /></div>}
      {topics && <div className="field"><span>Topic</span><div className="wrap-row" role="group" aria-label="Topic">{topics.map((t) => <button type="button" key={t} className="pill" aria-pressed={f.topic === t} onClick={() => setF((x) => ({ ...x, topic: t }))}>{t}</button>)}</div></div>}
      {extra.map(([k, label, ph]) => <div key={k} className="field"><label htmlFor={`${kind}${k}`}>{label}</label><input id={`${kind}${k}`} className="input" placeholder={ph} value={meta[k] || ''} onChange={(e) => setMeta((m) => ({ ...m, [k]: e.target.value }))} /></div>)}
      <div className="field"><label htmlFor={`${kind}b`}>{bodyLabel}</label><textarea id={`${kind}b`} className="textarea" required placeholder={bodyPlaceholder} value={f.body} onChange={set('body')} /></div>
      <label className="check"><input type="checkbox" required checked={f.ok} onChange={set('ok')} /> {consent}</label>
      {state.error && <p className="err" role="alert">{state.error}</p>}
      <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={state.busy}>{state.busy ? 'Sending…' : submit}<Icon name="arrow" /></button>
    </form>
  );
}

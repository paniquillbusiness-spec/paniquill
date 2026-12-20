'use client';
import { useState } from 'react';
import Icon from '@/components/shared/Icon';
import { AnimatedCheck } from '@/components/shared/ui';
import { call } from '@/lib/api';
import s from './home.module.css';

export default function ContactForm() {
  const [f, setF] = useState({ name: '', email: '', phone: '', topic: '', body: '' });
  const [st, setSt] = useState({ busy: false, error: '', done: false });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const send = async (e) => {
    e.preventDefault(); setSt({ busy: true, error: '', done: false });
    try { await call('/messages', { method: 'POST', body: { kind: 'contact', name: f.name, email: f.email, phone: f.phone || undefined, body: f.body, meta: f.topic ? { topic: f.topic } : {} } }); setSt({ busy: false, error: '', done: true }); }
    catch (err) { setSt({ busy: false, error: err.message, done: false }); }
  };
  if (st.done) {
    return (
      <div
        className={s.form}
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '56px 36px',
          minHeight: 'clamp(360px, 52vh, 520px)',
        }}
      >
        <AnimatedCheck />
        <b className="h3">Thank you. We have your note.</b>
        <p className="soft">We read every message and will reply soon.</p>
      </div>
    );
  }
  return (
    <form className={s.form} onSubmit={send}>
      <div className={s.two}>
        <label>Full name<input required placeholder="Your name" autoComplete="name" value={f.name} onChange={set('name')} /></label>
        <label>Email address<input required type="email" placeholder="you@example.com" autoComplete="email" value={f.email} onChange={set('email')} /></label>
      </div>
      <div className={s.two}>
        <label>Contact number<input inputMode="tel" placeholder="10 digit mobile number" value={f.phone} onChange={set('phone')} /></label>
        <label>Topic<input placeholder="Order or therapy" value={f.topic} onChange={set('topic')} /></label>
      </div>
      <label>Your enquiry<textarea required placeholder="How can we help?" value={f.body} onChange={set('body')} /></label>
      {st.error && <p className="err" role="alert">{st.error}</p>}
      <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={st.busy}>{st.busy ? 'Sending…' : 'Send message'}<Icon name="arrow" /></button>
    </form>
  );
}

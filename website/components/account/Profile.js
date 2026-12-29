'use client';
import { useState } from 'react';
import { useAuth } from '@/components/shared/Providers';
import Icon from '@/components/shared/Icon';
import { call } from '@/lib/api';
import { AccHead } from './AccountShell';

const REMIND = [['checkin', 'Daily check in', 'A soft nudge in the evening'], ['prompt', 'Prompt of the day', 'One question each morning'], ['orders', 'Order updates', 'Shipping and delivery emails'], ['letters', 'Letters, not spam', 'One gentle read, now and then']];
const DEF = { checkin: true, prompt: true, orders: true, letters: false };

export default function Profile() {
  const { user, setUser } = useAuth();
  const [f, setF] = useState({
    name: user.name || '',
    phone: user.phone || '',
    language: user.prefs?.language || 'English',
    clientCategory: user.prefs?.clientCategory || 'adult',
    studentInstitution: user.prefs?.studentInstitution || '',
    therapyPreferences: user.prefs?.therapyPreferences || '',
  });
  const [rem, setRem] = useState({ ...DEF, ...(user.prefs?.reminders || {}) });
  const [pw, setPw] = useState({ current: '', next: '' });
  const [msg, setMsg] = useState({});
  const patch = async (body, key) => { try { const d = await call('/auth/me', { method: 'PATCH', body }); setUser(d.user); setMsg({ [key]: 'Saved.' }); } catch (e) { setMsg({ [key]: e.message }); } };
  const toggle = (k) => { const n = { ...rem, [k]: !rem[k] }; setRem(n); patch({ prefs: { reminders: n } }, 'rem'); };
  const changePw = async (e) => { e.preventDefault(); try { await call('/auth/password', { method: 'POST', body: { current: pw.current, next: pw.next } }); setPw({ current: '', next: '' }); setMsg({ pw: 'Password updated.' }); } catch (err) { setMsg({ pw: err.message }); } };
  const sendResetLink = async () => { try { const r = await call('/account/password-reset-link', { method: 'POST' }); setMsg({ pw: r.message || 'Secure reset link sent to your email.' }); } catch (err) { setMsg({ pw: err.message }); } };
  const initial = (user.name || user.email || 'Y').trim().charAt(0).toUpperCase();
  const missing = Array.isArray(user.missingFields) ? user.missingFields : [];
  return (
    <div className="stack gap-24">
      <AccHead title="My" it="profile." sub="Keep your details up to date." />
      {missing.length > 0 && (
        <div className="card" role="status" style={{ padding: '16px 20px', background: '#fff7ed', borderColor: '#fed7aa', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <b style={{ color: '#9a3412', fontSize: 14 }}>Complete your profile</b>
            <p className="small" style={{ margin: '2px 0 0', color: '#7c2d12' }}>
              Please add your required details ({missing.join(', ')}) so booking confirmations and order updates reach you smoothly.
            </p>
          </div>
        </div>
      )}
      <form className="card stack gap-20" style={{ padding: 28 }} onSubmit={(e) => { e.preventDefault(); patch({ name: f.name, phone: f.phone, prefs: { language: f.language.trim(), clientCategory: f.clientCategory, studentInstitution: f.clientCategory === 'student' ? f.studentInstitution.trim() : '', therapyPreferences: f.therapyPreferences.trim() } }, 'me'); }}>
        <div className="row gap-16">
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.name || ''} width={52} height={52} referrerPolicy="no-referrer" style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <span className="acc-avatar">{initial}</span>
          )}
          <div><b className="h4" style={{ fontFamily: 'var(--serif)', fontWeight: 500, fontSize: 22 }}>{user.name}</b><p className="small muted">{user.email}</p></div>
        </div>
        <div className="grid g2">
          <div className="field"><label htmlFor="pn">Full name *</label><input id="pn" className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div className="field"><label htmlFor="pe">Email address</label><input id="pe" className="input" value={user.email} disabled /></div>
          <div className="field"><label htmlFor="pp">Phone number *</label><input id="pp" className="input" inputMode="tel" required minLength={10} placeholder="+91 10 digit mobile number" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
          <div className="field">
            <label htmlFor="pl">Preferred language</label>
            <input
              id="pl"
              className="input"
              list="pq-lang-list"
              placeholder="Choose or type any language"
              value={f.language}
              onChange={(e) => setF({ ...f, language: e.target.value })}
            />
            <datalist id="pq-lang-list">
              {['English', 'Hindi', 'Telugu', 'Kannada', 'Tamil', 'Marathi', 'Bengali', 'Malayalam', 'Gujarati', 'Punjabi'].map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </div>
          <div className="field"><label htmlFor="pcat">Therapy category (for session pricing)</label><select id="pcat" className="select" value={f.clientCategory} onChange={(e) => setF({ ...f, clientCategory: e.target.value })}><option value="adult">Adult</option><option value="student">Student</option><option value="couple">Couple</option></select></div>
          {f.clientCategory === 'student' && (
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label htmlFor="pinst">College / University (optional)</label>
              <input
                id="pinst"
                className="input"
                maxLength={140}
                placeholder="Enter your school, college, or university name"
                value={f.studentInstitution}
                onChange={(e) => setF({ ...f, studentInstitution: e.target.value })}
              />
            </div>
          )}
          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label htmlFor="ppref">Personal therapy preferences (optional)</label>
            <textarea
              id="ppref"
              className="textarea"
              maxLength={400}
              rows={3}
              placeholder="Preferred timings, therapist gender, topics to focus on, or anything you’d like your therapist to know…"
              value={f.therapyPreferences}
              onChange={(e) => setF({ ...f, therapyPreferences: e.target.value })}
              style={{ minHeight: 84 }}
            />
            <span className="small muted">{400 - (f.therapyPreferences || '').length} characters left</span>
          </div>
        </div>
        <div className="row gap-16"><button className="btn btn-primary">Save changes<Icon name="arrow" /></button>{msg.me && <span className="small" role="status">{msg.me}</span>}</div>
      </form>
      <div className="card stack gap-12" style={{ padding: 28 }}>
        <h2 className="h3">Gentle reminders</h2>
        {REMIND.map(([k, t, s]) => <div key={k} className="row between"><div><b className="small" style={{ fontWeight: 600 }}>{t}</b><p className="small muted" style={{ fontSize: 12 }}>{s}</p></div><button type="button" role="switch" aria-checked={rem[k]} aria-label={t} className="switch" onClick={() => toggle(k)}><span /></button></div>)}
        {msg.rem && <span className="small soft" role="status">{msg.rem}</span>}
      </div>
      <form className="card stack gap-16" style={{ padding: 28 }} onSubmit={changePw}>
        <h2 className="h3">Password</h2>
        <div className="grid g2">
          <div className="field">
            <label htmlFor="pc">Current password</label>
            <div className="icon-input">
              <input id="pc" type={pw.showCur ? 'text' : 'password'} required autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
              <button type="button" onClick={() => setPw({ ...pw, showCur: !pw.showCur })} aria-pressed={!!pw.showCur}>{pw.showCur ? 'Hide' : 'Show'}</button>
            </div>
          </div>
          <div className="field">
            <label htmlFor="pnw">New password</label>
            <div className="icon-input">
              <input id="pnw" type={pw.showNext ? 'text' : 'password'} required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
              <button type="button" onClick={() => setPw({ ...pw, showNext: !pw.showNext })} aria-pressed={!!pw.showNext}>{pw.showNext ? 'Hide' : 'Show'}</button>
            </div>
          </div>
        </div>
        <div className="wrap-row" style={{ gap: 16 }}>
          <button className="btn btn-secondary">Update password</button>
          <button type="button" className="link small" onClick={sendResetLink}>Email me a secure reset link</button>
          {msg.pw && <span className="small" role="status">{msg.pw}</span>}
        </div>
      </form>
    </div>
  );
}

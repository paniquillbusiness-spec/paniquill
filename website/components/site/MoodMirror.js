'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/shared/Icon';
import MoodPreview, { MOOD_COLORS } from './MoodPreview';
import { useAuth } from '@/components/shared/Providers';
import { call } from '@/lib/api';

export const MOODS = ['Calm', 'Happy', 'Hopeful', 'Tired', 'Anxious', 'Sad', 'Angry', 'Overwhelmed'];
const NEXT = { Calm: 'What helped you feel steady today?', Happy: 'What made you smile today?', Hopeful: 'What are you looking forward to?', Tired: 'What would rest look like tonight?', Anxious: 'What would help you feel a little safer right now?', Sad: 'What would you say to a friend feeling this?', Angry: 'What do you need right now?', Overwhelmed: 'What is one thing that can wait until tomorrow?' };
const KEY = 'pq_moods_v1';
const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const loadLocal = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

// Signed in: check ins are saved privately to the account. Signed out: they stay on this device only.
export default function MoodMirror({ compact, onSaved }) {
  const { user } = useAuth();
  const [mood, setMood] = useState('Calm');
  const [level, setLevel] = useState(2);
  const [note, setNote] = useState('');
  const [list, setList] = useState([]);
  const [saved, setSaved] = useState('');

  const refresh = async () => {
    if (user) { try { const d = await call('/hub/checkins?days=7'); setList(d.checkins.map((c) => ({ mood: c.mood, intensity: c.intensity, at: c.created_at }))); } catch { setList([]); } }
    else setList(loadLocal().filter((c) => Date.now() - new Date(c.at) < 7 * 86400000));
  };
  useEffect(() => { if (user !== undefined) refresh(); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    const entry = { mood, intensity: level, at: new Date().toISOString() };
    if (user) await call('/hub/checkins', { method: 'POST', body: { mood, intensity: level, note: note || undefined } });
    else { try { localStorage.setItem(KEY, JSON.stringify([...loadLocal(), entry].slice(-60))); } catch { /* storage blocked */ } }
    setNote(''); setSaved(user ? 'Saved privately to your Hub.' : 'Saved on this device only.'); await refresh(); onSaved?.();
  };

  const week = Array.from({ length: 7 }, (_, k) => {
    const d = new Date(Date.now() - (6 - k) * 86400000);
    const c = list.filter((x) => new Date(x.at).toDateString() === d.toDateString()).pop();
    return [DAYS[d.getDay()], c?.mood || 'none', c ? c.intensity : 0.4];
  });
  const calmDays = week.filter(([, m]) => m === 'Calm' || m === 'Hopeful' || m === 'Happy').length;
  const checkedDays = week.filter(([, m]) => m !== 'none').length;

  return (
    <div className={compact ? 'stack gap-20' : 'split'} style={{ alignItems: 'start' }}>
      <div className="card stack gap-20">
        <h2 className="h3">How are you feeling right now?</h2>
        <div className="grid g4 keep2" style={{ gap: 10 }} role="group" aria-label="Choose a mood">
          {MOODS.map((m) => (
            <button key={m} onClick={() => setMood(m)} aria-pressed={mood === m} className="tile stack gap-8 center" style={{ border: '1px solid var(--line)', cursor: 'pointer', padding: 16, background: mood === m ? 'var(--navy)' : 'var(--paper)', color: mood === m ? '#fff' : 'var(--ink)' }}>
              <span style={{ width: 22, height: 22, borderRadius: 999, background: MOOD_COLORS[m] }} />{m}
            </button>
          ))}
        </div>
        <div className="stack gap-8">
          <span className="small soft">How strong is it?</span>
          <div className="row gap-8" role="group" aria-label="Strength from 1 to 5">{[1, 2, 3, 4, 5].map((n) => <button key={n} className="pill" aria-pressed={level === n} onClick={() => setLevel(n)} style={{ flex: 1, justifyContent: 'center' }}>{n}</button>)}</div>
          <span className="small muted">1 = mild · 5 = intense</span>
        </div>
        <div className="field"><label htmlFor="mn">Add a line about your day (optional)</label><textarea id="mn" className="textarea" style={{ minHeight: 70 }} maxLength={500} placeholder="A slow morning, felt lighter after a walk." value={note} onChange={(e) => setNote(e.target.value)} /></div>
        <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={save}>Save check in<Icon name="arrow" /></button>
        {saved && <p className="ok-msg" role="status">{saved}</p>}
      </div>
      <div className="stack gap-16">
        <div className="tile" style={{ background: 'var(--plum)', color: 'var(--plum-text)' }}>
          <p className="eyebrow" style={{ color: 'var(--apricot)' }}>Your last 7 days</p>
          <MoodPreview week={week} />
          <p className="h4" style={{ color: 'var(--ivory)', marginTop: 12 }}>
            {!list.length ? 'Your week will take shape here.' : calmDays > 0 ? `You felt steady or hopeful on ${calmDays} of 7 days.` : `You checked in on ${checkedDays} of 7 days.`}
          </p>
        </div>
        {!compact && <div className="tile stack gap-8" style={{ background: 'var(--apricot)' }}><p className="eyebrow">Based on today&apos;s mood</p><p className="quote" style={{ fontSize: 24 }}>{NEXT[mood] || NEXT.Anxious}</p><a className="link" href={user ? '/hub/prompts' : '/free-tools/reflection-prompts'}>Open Reflection Prompts <Icon name="arrow" /></a></div>}
        {!user && <p className="small soft">Check ins stay on this device. <a className="link" href="/signup">Start your free week</a> to keep them privately in your Hub.</p>}
      </div>
    </div>
  );
}

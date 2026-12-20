'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PaniquillLoader from '../../components/PaniquillLoader';
import { useAuth } from '../../lib/auth';
import { SITE } from '../../lib/site';

const GAD7_QUESTIONS = [
  'Feeling nervous, anxious or on edge',
  'Not being able to stop or control worrying',
  'Worrying too much about different things',
  'Trouble relaxing',
  'Being so restless that it is hard to sit still',
  'Becoming easily annoyed or irritable',
  'Feeling afraid, as if something awful might happen',
];

const GAD7_ANSWERS = ['Not at all', 'Several days', 'More than half the days', 'Nearly every day'];

const MOODS = ['calm', 'happy', 'hopeful', 'tired', 'anxious', 'sad', 'angry', 'overwhelmed'];

export default function HubPage() {
  const router = useRouter();
  const { user, token, loggedIn, loading } = useAuth();
  const [tab, setTab] = useState('meter'); // 'meter' | 'prompts' | 'mood' | 'companion'

  // Anxiety Meter state
  const [answers, setAnswers] = useState([0, 0, 0, 0, 0, 0, 0]);
  const [meterResult, setMeterResult] = useState(null);
  const [meterBusy, setMeterBusy] = useState(false);

  // Prompts state
  const [category, setCategory] = useState('Mindfulness');
  const [promptData, setPromptData] = useState({ prompt: '' });
  const [entryText, setEntryText] = useState('');
  const [entries, setEntries] = useState([]);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  // Mood state
  const [selectedMood, setSelectedMood] = useState('calm');
  const [intensity, setIntensity] = useState(3);
  const [moodNote, setMoodNote] = useState('');
  const [moodLogs, setMoodLogs] = useState([]);
  const [moodSaved, setMoodSaved] = useState(false);

  // Companion state
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);

  useEffect(() => {
    if (!loading && !loggedIn) {
      router.push('/login?redirect=/hub');
    }
  }, [loggedIn, loading, router]);

  // Load prompts & entries
  useEffect(() => {
    if (!token) return;
    fetch(`${SITE.apiBase}/hub/prompts/today?category=${category}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : { prompt: '' }))
      .then((d) => setPromptData(d))
      .catch(() => {});

    fetch(`${SITE.apiBase}/hub/prompts/entries`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setEntries(d))
      .catch(() => {});

    fetch(`${SITE.apiBase}/hub/mood/week`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setMoodLogs(d))
      .catch(() => {});

    fetch(`${SITE.apiBase}/companion/history`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : { messages: [] }))
      .then((d) => setMessages(d.messages || []))
      .catch(() => {});
  }, [token, category]);

  const submitMeter = async () => {
    setMeterBusy(true);
    try {
      const res = await fetch(`${SITE.apiBase}/hub/meter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      setMeterResult(data);
    } catch (_) {
      alert('Could not submit test. Please try again.');
    } finally {
      setMeterBusy(false);
    }
  };

  const saveJournalEntry = async (e) => {
    e.preventDefault();
    if (!entryText.trim()) return;
    setSaveBusy(true);
    try {
      const res = await fetch(`${SITE.apiBase}/hub/prompts/entries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ category, prompt: promptData.prompt, text: entryText }),
      });
      if (res.ok) {
        setEntryText('');
        setSaveMsg('Saved to your private, encrypted journal.');
        setTimeout(() => setSaveMsg(''), 3000);
        // refresh
        const refreshed = await fetch(`${SITE.apiBase}/hub/prompts/entries`, {
          headers: { Authorization: `Bearer ${token}` },
        }).then((r) => r.json());
        setEntries(refreshed);
      }
    } catch (_) {
      setSaveMsg('Could not save entry.');
    } finally {
      setSaveBusy(false);
    }
  };

  const submitMood = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${SITE.apiBase}/hub/mood`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ mood: selectedMood, intensity, note: moodNote }),
      });
      if (res.ok) {
        setMoodSaved(true);
        setMoodNote('');
        setTimeout(() => setMoodSaved(false), 3000);
        const refreshed = await fetch(`${SITE.apiBase}/hub/mood/week`, {
          headers: { Authorization: `Bearer ${token}` },
        }).then((r) => r.json());
        setMoodLogs(refreshed);
      }
    } catch (_) {}
  };

  const sendChatMessage = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || chatBusy) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setChatBusy(true);

    try {
      const res = await fetch(`${SITE.apiBase}/companion/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: userMsg }),
      });
      const data = await res.json();
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (_) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: 'Take a gentle breath. I am listening whenever you are ready.' },
      ]);
    } finally {
      setChatBusy(false);
    }
  };

  if (loading || !loggedIn) {
    return <PaniquillLoader variant="section" surface="light" label="Loading Journal Hub…" />;
  }

  return (
    <section className="section hub-sec">
      <div className="container stack stack--lg">
        <header className="hub-head">
          <div>
            <h1>Journal Hub</h1>
            <p className="lead">Your confidential space for self-reflection and healing.</p>
          </div>
          <div className="hub-nav">
            <button className={`chip ${tab === 'meter' ? 'active' : ''}`} onClick={() => setTab('meter')}>
              Anxiety Meter
            </button>
            <button className={`chip ${tab === 'prompts' ? 'active' : ''}`} onClick={() => setTab('prompts')}>
              Daily Reflection
            </button>
            <button className={`chip ${tab === 'mood' ? 'active' : ''}`} onClick={() => setTab('mood')}>
              Mood Mirror
            </button>
            <button className={`chip ${tab === 'companion' ? 'active' : ''}`} onClick={() => setTab('companion')}>
              AI Companion
            </button>
          </div>
        </header>

        {/* ─── TAB 1: ANXIETY METER (GAD-7) ─── */}
        {tab === 'meter' && (
          <div className="card card--white stack">
            <h2>Anxiety Meter Test (GAD-7)</h2>
            <p className="muted">
              Over the last 2 weeks, how often have you been bothered by the following problems?
            </p>
            <div className="stack">
              {GAD7_QUESTIONS.map((q, qIdx) => (
                <div key={qIdx} className="meter-q">
                  <p><strong>{qIdx + 1}. {q}</strong></p>
                  <div className="row">
                    {GAD7_ANSWERS.map((ans, aIdx) => (
                      <label key={aIdx} className="ans-label">
                        <input
                          type="radio"
                          name={`q_${qIdx}`}
                          checked={answers[qIdx] === aIdx}
                          onChange={() => {
                            const next = [...answers];
                            next[qIdx] = aIdx;
                            setAnswers(next);
                          }}
                        />
                        <span>{ans}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button className={`btn btn--sq ${meterBusy ? 'is-loading' : ''}`} onClick={submitMeter} disabled={meterBusy}>
              Calculate My Score
            </button>

            {meterResult && (
              <div className="card card--peach stack result-card">
                <h3>Your Result: {meterResult.score} / 21 ({meterResult.band.toUpperCase()} Anxiety)</h3>
                <p className="lead">{meterResult.explanation}</p>
                {meterResult.suggestTherapy && (
                  <div className="notice notice--warn">
                    <p>It can be very reassuring to talk through these feelings with a professional.</p>
                    <Link href="/therapy" className="btn btn--sm">Find a Therapist</Link>
                  </div>
                )}
                <small className="muted">{meterResult.disclaimer}</small>
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 2: DAILY PROMPTS ─── */}
        {tab === 'prompts' && (
          <div className="cols-prompts">
            <div className="card card--white stack">
              <h2>Daily Reflection Prompt</h2>
              <div className="row">
                {['Mindfulness', 'Self-compassion', 'Acceptance', 'Gratitude'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`chip ${category === c ? 'active' : ''}`}
                    onClick={() => setCategory(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>

              <blockquote className="prompt-quote">
                &ldquo;{promptData.prompt || 'Take a moment to pause, breathe, and notice how you feel right now.'}&rdquo;
              </blockquote>

              <form onSubmit={saveJournalEntry} className="stack">
                <textarea
                  className="journal-ta"
                  placeholder="Write your reflection here in complete privacy (encrypted with AES-256)..."
                  value={entryText}
                  onChange={(e) => setEntryText(e.target.value)}
                  rows={8}
                  required
                />
                {saveMsg && <p className="success">{saveMsg}</p>}
                <button className={`btn btn--sq ${saveBusy ? 'is-loading' : ''}`} type="submit" disabled={saveBusy}>
                  Save Encrypted Entry
                </button>
              </form>
            </div>

            <aside className="card card--peach stack entries-list">
              <h3>Past Reflections ({entries.length})</h3>
              {entries.length === 0 ? (
                <p className="muted">No reflections saved yet. Start writing today.</p>
              ) : (
                <div className="stack">
                  {entries.slice(0, 10).map((en) => (
                    <article key={en.id} className="entry-item">
                      <div className="row" style={{ justifyContent: 'space-between' }}>
                        <span className="tag">{en.category || 'Mindfulness'}</span>
                        <small className="muted">{new Date(en.createdAt).toLocaleDateString('en-IN')}</small>
                      </div>
                      <p className="entry-text">{en.text}</p>
                    </article>
                  ))}
                </div>
              )}
            </aside>
          </div>
        )}

        {/* ─── TAB 3: MOOD MIRROR ─── */}
        {tab === 'mood' && (
          <div className="card card--white stack">
            <h2>Mood Mirror</h2>
            <p className="muted">Check in with your emotional state today.</p>

            <form onSubmit={submitMood} className="stack">
              <label><strong>How are you feeling right now?</strong></label>
              <div className="row">
                {MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`chip ${selectedMood === m ? 'active' : ''}`}
                    onClick={() => setSelectedMood(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <label className="field">
                <strong>Intensity (1 to 5): {intensity}</strong>
                <input
                  type="range"
                  min="1"
                  max="5"
                  value={intensity}
                  onChange={(e) => setIntensity(Number(e.target.value))}
                />
              </label>

              <label className="field">
                <span>Any note or thoughts? (optional)</span>
                <input
                  type="text"
                  placeholder="What influenced this mood today?"
                  value={moodNote}
                  onChange={(e) => setMoodNote(e.target.value)}
                />
              </label>

              {moodSaved && <p className="success">Mood logged successfully!</p>}
              <button className="btn btn--sq" type="submit">Log Mood</button>
            </form>

            <hr />
            <h3>Your Recent Check-ins</h3>
            {moodLogs.length === 0 ? (
              <p className="muted">No mood check-ins recorded in the last 7 days.</p>
            ) : (
              <div className="mood-timeline">
                {moodLogs.map((log) => (
                  <div key={log.id} className="mood-bubble">
                    <strong>{log.note || 'Mood Log'}</strong>
                    <span className="muted">Rating: {log.score}/5</span>
                    <small>{new Date(log.loggedAt).toLocaleDateString('en-IN')}</small>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 4: AI COMPANION ─── */}
        {tab === 'companion' && (
          <div className="card card--white stack chat-window">
            <h2>AI Companion That Listens</h2>
            <p className="muted">
              A private, non-judgmental conversational partner to help you reflect, ground yourself, and unpack overwhelming feelings.
            </p>

            <div className="chat-messages">
              {messages.length === 0 && (
                <div className="chat-welcome">
                  <p>Hello! I am your Paniquill companion. Whenever you feel anxious or overwhelmed, tell me what is on your mind.</p>
                </div>
              )}
              {messages.map((m, idx) => (
                <div key={idx} className={`chat-bubble ${m.role === 'user' ? 'user' : 'assistant'}`}>
                  <strong>{m.role === 'user' ? 'You' : 'Companion'}</strong>
                  <p>{m.content}</p>
                </div>
              ))}
              {chatBusy && <div className="chat-bubble assistant"><p>Thinking gently…</p></div>}
            </div>

            <form onSubmit={sendChatMessage} className="chat-form">
              <input
                type="text"
                placeholder="Share your thoughts or what made you feel anxious..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={chatBusy}
              />
              <button className="btn" type="submit" disabled={chatBusy || !chatInput.trim()}>
                Send
              </button>
            </form>
          </div>
        )}
      </div>

      <style jsx>{`
        .hub-head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 20px; border-bottom: 1px solid var(--rose); padding-bottom: 20px; }
        .hub-head h1 { margin: 0; }
        .hub-head .lead { margin: 0; }
        .hub-nav { display: flex; gap: 10px; flex-wrap: wrap; }
        .meter-q { padding-block: 14px; border-bottom: 1px solid var(--rose); }
        .ans-label { display: flex; align-items: center; gap: 8px; font-size: .95rem; cursor: pointer; background: var(--peach); padding: 8px 14px; border-radius: 999px; }
        .result-card { margin-top: 24px; }
        .cols-prompts { display: grid; grid-template-columns: 1.6fr 1fr; gap: 28px; }
        .prompt-quote { font-size: 1.3rem; font-style: italic; color: var(--navy); border-left: 4px solid var(--navy); padding-left: 18px; margin: 16px 0; }
        .journal-ta { width: 100%; border: 1.5px solid var(--navy); border-radius: 12px; padding: 16px; font-size: 1rem; resize: vertical; background: #fff; }
        .entry-item { background: #fff; padding: 14px; border-radius: 12px; border: 1px solid var(--rose); }
        .entry-text { margin: 8px 0 0; font-size: .9rem; color: var(--navy); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
        .mood-timeline { display: flex; gap: 12px; overflow-x: auto; padding-bottom: 8px; }
        .mood-bubble { background: var(--peach); border: 1px solid var(--rose); border-radius: 12px; padding: 12px 16px; min-width: 140px; display: grid; gap: 4px; }
        .chat-messages { height: 400px; overflow-y: auto; background: var(--peach); border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 14px; }
        .chat-bubble { max-width: 80%; padding: 12px 16px; border-radius: 16px; line-height: 1.5; }
        .chat-bubble.user { align-self: flex-end; background: var(--navy); color: #fff; }
        .chat-bubble.assistant { align-self: flex-start; background: #fff; border: 1px solid var(--rose); color: var(--navy); }
        .chat-form { display: flex; gap: 12px; }
        .chat-form input { flex: 1; border: 1.5px solid var(--navy); border-radius: 999px; padding: 12px 20px; background: #fff; }
        @media (max-width: 860px) {
          .cols-prompts { grid-template-columns: minmax(0, 1fr); }
        }
      `}</style>
    </section>
  );
}


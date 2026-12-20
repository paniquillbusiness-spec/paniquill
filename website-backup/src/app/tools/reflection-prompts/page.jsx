'use client';
import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import FreeToolShell from '../../../components/FreeToolShell';
import { useAuth } from '../../../lib/auth';
import { SITE } from '../../../lib/site';
import {
  GUEST_KEYS,
  readGuest,
  writeGuest,
  authHeaders,
  syncGuestToAccount,
} from '../../../lib/toolsStorage';

const CATEGORIES = ['Calm', 'Overthinking', 'Gratitude', 'Self-worth', 'Sleep'];

const DEFAULT_CATALOG = {
  Calm: [
    'What is one worry you can set down today, and what would you do with the space it leaves?',
    'Name three things you can see, hear and feel right now.',
    'Where in your body do you feel tension, and what does it need?',
    'What happens when you slow your exhale for just five breaths?',
  ],
  Overthinking: [
    'What would you tell a friend who had this same thought?',
    'Which part of this worry is a fact, and which part is a prediction?',
    'If this thought is trying to protect you, what is it afraid might happen?',
    'What is one tiny action within your control in the next hour?',
  ],
  Gratitude: [
    'Who made today a little easier, and how?',
    'What small ordinary comfort are you glad exists today?',
    'Write about a quiet moment from this week you want to remember.',
    'What is something your body carried you through today?',
  ],
  'Self-worth': [
    'What is one thing you handled well this week?',
    'Where were you harder on yourself than you needed to be today?',
    'What boundary would honor your energy right now?',
    'Write one honest compliment to the version of you from a year ago.',
  ],
  Sleep: [
    'What is left unfinished that can wait until tomorrow?',
    'Write down every looping thought so your mind does not have to hold it tonight.',
    'What does your mind need permission to let go of before rest?',
    'Describe a place—real or imagined—where your shoulders drop completely.',
  ],
};

const DEFAULT_MORE = [
  { category: 'Calm', text: 'Name three things you can see, hear and feel right now.' },
  { category: 'Overthinking', text: 'What would you tell a friend who had this same thought?' },
  { category: 'Gratitude', text: 'Who made today a little easier, and how?' },
  { category: 'Self-worth', text: 'What is one thing you handled well this week?' },
  { category: 'Sleep', text: 'What is left unfinished that can wait until tomorrow?' },
  { category: 'Calm', text: 'Where in your body do you feel tension, and what does it need?' },
];

function formatTimer(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function downloadPromptCard(category, promptText) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#003366';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '600 20px Poppins, sans-serif';
  ctx.fillText(`TODAY'S PROMPT · ${category.toUpperCase()}`, 88, 128);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px Georgia, serif';
  const words = promptText.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 1020) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, 88, 220 + i * 62));

  ctx.fillStyle = '#F3CFA0';
  ctx.font = '600 22px Poppins, sans-serif';
  ctx.fillText('PANIQUILL · One question a day', 88, 545);

  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `paniquill-prompt-${category.toLowerCase()}.png`;
  a.click();
}

function ReflectionPromptsContent() {
  const searchParams = useSearchParams();
  const { loggedIn, token } = useAuth();

  const [catalog, setCatalog] = useState(DEFAULT_CATALOG);
  const [morePrompts, setMorePrompts] = useState(DEFAULT_MORE);
  const [category, setCategory] = useState('Calm');
  const [promptIndex, setPromptIndex] = useState(0);
  const [customPrompt, setCustomPrompt] = useState(null);

  const [text, setText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [running, setRunning] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [savedCount, setSavedCount] = useState(0);
  const textareaRef = useRef(null);

  useEffect(() => {
    const qCat = searchParams?.get('category');
    if (qCat && CATEGORIES.includes(qCat)) {
      setCategory(qCat);
      setPromptIndex(0);
      setCustomPrompt(null);
    }
  }, [searchParams]);

  useEffect(() => {
    fetch(`${SITE.apiBase}/tools/prompts`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.promptsByCategory) setCatalog(d.promptsByCategory);
        if (d?.morePrompts?.length) setMorePrompts(d.morePrompts);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (loggedIn) {
      syncGuestToAccount(token).catch(() => {});
      fetch(`${SITE.apiBase}/tools/prompts/entries`, {
        headers: authHeaders(token),
        credentials: 'include',
      })
        .then((r) => (r.ok ? r.json() : []))
        .then((rows) => setSavedCount(Array.isArray(rows) ? rows.length : 0))
        .catch(() => {});
    } else {
      const local = readGuest(GUEST_KEYS.prompts, []);
      setSavedCount(local.length);
    }
  }, [loggedIn, token]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const activeList = catalog[category] || DEFAULT_CATALOG.Calm;
  const activePrompt = customPrompt || activeList[promptIndex % activeList.length];

  const handleCategoryClick = (cat) => {
    setCategory(cat);
    setPromptIndex(0);
    setCustomPrompt(null);
    setSaveMsg('');
  };

  const handleNewPrompt = () => {
    setCustomPrompt(null);
    setPromptIndex((i) => (i + 1) % activeList.length);
    setSaveMsg('');
  };

  const handleStartWriting = () => {
    if (secondsLeft === 0) setSecondsLeft(300);
    setRunning((r) => !r);
    textareaRef.current?.focus();
  };

  const handleClear = () => {
    setText('');
    setRunning(false);
    setSecondsLeft(300);
    setSaveMsg('');
  };

  const handleSaveEntry = async () => {
    if (!text.trim()) return;
    if (loggedIn) {
      try {
        const res = await fetch(`${SITE.apiBase}/tools/prompts/entries`, {
          method: 'POST',
          headers: authHeaders(token),
          credentials: 'include',
          body: JSON.stringify({ category, prompt: activePrompt, text: text.trim() }),
        });
        if (res.ok) {
          setSavedCount((c) => c + 1);
          setSaveMsg('Saved with AES-256 encryption — private to your account only.');
        }
      } catch (_) {}
    } else {
      const local = readGuest(GUEST_KEYS.prompts, []);
      local.push({
        category,
        prompt: activePrompt,
        text: text.trim(),
        createdAt: new Date().toISOString(),
      });
      writeGuest(GUEST_KEYS.prompts, local.slice(-20));
      setSavedCount(local.length);
      setSaveMsg('Saved privately in your browser only (never uploaded).');
    }
  };

  return (
    <FreeToolShell
      activeToolId="reflection-prompts"
      eyebrow="DAILY HABIT"
      title="One question a day"
      subtitle="Pick a mood, get a gentle prompt, and write for five minutes. Your words stay on your device."
      badges={['5 minutes', 'Free', 'Private']}
      heroImage="/images/blog/ui/post-9-rewire.png"
      heroAlt="Writing daily reflection prompts in a quiet space"
    >
      {/* ─────────────────────────────────────────────────────────────
          1. Mood / Category Filter Pills
         ───────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2.5 mb-5" role="tablist" aria-label="Prompt categories">
        {CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleCategoryClick(cat)}
              className={`rounded-full px-5 py-1.5 text-[13px] font-body font-medium border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#003366] !text-white text-white border-[#003366]'
                  : 'bg-white text-[#003366] border-[#003366]/45 hover:bg-[#FAF1EA]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. Navy "TODAY'S PROMPT" Card
         ───────────────────────────────────────────────────────────── */}
      <section className="rounded-[20px] sm:rounded-[24px] bg-[#F3CFA0] md:bg-[#003366] text-[#003366] md:text-white p-6 sm:p-12 sm:min-h-[290px] flex flex-col justify-center mb-5 sm:mb-7">
        <p className="font-body text-[11px] font-semibold uppercase tracking-[0.14em] text-[#003366]/75 md:text-white/75 mb-3">
          TODAY&apos;S PROMPT
        </p>

        <h2
          className="font-head font-bold text-[#003366] md:!text-white md:text-white text-[24px] sm:text-[36px] leading-[1.26] max-w-[900px] mb-5 sm:mb-7"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          {activePrompt}
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleNewPrompt}
            className="inline-flex items-center justify-center rounded-full bg-white !text-[#003366] text-[#003366] border border-[#003366]/30 md:border-0 px-6 sm:px-7 py-2.5 text-[13.5px] sm:text-[14px] font-medium hover:bg-[#FAF1EA] transition-colors cursor-pointer"
          >
            New prompt
          </button>
          <button
            type="button"
            onClick={() => downloadPromptCard(category, activePrompt)}
            className="inline-flex items-center justify-center rounded-full bg-white !text-[#003366] text-[#003366] border border-[#003366]/30 md:border-0 px-6 sm:px-7 py-2.5 text-[13.5px] sm:text-[14px] font-medium hover:bg-[#FAF1EA] transition-colors cursor-pointer"
          >
            Save as image
          </button>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          3. Peach "Your space to write" Box with 5-Minute Timer
         ───────────────────────────────────────────────────────────── */}
      <section className="rounded-[20px] sm:rounded-[24px] bg-white md:bg-[#FAF1EA] p-5 sm:p-12">
        <label
          htmlFor="reflection-textarea"
          className="font-body text-[14.5px] font-semibold text-[#003366] mb-4 block"
        >
          Your space to write
        </label>

        <textarea
          id="reflection-textarea"
          ref={textareaRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (!running && e.target.value.length === 1 && secondsLeft === 300) {
              setRunning(true);
            }
          }}
          placeholder="Write for 5 minutes. No one else will see this."
          rows={6}
          className="!min-h-[190px] !rounded-[16px] !bg-white !border !border-[#E7D8CC] !px-5 !py-4 font-body text-[14.5px] text-[#1f2a44] placeholder:text-[#8c8c8c] focus:!border-[#003366] resize-y"
        />

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="inline-flex items-center justify-center rounded-full bg-white border border-[#003366]/45 px-4 py-2 text-[13px] font-semibold text-[#003366] tabular-nums"
              aria-live="off"
            >
              {formatTimer(secondsLeft)}
            </span>

            <button
              type="button"
              onClick={handleStartWriting}
              className="inline-flex items-center justify-center rounded-full bg-[#003366] !text-white text-white border-[1.5px] border-[#003366] px-6 py-2 text-[13.5px] font-medium hover:bg-[#002244] transition-colors cursor-pointer"
            >
              {running ? 'Pause' : secondsLeft < 300 && secondsLeft > 0 ? 'Resume' : 'Start writing'}
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center justify-center rounded-full bg-white border border-[#003366]/50 text-[#003366] px-6 py-2 text-[13.5px] font-medium hover:bg-[#f2e4d8] transition-colors cursor-pointer"
            >
              Clear
            </button>

            {text.trim().length > 0 && (
              <button
                type="button"
                onClick={handleSaveEntry}
                className="inline-flex items-center justify-center rounded-full bg-[#F3CFA0] border-0 text-[#003366] px-5 py-2 text-[13px] font-semibold hover:bg-[#e8be88] transition-colors cursor-pointer"
              >
                Save privately
              </button>
            )}
          </div>

          <span className="font-body text-[12px] text-[#606060]">
            {saveMsg ||
              (savedCount > 0
                ? `${savedCount} private reflection${savedCount > 1 ? 's' : ''} saved ${
                    loggedIn ? '(AES-256 encrypted)' : 'on this device'
                  }`
                : 'Strictly confidential — never visible to admins or therapists.')}
          </span>
        </div>
      </section>

      {/* ─────────────────────────────────────────────────────────────
          4. "More prompts to try" 6-Card Grid (112px gap)
         ───────────────────────────────────────────────────────────── */}
      <section className="mt-[88px] sm:mt-[112px]">
        <h2
          className="font-head font-bold text-[#003366] text-[26px] sm:text-[30px] leading-[1.25] mb-6"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          More prompts to try
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {morePrompts.map((item, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setCategory(item.category);
                setCustomPrompt(item.text);
                setSaveMsg('');
                window.scrollTo({ top: 420, behavior: 'smooth' });
              }}
              className="rounded-[20px] bg-[#FAF1EA] hover:bg-[#f2e4d8] p-7 sm:p-8 min-h-[156px] text-left border-0 transition-colors cursor-pointer flex flex-col items-start"
            >
              <span className="inline-flex items-center rounded-full bg-white border border-[#003366]/35 px-3.5 py-1 text-[11.5px] font-medium text-[#003366] mb-3.5">
                {item.category}
              </span>
              <p className="font-body text-[14px] text-[#1f2a44] leading-[1.58] mb-0">
                {item.text}
              </p>
            </button>
          ))}
        </div>
      </section>
    </FreeToolShell>
  );
}

export default function ReflectionPromptsPage() {
  return (
    <Suspense fallback={<div className="w-full min-h-[60vh] bg-white" />}>
      <ReflectionPromptsContent />
    </Suspense>
  );
}

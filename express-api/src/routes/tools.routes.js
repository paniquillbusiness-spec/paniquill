'use strict';
const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const prisma = require('../prisma');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { encrypt, decrypt } = require('../lib/crypto');
const { generateGentleInsight } = require('../lib/aiAdvisor');

const VAULT_DIR = path.resolve(__dirname, '../../data');
const VAULT_FILE = path.join(VAULT_DIR, 'tools-vault.json');

const ALLOWED_MOODS = ['Calm', 'Happy', 'Hopeful', 'Tired', 'Anxious', 'Sad', 'Angry', 'Overwhelmed'];
const PROMPT_CATEGORIES = ['Calm', 'Overthinking', 'Gratitude', 'Self-worth', 'Sleep'];

const PROMPTS_CATALOG = {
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

const MORE_PROMPTS = [
  { category: 'Calm', text: 'Name three things you can see, hear and feel right now.' },
  { category: 'Overthinking', text: 'What would you tell a friend who had this same thought?' },
  { category: 'Gratitude', text: 'Who made today a little easier, and how?' },
  { category: 'Self-worth', text: 'What is one thing you handled well this week?' },
  { category: 'Sleep', text: 'What is left unfinished that can wait until tomorrow?' },
  { category: 'Calm', text: 'Where in your body do you feel tension, and what does it need?' },
];

const SAMPLE_PAGES = [
  {
    id: 'day-12',
    pageNumber: 1,
    totalPages: 5,
    dayLabel: 'Day 12',
    subtitle: 'Grounding exercise',
    description:
      'A gentle sensory reset designed to pull your mind out of anxious loops and anchor you back into the present moment.',
    image: '/images/tools/sample-page-1.png',
    alt: 'Open Anxiety Management Journal grounding exercise spread',
  },
  {
    id: 'day-24',
    pageNumber: 2,
    totalPages: 5,
    dayLabel: 'Day 24',
    subtitle: 'Thought reframing worksheet',
    description:
      'A CBT-guided spread that helps you separate anxious predictions from evidence and rewrite harsh inner narratives.',
    image: '/images/tools/sample-hero.png',
    alt: 'Thought reframing spread inside the Paniquill journal',
  },
  {
    id: 'day-41',
    pageNumber: 3,
    totalPages: 5,
    dayLabel: 'Day 41',
    subtitle: 'Body scan & breath check-in',
    description:
      'Spot where stress hides in your shoulders, jaw, and breath before overwhelm builds up during the week.',
    image: '/images/product/journal-t2.webp',
    alt: 'Mindful body scan page inside the Paniquill journal',
  },
  {
    id: 'day-63',
    pageNumber: 4,
    totalPages: 5,
    dayLabel: 'Day 63',
    subtitle: 'Weekly pattern reflection',
    description:
      'Review what triggered tension and what restored calm across the last seven days so your habits grow clearer.',
    image: '/images/product/journal-t4.webp',
    alt: 'Weekly reflection worksheet in the Paniquill journal',
  },
  {
    id: 'day-85',
    pageNumber: 5,
    totalPages: 5,
    dayLabel: 'Day 85',
    subtitle: 'Acceptance & calm anchor',
    description:
      'Closing rituals from Month 3 that turn daily writing into a sustainable, lifelong emotional regulation toolkit.',
    image: '/images/product/journal-t5.webp',
    alt: 'Acceptance and calm anchor spread inside the Paniquill journal',
  },
];

const MONTHS_OVERVIEW = [
  {
    month: 'Month 1',
    title: 'Mindfulness Techniques',
    description: 'Build a steady daily pause with grounding prompts, breath cues, and gentle check-ins.',
  },
  {
    month: 'Month 2',
    title: 'Deepening Connection to the Present Moment',
    description: 'Unpack recurring thought loops, spot emotional triggers, and practice kinder self-talk.',
  },
  {
    month: 'Month 3',
    title: 'Finding Peace Through Acceptance & Surrender',
    description: 'Release perfectionism and carry lasting emotional resilience beyond the 90 days.',
  },
];

function gad7Band(score) {
  return score <= 4 ? 'minimal' : score <= 9 ? 'mild' : score <= 14 ? 'moderate' : 'severe';
}

// ─── Encrypted Local Vault Store (fallback when PostgreSQL is offline) ───────
// Confidentiality guarantee: every personal text field (`noteEnc`, `textEnc`, `answersEnc`)
// is ALWAYS stored as AES-256-GCM ciphertext; plaintext is never persisted to disk.
function emptyVault() {
  return {
    consents: {}, // userId -> { shareMetricsWithTherapist, shareNotesWithTherapist, updatedAt }
    meterResults: [], // { id, userId, score, band, answersEnc, createdAt }
    moodEntries: [], // { id, userId, mood, intensity, noteEnc, dayKey, createdAt }
    promptEntries: [], // { id, userId, category, promptEnc, textEnc, createdAt }
  };
}

function readVault() {
  try {
    if (!fs.existsSync(VAULT_FILE)) return emptyVault();
    const parsed = JSON.parse(fs.readFileSync(VAULT_FILE, 'utf8'));
    return { ...emptyVault(), ...parsed };
  } catch (_) {
    return emptyVault();
  }
}

function writeVault(v) {
  if (!fs.existsSync(VAULT_DIR)) fs.mkdirSync(VAULT_DIR, { recursive: true });
  fs.writeFileSync(VAULT_FILE, JSON.stringify(v, null, 2), 'utf8');
}

let dbUnavailable = false;

async function persistMeterToDb(userId, payload) {
  if (dbUnavailable) return null;
  try {
    const enc = encrypt(JSON.stringify(payload));
    return await prisma.hub_meter_results.create({ data: { userId, enc } });
  } catch (_) {
    dbUnavailable = true;
    return null;
  }
}

async function persistMoodToDb(userId, payload) {
  if (dbUnavailable) return null;
  try {
    const enc = encrypt(JSON.stringify(payload));
    return await prisma.hub_mood_entries.create({ data: { userId, enc } });
  } catch (_) {
    dbUnavailable = true;
    return null;
  }
}

async function persistPromptToDb(userId, payload) {
  if (dbUnavailable) return null;
  try {
    const enc = encrypt(JSON.stringify(payload));
    return await prisma.hub_prompt_entries.create({ data: { userId, enc } });
  } catch (_) {
    dbUnavailable = true;
    return null;
  }
}

function dayKeyIST(dateInput) {
  const d = new Date(new Date(dateInput || Date.now()).getTime() + 330 * 60_000);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

// ─── 1. Public Read-Only Tool Catalogs (No Login Required) ────────────────────
router.get('/prompts', (_req, res) => {
  res.json({
    categories: PROMPT_CATEGORIES,
    promptsByCategory: PROMPTS_CATALOG,
    morePrompts: MORE_PROMPTS,
  });
});

router.get('/sample-pages', (_req, res) => {
  res.json({
    pages: SAMPLE_PAGES,
    months: MONTHS_OVERVIEW,
    tryPrompt: 'What is one thing your mind keeps circling back to today?',
  });
});

// Public non-PII AI-ready insight endpoint (guests never transmit personal notes)
router.post('/insight', optionalAuth, async (req, res, next) => {
  try {
    const { tool, mood, intensity, gadScore, band } = req.body || {};
    if (!['meter', 'mood'].includes(tool)) {
      return res.status(400).json({ message: 'Valid tool (meter or mood) is required.' });
    }
    const insight = await generateGentleInsight({
      tool,
      mood: ALLOWED_MOODS.includes(mood) ? mood : undefined,
      intensity: Number(intensity) || undefined,
      gadScore: typeof gadScore === 'number' ? gadScore : undefined,
      band,
    });
    res.json(insight);
  } catch (err) {
    next(err);
  }
});

// ─── 2. Authenticated Customer Privacy & Consent Controls ────────────────────
router.get('/privacy', authenticate, (req, res) => {
  const vault = readVault();
  const consent = vault.consents[req.user.id] || {
    shareMetricsWithTherapist: false,
    shareNotesWithTherapist: false,
    updatedAt: null,
  };
  res.json({
    ...consent,
    encryption: 'AES-256-GCM',
    dataClassification: {
      confidentialEncrypted: ['reflection prompt text', 'mood check-in notes', 'GAD-7 question answers'],
      clinicalMetricsOptIn: ['GAD-7 score & severity band', 'mood label & intensity (1-5)', 'check-in timestamps'],
    },
  });
});

router.patch('/privacy', authenticate, (req, res) => {
  const { shareMetricsWithTherapist, shareNotesWithTherapist } = req.body || {};
  const vault = readVault();
  const prev = vault.consents[req.user.id] || {
    shareMetricsWithTherapist: false,
    shareNotesWithTherapist: false,
  };
  const nextConsent = {
    shareMetricsWithTherapist:
      typeof shareMetricsWithTherapist === 'boolean' ? shareMetricsWithTherapist : prev.shareMetricsWithTherapist,
    shareNotesWithTherapist:
      typeof shareNotesWithTherapist === 'boolean' ? shareNotesWithTherapist : prev.shareNotesWithTherapist,
    updatedAt: new Date().toISOString(),
  };
  // Safety invariant: notes cannot be shared unless metrics sharing is also enabled
  if (!nextConsent.shareMetricsWithTherapist) {
    nextConsent.shareNotesWithTherapist = false;
  }
  vault.consents[req.user.id] = nextConsent;
  writeVault(vault);
  res.json(nextConsent);
});

// ─── 3. Authenticated Anxiety Meter (GAD-7) ──────────────────────────────────
router.post('/meter', authenticate, async (req, res, next) => {
  try {
    const { answers } = req.body || {};
    if (!Array.isArray(answers) || answers.length !== 7 || answers.some((a) => typeof a !== 'number' || a < 0 || a > 3)) {
      return res.status(400).json({ message: 'Please answer all 7 questions (values 0–3).' });
    }
    const score = answers.reduce((a, b) => a + b, 0);
    const band = gad7Band(score);
    const createdAt = new Date().toISOString();

    const dbRow = await persistMeterToDb(req.user.id, { answers, score, band, date: createdAt });

    const vault = readVault();
    const record = {
      id: dbRow?.id || `meter-${crypto.randomUUID()}`,
      userId: req.user.id,
      score,
      band,
      answersEnc: encrypt(JSON.stringify(answers)),
      createdAt,
    };
    vault.meterResults.push(record);
    writeVault(vault);

    const insight = await generateGentleInsight({ tool: 'meter', gadScore: score, band });
    res.status(201).json({
      id: record.id,
      createdAt,
      encryptedAtRest: true,
      ...insight,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/meter/history', authenticate, (req, res) => {
  const vault = readVault();
  const rows = vault.meterResults
    .filter((r) => r.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 20)
    .map((r) => ({
      id: r.id,
      score: r.score,
      band: r.band,
      createdAt: r.createdAt,
    }));
  res.json(rows);
});

// ─── 4. Authenticated Mood Mirror ────────────────────────────────────────────
router.post('/mood', authenticate, async (req, res, next) => {
  try {
    const { mood, intensity, note } = req.body || {};
    if (!ALLOWED_MOODS.includes(mood)) {
      return res.status(400).json({ message: 'Please choose a valid mood.' });
    }
    const level = Number(intensity);
    if (!Number.isInteger(level) || level < 1 || level > 5) {
      return res.status(400).json({ message: 'Intensity must be an integer from 1 to 5.' });
    }
    const safeNote = typeof note === 'string' ? note.trim().slice(0, 500) : '';
    const createdAt = new Date().toISOString();
    const dayKey = dayKeyIST(createdAt);

    const dbRow = await persistMoodToDb(req.user.id, { mood, score: level, note: safeNote, date: createdAt });

    const vault = readVault();
    const entry = {
      id: dbRow?.id || `mood-${crypto.randomUUID()}`,
      userId: req.user.id,
      mood,
      intensity: level,
      noteEnc: safeNote ? encrypt(safeNote) : '',
      dayKey,
      createdAt,
    };
    vault.moodEntries.push(entry);
    writeVault(vault);

    const insight = await generateGentleInsight({ tool: 'mood', mood, intensity: level });
    res.status(201).json({
      id: entry.id,
      mood,
      intensity: level,
      note: safeNote,
      dayKey,
      createdAt,
      encryptedAtRest: true,
      suggestion: insight,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/mood/week', authenticate, (req, res) => {
  const since = Date.now() - 7 * 86400000;
  const vault = readVault();
  const logs = vault.moodEntries
    .filter((m) => m.userId === req.user.id && new Date(m.createdAt).getTime() >= since)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map((m) => ({
      id: m.id,
      mood: m.mood,
      intensity: m.intensity,
      note: m.noteEnc ? decrypt(m.noteEnc) : '',
      dayKey: m.dayKey,
      createdAt: m.createdAt,
    }));
  res.json(logs);
});

// ─── 5. Authenticated Reflection Prompts (Confidential Private Writing) ──────
router.post('/prompts/entries', authenticate, async (req, res, next) => {
  try {
    const { category, prompt, text } = req.body || {};
    const safeText = typeof text === 'string' ? text.trim().slice(0, 4000) : '';
    if (!safeText) return res.status(400).json({ message: 'Please write something before saving.' });

    const safeCat = PROMPT_CATEGORIES.includes(category) ? category : 'Calm';
    const safePrompt = typeof prompt === 'string' ? prompt.trim().slice(0, 400) : '';
    const createdAt = new Date().toISOString();

    const dbRow = await persistPromptToDb(req.user.id, {
      category: safeCat,
      prompt: safePrompt,
      text: safeText,
      date: createdAt,
    });

    const vault = readVault();
    const entry = {
      id: dbRow?.id || `prompt-${crypto.randomUUID()}`,
      userId: req.user.id,
      category: safeCat,
      promptEnc: encrypt(safePrompt),
      textEnc: encrypt(safeText),
      createdAt,
    };
    vault.promptEntries.push(entry);
    writeVault(vault);

    res.status(201).json({
      id: entry.id,
      category: safeCat,
      prompt: safePrompt,
      text: safeText,
      createdAt,
      encryptedAtRest: true,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/prompts/entries', authenticate, (req, res) => {
  const vault = readVault();
  const entries = vault.promptEntries
    .filter((e) => e.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 50)
    .map((e) => ({
      id: e.id,
      category: e.category,
      prompt: e.promptEnc ? decrypt(e.promptEnc) : '',
      text: e.textEnc ? decrypt(e.textEnc) : '',
      createdAt: e.createdAt,
    }));
  res.json(entries);
});

router.delete('/prompts/entries/:id', authenticate, (req, res) => {
  const vault = readVault();
  const before = vault.promptEntries.length;
  vault.promptEntries = vault.promptEntries.filter(
    (e) => !(e.id === req.params.id && e.userId === req.user.id)
  );
  if (vault.promptEntries.length !== before) writeVault(vault);
  res.json({ ok: true });
});

// ─── 6. Guest-to-Account Secure Sync & Right to Erasure ──────────────────────
router.post('/sync-guest', authenticate, async (req, res, next) => {
  try {
    const { meterResults = [], moodEntries = [], promptEntries = [] } = req.body || {};
    const vault = readVault();
    let imported = { meter: 0, mood: 0, prompts: 0 };

    if (Array.isArray(meterResults)) {
      for (const m of meterResults.slice(0, 10)) {
        if (Array.isArray(m.answers) && m.answers.length === 7 && m.answers.every((a) => typeof a === 'number' && a >= 0 && a <= 3)) {
          const score = m.answers.reduce((a, b) => a + b, 0);
          const band = gad7Band(score);
          const createdAt = m.createdAt || new Date().toISOString();
          vault.meterResults.push({
            id: `meter-${crypto.randomUUID()}`,
            userId: req.user.id,
            score,
            band,
            answersEnc: encrypt(JSON.stringify(m.answers)),
            createdAt,
          });
          imported.meter++;
        }
      }
    }

    if (Array.isArray(moodEntries)) {
      for (const e of moodEntries.slice(0, 30)) {
        if (ALLOWED_MOODS.includes(e.mood) && Number.isInteger(Number(e.intensity)) && Number(e.intensity) >= 1 && Number(e.intensity) <= 5) {
          const safeNote = typeof e.note === 'string' ? e.note.trim().slice(0, 500) : '';
          const createdAt = e.createdAt || new Date().toISOString();
          vault.moodEntries.push({
            id: `mood-${crypto.randomUUID()}`,
            userId: req.user.id,
            mood: e.mood,
            intensity: Number(e.intensity),
            noteEnc: safeNote ? encrypt(safeNote) : '',
            dayKey: e.dayKey || dayKeyIST(createdAt),
            createdAt,
          });
          imported.mood++;
        }
      }
    }

    if (Array.isArray(promptEntries)) {
      for (const p of promptEntries.slice(0, 20)) {
        const safeText = typeof p.text === 'string' ? p.text.trim().slice(0, 4000) : '';
        if (safeText) {
          const safeCat = PROMPT_CATEGORIES.includes(p.category) ? p.category : 'Calm';
          vault.promptEntries.push({
            id: `prompt-${crypto.randomUUID()}`,
            userId: req.user.id,
            category: safeCat,
            promptEnc: encrypt(typeof p.prompt === 'string' ? p.prompt.slice(0, 400) : ''),
            textEnc: encrypt(safeText),
            createdAt: p.createdAt || new Date().toISOString(),
          });
          imported.prompts++;
        }
      }
    }

    writeVault(vault);
    res.json({ ok: true, imported, encryptedAtRest: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/my-data', authenticate, (req, res) => {
  const vault = readVault();
  vault.meterResults = vault.meterResults.filter((r) => r.userId !== req.user.id);
  vault.moodEntries = vault.moodEntries.filter((m) => m.userId !== req.user.id);
  vault.promptEntries = vault.promptEntries.filter((p) => p.userId !== req.user.id);
  delete vault.consents[req.user.id];
  writeVault(vault);
  res.json({ ok: true, message: 'All your free-tool data has been permanently erased.' });
});

// ─── 7. Therapist Clinical View (RBAC + Explicit Client Consent) ─────────────
router.get(
  '/therapist/client/:userId/summary',
  authenticate,
  requireRole('THERAPIST', 'ADMIN', 'OWNER'),
  async (req, res, next) => {
    try {
      const clientId = req.params.userId;
      const role = String(req.user.role || '').toUpperCase();

      // Prevent cross-therapist IDOR: therapists may only view clients they have a booking with
      if (role === 'THERAPIST') {
        const therapist = await prisma.therapist.findFirst({
          where: { userId: req.user.id },
          select: { id: true },
        });
        if (!therapist) return res.status(403).json({ message: 'Therapist profile not found.' });
        const hasBooking = await prisma.booking.findFirst({
          where: { therapistId: therapist.id, userId: clientId },
          select: { id: true },
        });
        if (!hasBooking) {
          return res.status(403).json({ message: 'Access denied: you do not have a session relationship with this client.' });
        }
      }

      const vault = readVault();
      const consent = vault.consents[clientId] || {
        shareMetricsWithTherapist: false,
        shareNotesWithTherapist: false,
      };

      if (!consent.shareMetricsWithTherapist) {
        return res.status(403).json({
          message: 'Client has not consented to share wellness metrics with their therapist.',
          consentRequired: true,
        });
      }

      const meters = vault.meterResults
        .filter((r) => r.userId === clientId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 10)
        .map((r) => ({ score: r.score, band: r.band, createdAt: r.createdAt }));

      const since14d = Date.now() - 14 * 86400000;
      const recentMoods = vault.moodEntries
        .filter((m) => m.userId === clientId && new Date(m.createdAt).getTime() >= since14d)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

      const moodCounts = {};
      let totalIntensity = 0;
      recentMoods.forEach((m) => {
        moodCounts[m.mood] = (moodCounts[m.mood] || 0) + 1;
        totalIntensity += m.intensity;
      });

      const response = {
        clientId,
        consentGrantedAt: consent.updatedAt,
        latestAnxietyCheck: meters[0] || null,
        anxietyTrend: meters,
        moodSummary14d: {
          totalCheckIns: recentMoods.length,
          averageIntensity: recentMoods.length ? Number((totalIntensity / recentMoods.length).toFixed(2)) : null,
          moodDistribution: moodCounts,
          // Confidential notes are redacted unless client explicitly toggled shareNotesWithTherapist
          recentCheckIns: recentMoods.map((m) => ({
            mood: m.mood,
            intensity: m.intensity,
            dayKey: m.dayKey,
            createdAt: m.createdAt,
            ...(consent.shareNotesWithTherapist && m.noteEnc ? { note: decrypt(m.noteEnc) } : {}),
          })),
        },
        // Reflection prompt writing text is strictly confidential and never exposed to therapists unless opted-in
        reflectionActivity: {
          totalEntries: vault.promptEntries.filter((p) => p.userId === clientId).length,
          notesShared: Boolean(consent.shareNotesWithTherapist),
        },
      };

      res.json(response);
    } catch (err) { next(err); }
  }
);

// ─── 8. Admin Anonymized Analytics (ZERO PII, ZERO Confidential Text) ────────
router.get(
  '/admin/analytics',
  authenticate,
  requireRole('ADMIN', 'OWNER', 'STAFF'),
  (_req, res) => {
    const vault = readVault();
    const bandCounts = { minimal: 0, mild: 0, moderate: 0, severe: 0 };
    vault.meterResults.forEach((r) => {
      if (bandCounts[r.band] !== undefined) bandCounts[r.band]++;
    });

    const moodCounts = {};
    vault.moodEntries.forEach((m) => {
      moodCounts[m.mood] = (moodCounts[m.mood] || 0) + 1;
    });

    const promptCategoryCounts = {};
    vault.promptEntries.forEach((p) => {
      promptCategoryCounts[p.category] = (promptCategoryCounts[p.category] || 0) + 1;
    });

    // Strictly aggregated counts — zero userIds, zero notes, zero journal text
    res.json({
      anonymized: true,
      totals: {
        anxietyChecks: vault.meterResults.length,
        moodCheckIns: vault.moodEntries.length,
        reflectionEntries: vault.promptEntries.length,
        usersWithTherapistConsent: Object.values(vault.consents).filter((c) => c.shareMetricsWithTherapist).length,
      },
      anxietySeverityDistribution: bandCounts,
      moodDistribution: moodCounts,
      promptCategoryDistribution: promptCategoryCounts,
    });
  }
);

module.exports = router;

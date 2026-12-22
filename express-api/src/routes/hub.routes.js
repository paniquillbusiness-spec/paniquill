'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { encrypt, decrypt } = require('../lib/crypto');
const { paginate } = require('../lib/utils');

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

function gad7Band(score) {
  return score <= 4 ? 'minimal' : score <= 9 ? 'mild' : score <= 14 ? 'moderate' : 'severe';
}

const BAND_TEXT = {
  minimal: 'Your answers suggest very little anxiety over the last two weeks. Keep doing what helps you feel steady, and check in with yourself whenever you like.',
  mild: 'Your answers suggest some mild anxiety over the last two weeks. Gentle habits like journaling, rest and talking to someone you trust can help.',
  moderate: 'Your answers suggest a moderate level of anxiety over the last two weeks. It could really help to talk with a professional about how you are feeling.',
  severe: 'Your answers suggest a high level of anxiety over the last two weeks. You deserve support, and speaking with a professional is a good next step.',
};

const PROMPT_CATEGORIES = ['Mindfulness', 'Self-compassion', 'Acceptance', 'Gratitude'];

const PROMPTS = {
  Mindfulness: [
    'What can you see, hear and feel right now, in this very moment?',
    'Where in your body do you notice tension today? What does it feel like?',
    'Describe one small thing you did today with your full attention.',
    'What happens to your thoughts when you slow your breathing for one minute?',
    'Name five things around you that you usually overlook.',
  ],
  'Self-compassion': [
    'What would you say to a friend who felt the way you feel today?',
    'Write about a time you were harder on yourself than you needed to be.',
    'What do you need most right now, and how could you give a little of it to yourself?',
    'List three things you handled better than you give yourself credit for.',
    'What would it feel like to forgive yourself for one thing today?',
  ],
  Acceptance: [
    'What is one thing outside your control that you are trying to hold tightly? What if you loosened your grip a little?',
    'Which feeling have you been pushing away lately? Write to it as if it were a guest.',
    'What changes if you let this worry be here without trying to fix it?',
    'Write about something that is simply as it is today, without needing it to be different.',
    'What have you already survived that you once thought you could not?',
  ],
  Gratitude: [
    'What is one small thing that made today a little easier?',
    'Who has been kind to you recently, and what did it mean to you?',
    'Write about a place where you feel calm.',
    'What is something about your body you are thankful for today?',
    'Name something you are looking forward to, however small.',
  ],
};

function pickPrompt(category, offset = 0) {
  const list = PROMPTS[category] || PROMPTS.Mindfulness;
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
  const index = (dayOfYear + offset) % list.length;
  return list[index];
}

const MOODS = ['Calm', 'Hopeful', 'Grateful', 'Neutral', 'Anxious', 'Overwhelmed', 'Exhausted', 'Down'];
const MOOD_TO_CATEGORY = {
  Calm: 'Mindfulness',
  Hopeful: 'Gratitude',
  Grateful: 'Gratitude',
  Neutral: 'Mindfulness',
  Anxious: 'Acceptance',
  Overwhelmed: 'Self-compassion',
  Exhausted: 'Self-compassion',
  Down: 'Self-compassion',
};

// ─── Status ───────────────────────────────────────────────────────────────────
router.get('/status', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const activeUntil = user.planActiveUntil ? new Date(user.planActiveUntil) : null;
    const isSubscribed = Boolean(activeUntil && activeUntil > new Date());
    const trialEnds = user.trialEndsAt ? new Date(user.trialEndsAt) : null;
    const inTrial = Boolean(trialEnds && trialEnds > new Date());

    res.json({
      unlocked: isSubscribed || inTrial || user.role === 'ADMIN' || user.role === 'OWNER',
      planActiveUntil: activeUntil,
      trialEndsAt: trialEnds,
      isSubscribed,
      inTrial,
    });
  } catch (err) { next(err); }
});

router.get('/tools', authenticate, (_req, res) => {
  res.json({
    tools: [
      { id: 'meter', name: 'Anxiety Meter', description: 'Clinically-validated GAD-7 check-in' },
      { id: 'prompts', name: 'Daily Reflection Prompts', description: 'Curated prompts for inner stillness' },
      { id: 'mood', name: 'Mood Mirror', description: 'Track emotional patterns and triggers' },
      { id: 'companion', name: 'AI Companion', description: 'Gentle, confidential listening companion' },
    ],
  });
});

// ─── Meter ────────────────────────────────────────────────────────────────────
router.get('/meter/questions', authenticate, (_req, res) => {
  res.json({ questions: GAD7_QUESTIONS, answers: GAD7_ANSWERS });
});

router.post('/meter', authenticate, async (req, res, next) => {
  try {
    const { answers } = req.body;
    if (!Array.isArray(answers) || answers.length !== 7 || answers.some(a => typeof a !== 'number' || a < 0 || a > 3)) {
      return res.status(400).json({ message: 'Please answer all 7 questions.' });
    }
    const score = answers.reduce((a, b) => a + b, 0);
    const band = gad7Band(score);
    const enc = encrypt(JSON.stringify({ answers, score, band, date: new Date().toISOString() }));

    await prisma.hub_meter_results.create({
      data: {
        userId: req.user.id,
        enc,
      },
    });

    res.json({
      score,
      band,
      max: 21,
      explanation: BAND_TEXT[band],
      suggestTherapy: band === 'moderate' || band === 'severe',
      disclaimer: 'This is a self-check, not a diagnosis.',
    });
  } catch (err) { next(err); }
});

router.get('/meter/history', authenticate, async (req, res, next) => {
  try {
    const rows = await prisma.hub_meter_results.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    const results = rows.map((r) => {
      try {
        const d = JSON.parse(decrypt(r.enc));
        return { id: r.id, createdAt: r.createdAt, score: d.score, band: d.band };
      } catch {
        return null;
      }
    }).filter(Boolean);
    res.json(results);
  } catch (err) { next(err); }
});

router.delete('/meter/:id', authenticate, async (req, res, next) => {
  try {
    await prisma.hub_meter_results.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── Prompts ──────────────────────────────────────────────────────────────────
router.get('/prompts/today', authenticate, async (req, res, next) => {
  try {
    const category = String(req.query.category || 'Mindfulness');
    const offset = parseInt(req.query.n, 10) || 0;
    const dbPrompts = await prisma.hubPrompt.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    }).catch(() => []);
    const matching = dbPrompts.filter((p) => String(p.category || '').toLowerCase() === category.toLowerCase());
    const dayIndex = Math.floor(Date.now() / 86400000);
    const chosen = matching.length
      ? matching[(dayIndex + Math.abs(offset)) % matching.length].text
      : pickPrompt(category, offset);
    const cats = [...new Set([...PROMPT_CATEGORIES, ...dbPrompts.map((p) => p.category).filter(Boolean)])];
    res.json({ categories: cats, category, prompt: chosen });
  } catch (err) { next(err); }
});

router.post('/prompts/entries', authenticate, async (req, res, next) => {
  try {
    const { category, prompt, text } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ message: 'Text required.' });
    const enc = encrypt(JSON.stringify({ category, prompt, text, date: new Date().toISOString() }));
    const entry = await prisma.hub_prompt_entries.create({
      data: {
        userId: req.user.id,
        enc,
      },
    });
    res.json({ id: entry.id, createdAt: entry.createdAt });
  } catch (err) { next(err); }
});

router.get('/prompts/entries', authenticate, async (req, res, next) => {
  try {
    const rows = await prisma.hub_prompt_entries.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    const entries = rows.map((r) => {
      try {
        const d = JSON.parse(decrypt(r.enc));
        return { id: r.id, createdAt: r.createdAt, category: d.category, prompt: d.prompt, text: d.text };
      } catch {
        return { id: r.id, createdAt: r.createdAt, text: decrypt(r.enc) };
      }
    });
    res.json(entries);
  } catch (err) { next(err); }
});

router.delete('/prompts/entries/:id', authenticate, async (req, res, next) => {
  try {
    await prisma.hub_prompt_entries.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ─── Mood Mirror ──────────────────────────────────────────────────────────────
router.get('/mood/moods', authenticate, (_req, res) => res.json(MOODS));

router.post('/mood', authenticate, async (req, res, next) => {
  try {
    const { mood, intensity, note } = req.body;
    if (!MOODS.includes(mood)) return res.status(400).json({ message: 'Invalid mood' });
    const score = parseInt(intensity, 10);
    if (isNaN(score) || score < 1 || score > 5) return res.status(400).json({ message: 'Intensity must be 1 to 5' });

    const enc = encrypt(JSON.stringify({ mood, score, note: (note || '').slice(0, 500), date: new Date().toISOString() }));
    await prisma.hub_mood_entries.create({
      data: {
        userId: req.user.id,
        enc,
      },
    });

    const category = MOOD_TO_CATEGORY[mood] || 'Mindfulness';
    const prompt = pickPrompt(category);
    res.json({ ok: true, suggestion: prompt ? { category, prompt } : null });
  } catch (err) { next(err); }
});

router.get('/mood/week', authenticate, async (req, res, next) => {
  try {
    const since = new Date(Date.now() - 7 * 86400000);
    const rows = await prisma.hub_mood_entries.findMany({
      where: { userId: req.user.id, createdAt: { gte: since } },
      orderBy: { createdAt: 'asc' },
    });
    const logs = rows.map((r) => {
      try {
        const d = JSON.parse(decrypt(r.enc));
        return { id: r.id, createdAt: r.createdAt, ...d };
      } catch {
        return null;
      }
    }).filter(Boolean);
    res.json(logs);
  } catch (err) { next(err); }
});

// ─── Admin: Prompts Catalog Management ───────────────────────────────────────
router.get('/admin/prompts', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const where = {};
    if (req.query.category) where.category = req.query.category;
    if (req.query.status) where.status = req.query.status;

    const prompts = await prisma.hubPrompt.findMany({
      where,
      orderBy: [{ category: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
    res.json(prompts);
  } catch (err) { next(err); }
});

router.post('/admin/prompts', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { category, text, status } = req.body;
    if (!category || !text) return res.status(400).json({ message: 'Category and text required' });
    const prompt = await prisma.hubPrompt.create({
      data: {
        category,
        text: text.trim().slice(0, 400),
        status: status || 'draft',
      },
    });
    res.status(201).json(prompt);
  } catch (err) { next(err); }
});

router.patch('/admin/prompts/:id', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const { category, text, status } = req.body;
    const data = {};
    if (category !== undefined) data.category = category;
    if (text !== undefined) data.text = text.trim().slice(0, 400);
    if (status !== undefined) data.status = status;

    const prompt = await prisma.hubPrompt.update({
      where: { id: req.params.id },
      data,
    });
    res.json(prompt);
  } catch (err) { next(err); }
});

router.post('/admin/prompts/approve-all', authenticate, requireRole('ADMIN', 'OWNER', 'STAFF'), async (req, res, next) => {
  try {
    const where = { status: 'draft' };
    if (req.body.category) where.category = req.body.category;
    await prisma.hubPrompt.updateMany({
      where,
      data: { status: 'approved' },
    });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.delete('/admin/prompts/:id', authenticate, requireRole('ADMIN', 'OWNER'), async (req, res, next) => {
  try {
    await prisma.hubPrompt.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;

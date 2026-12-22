'use strict';
const router = require('express').Router();
const prisma = require('../prisma');
const { authenticate } = require('../middleware/auth');
const { requireHubAccess } = require('../middleware/requireHubAccess');
const { encrypt, decrypt } = require('../lib/crypto');
const { activeProvider, generateText } = require('../lib/ai');

const FALLBACK_REPLY = 'I hear you. Take a slow, deep breath. You are safe here, and we can take this one step at a time.';

router.get('/status', authenticate, (_req, res) => {
  const provider = activeProvider();
  res.json({ available: Boolean(provider), provider });
});

router.get('/history', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const rows = await prisma.companion_messages.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'asc' },
      take: 60,
    });
    const messages = rows.map((r) => {
      try {
        return { role: r.role, content: decrypt(r.enc), timestamp: r.createdAt };
      } catch {
        return null;
      }
    }).filter(Boolean);
    res.json({ messages });
  } catch (err) { next(err); }
});

router.post('/chat', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) return res.status(400).json({ message: 'Message required.' });

    const trimmed = message.trim().slice(0, 2000);
    const recentRows = await prisma.companion_messages.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 6,
    });
    const history = recentRows.reverse().map((r) => {
      try { return { role: r.role, content: decrypt(r.enc) }; } catch { return null; }
    }).filter(Boolean);
    history.push({ role: 'user', content: trimmed });

    let userMoodContext = null;
    try {
      const latestMoodEntry = await prisma.hub_mood_entries.findFirst({
        where: { userId: req.user.id },
        orderBy: { createdAt: 'desc' },
      });
      if (latestMoodEntry?.enc) {
        userMoodContext = JSON.parse(decrypt(latestMoodEntry.enc));
      }
    } catch (_) {}

    const systemPrompt = `You are Paniquill Companion, a deeply compassionate, warm, and friendly mental wellness companion.
Your goal is to be a safe, non-judgmental haven for the user.
- Tone: Gentle, warm, comforting, and validating.
- Keep responses concise and grounding (2 to 4 short sentences).
- Safety: Never diagnose or prescribe medication. If someone expresses self-harm or crisis, respond with compassion and share Tele-MANAS: 14416 / 1800-891-4416 (24x7 India).
${userMoodContext?.mood ? `Context: The user recently recorded their mood as "${userMoodContext.mood}" (intensity: ${userMoodContext.score || userMoodContext.intensity || 3}/5).` : ''}`;

    const aiReply = await generateText({
      system: systemPrompt,
      messages: history.slice(-6).map((h) => ({ role: h.role, content: h.content })),
      maxTokens: 260,
      temperature: 0.7,
    });
    const replyText = aiReply || FALLBACK_REPLY;

    await prisma.companion_messages.createMany({
      data: [
        { userId: req.user.id, role: 'user', enc: encrypt(trimmed) },
        { userId: req.user.id, role: 'assistant', enc: encrypt(replyText) },
      ],
    });

    res.json({ reply: replyText, emotion: 'calm', safety: false });
  } catch (err) { next(err); }
});

router.post('/new', authenticate, requireHubAccess, async (req, res, next) => {
  try {
    await prisma.companion_messages.deleteMany({ where: { userId: req.user.id } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;


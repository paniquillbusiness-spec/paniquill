'use strict';

/**
 * Unified AI text helper supporting Google Gemini (default, free tier) and Anthropic Claude.
 * Switch providers anytime via express-api/.env (AI_PROVIDER=gemini|claude) with zero code changes.
 * Privacy: callers must pass only anonymized text/stats (never name, email, phone, or IDs).
 */
function activeProvider() {
  const explicit = String(process.env.AI_PROVIDER || '').trim().toLowerCase();
  if (explicit === 'claude' && process.env.ANTHROPIC_API_KEY) return 'claude';
  if (explicit === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY) return 'claude';
  return null;
}

async function callGemini({ system, messages, maxTokens = 260, temperature = 0.7 }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const models = [
    process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    'gemini-2.5-flash-lite',
  ];

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content || '') }],
  }));

  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          signal: controller.signal,
          body: JSON.stringify({
            ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
            contents,
            generationConfig: { maxOutputTokens: maxTokens, temperature },
          }),
        }
      );
      if (res.status === 404 || res.status === 400 || res.status === 429 || res.status === 503) continue; // try fallback model
      if (!res.ok) return null;
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
      if (text) return text;
    } catch {
      // timeout or network error -> try fallback
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

async function callClaude({ system, messages, maxTokens = 260, temperature = 0.7 }) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-3-5-haiku-20241022',
        max_tokens: maxTokens,
        temperature,
        ...(system ? { system } : {}),
        messages: messages.map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: String(m.content || ''),
        })),
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.content?.map((c) => c.text || '').join('').trim();
    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function generateText({ system = '', messages = [], prompt = '', maxTokens = 260, temperature = 0.7 }) {
  const provider = activeProvider();
  if (!provider) return null;
  const msgs = messages.length ? messages : [{ role: 'user', content: prompt }];
  if (provider === 'claude') return callClaude({ system, messages: msgs, maxTokens, temperature });
  return callGemini({ system, messages: msgs, maxTokens, temperature });
}

module.exports = { activeProvider, generateText };

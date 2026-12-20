'use strict';

/**
 * Provider-agnostic AI wellness advisor seam.
 * PRIVACY RULE: Only receives structured non-PII metrics (mood, intensity, gadScore, band, category).
 * Never pass raw personal journal text, email, name, or phone here.
 *
 * Future upgrade: set AI_PROVIDER=gemini|openai|anthropic in .env and wire the HTTP call below.
 */

const GAD7_GUIDANCE = {
  minimal: {
    label: 'Minimal anxiety',
    summary:
      'Your answers point to very light anxiety over the past two weeks. Keep protecting the small routines that help you feel grounded.',
    tips: [
      'Notice one calm moment each evening and jot down what supported it.',
      'Protect consistent sleep and brief screen-free pauses during busy days.',
    ],
    recommendedPromptCategory: 'Gratitude',
    suggestTherapy: false,
  },
  mild: {
    label: 'Mild anxiety',
    summary:
      'Some everyday worry is showing up. A few small habits, like guided journaling and grounding exercises, can help you feel steadier.',
    tips: [
      'Try a 5-minute brain dump before bed to park looping thoughts on paper.',
      'Use a slow 4-second inhale and 6-second exhale whenever your chest feels tight.',
      'Check in with one reflection prompt each day to spot recurring triggers.',
    ],
    recommendedPromptCategory: 'Calm',
    suggestTherapy: false,
  },
  moderate: {
    label: 'Moderate anxiety',
    summary:
      'Worry has been taking up noticeable space over the past two weeks. Pairing daily grounding with a licensed therapist can bring real relief.',
    tips: [
      'Write down the loudest worry and separate what is in your control today from what is not.',
      'Step away for a 5-minute sensory reset: name 3 things you see, hear, and feel.',
      'Consider a free 15-minute discovery call with a Paniquill therapist to explore support.',
    ],
    recommendedPromptCategory: 'Overthinking',
    suggestTherapy: true,
  },
  severe: {
    label: 'Severe anxiety',
    summary:
      'Anxiety has felt heavy and persistent lately. You do not have to carry this alone—speaking with a compassionate professional is a strong next step.',
    tips: [
      'Keep today gently simple: focus only on the next one small step in front of you.',
      'Reach out to a trusted friend, family member, or licensed therapist for steady support.',
      'If you feel overwhelmed right now, contact a confidential helpline immediately.',
    ],
    recommendedPromptCategory: 'Calm',
    suggestTherapy: true,
  },
};

const MOOD_SUGGESTIONS = {
  Calm: {
    prompt: 'What helped create this quiet space today, and how can you protect it?',
    category: 'Gratitude',
  },
  Happy: {
    prompt: 'What small moment brought lightness to your day today?',
    category: 'Gratitude',
  },
  Hopeful: {
    prompt: 'What is one gentle step you feel ready to take this week?',
    category: 'Self-worth',
  },
  Tired: {
    prompt: 'What is left unfinished that can wait until tomorrow so you can rest?',
    category: 'Sleep',
  },
  Anxious: {
    prompt: 'What would help you feel a little safer right now?',
    category: 'Calm',
  },
  Sad: {
    prompt: 'What would you say to a close friend who was carrying this same heaviness?',
    category: 'Self-worth',
  },
  Angry: {
    prompt: 'What boundary or unmet need might be sitting underneath this frustration?',
    category: 'Overthinking',
  },
  Overwhelmed: {
    prompt: 'What is one worry you can set down today, and what would you do with the space it leaves?',
    category: 'Calm',
  },
};

async function generateGentleInsight({ tool, mood, intensity, gadScore, band }) {
  // shortcut: local deterministic clinical-rules engine until AI_PROVIDER (Gemini/OpenAI) is selected
  const provider = process.env.AI_PROVIDER || 'local';

  if (tool === 'meter') {
    const safeBand = GAD7_GUIDANCE[band] ? band : 'mild';
    const guide = GAD7_GUIDANCE[safeBand];
    return {
      provider,
      aiReady: true,
      score: typeof gadScore === 'number' ? gadScore : null,
      band: safeBand,
      label: guide.label,
      summary: guide.summary,
      tips: guide.tips,
      recommendedPromptCategory: guide.recommendedPromptCategory,
      suggestTherapy: guide.suggestTherapy,
      disclaimer: 'This is a self-check, not a diagnosis.',
      helpline: 'Tele-MANAS (24×7 India Helpline): 14416 or 1-800-891-4416',
    };
  }

  if (tool === 'mood') {
    const suggestion = MOOD_SUGGESTIONS[mood] || MOOD_SUGGESTIONS.Anxious;
    const highIntensity = Number(intensity) >= 4;
    return {
      provider,
      aiReady: true,
      mood: mood || 'Anxious',
      intensity: Number(intensity) || 3,
      prompt: suggestion.prompt,
      category: suggestion.category,
      suggestTherapy: highIntensity && ['Anxious', 'Overwhelmed', 'Sad', 'Angry'].includes(mood),
    };
  }

  return { provider, aiReady: true };
}

module.exports = {
  generateGentleInsight,
  GAD7_GUIDANCE,
  MOOD_SUGGESTIONS,
};

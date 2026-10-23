/** Static Journal Hub content. Prompts are original reflective questions; the GAD-7 wording is the standard public-domain instrument. */
export const GAD7_QUESTIONS = [
  'Feeling nervous, anxious or on edge',
  'Not being able to stop or control worrying',
  'Worrying too much about different things',
  'Trouble relaxing',
  'Being so restless that it is hard to sit still',
  'Becoming easily annoyed or irritable',
  'Feeling afraid, as if something awful might happen',
];
export const GAD7_ANSWERS = ['Not at all', 'Several days', 'More than half the days', 'Nearly every day'];

export type Band = 'minimal' | 'mild' | 'moderate' | 'severe';
/** Plain arithmetic, never AI: 0-4 minimal, 5-9 mild, 10-14 moderate, 15-21 severe. */
export function gad7Band(score: number): Band {
  return score <= 4 ? 'minimal' : score <= 9 ? 'mild' : score <= 14 ? 'moderate' : 'severe';
}
export const BAND_TEXT: Record<Band, string> = {
  minimal: 'Your answers suggest very little anxiety over the last two weeks. Keep doing what helps you feel steady, and check in with yourself whenever you like.',
  mild: 'Your answers suggest some mild anxiety over the last two weeks. Gentle habits like journaling, rest and talking to someone you trust can help.',
  moderate: 'Your answers suggest a moderate level of anxiety over the last two weeks. It could really help to talk with a professional about how you are feeling.',
  severe: 'Your answers suggest a high level of anxiety over the last two weeks. You deserve support, and speaking with a professional is a good next step.',
};

export const PROMPT_CATEGORIES = ['Mindfulness', 'Self-compassion', 'Acceptance', 'Gratitude'] as const;
export const PROMPTS: Record<string, string[]> = {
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

export const MOODS = ['calm', 'happy', 'hopeful', 'tired', 'anxious', 'sad', 'angry', 'overwhelmed'] as const;
/** Which prompt category to suggest after a mood check-in. */
export const MOOD_TO_CATEGORY: Record<string, string> = {
  calm: 'Gratitude', happy: 'Gratitude', hopeful: 'Gratitude', tired: 'Self-compassion', anxious: 'Mindfulness', sad: 'Self-compassion', angry: 'Acceptance', overwhelmed: 'Mindfulness',
};

/** Deterministic daily prompt: same for everyone on a given day, changes with the date. */
export function dailyPrompt(category: string, date = new Date(), offset = 0): string {
  const list = PROMPTS[category] ?? PROMPTS['Mindfulness'];
  const day = Math.floor(date.getTime() / 86_400_000);
  return list[(day + offset) % list.length];
}

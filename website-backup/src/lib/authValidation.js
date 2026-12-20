/**
 * Frontend auth validation — exact parity with express-api/src/lib/authValidation.js.
 */

export const MAX_EMAIL_LENGTH = 254;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 72;

const EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  'guerrillamail.com',
  'guerrillamail.net',
  'guerrillamail.org',
  'sharklasers.com',
  'grr.la',
  '10minutemail.com',
  '10minutemail.net',
  'yopmail.com',
  'yopmail.fr',
  'trashmail.com',
  'throwawaymail.com',
  'getnada.com',
  'dispostable.com',
  'fakeinbox.com',
  'maildrop.cc',
  'mintemail.com',
  'mohmal.com',
  'emailondeck.com',
  'burnermail.io',
  'tempinbox.com',
  'nada.email',
]);

export const BREACHED_PASSWORDS = new Set([
  'password',
  'password1',
  'password1!',
  'password123',
  'password123!',
  'p@ssword1',
  'p@ssw0rd',
  'p@ssw0rd!',
  'qwerty123',
  'qwerty123!',
  'qwerty@123',
  '12345678',
  '123456789',
  '12345678!',
  'admin123',
  'admin123!',
  'admin@123',
  'welcome1',
  'welcome1!',
  'welcome@123',
  'letmein1!',
  'iloveyou1!',
  'abc12345!',
  'pass@1234',
  'test@1234',
  'paniquill1!',
  'paniquill@123',
]);

export function normalizeEmail(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function validateEmail(raw, { checkDisposable = false } = {}) {
  const normalized = normalizeEmail(raw);
  if (!normalized || normalized.length > MAX_EMAIL_LENGTH || /\s/.test(normalized) || !EMAIL_REGEX.test(normalized)) {
    return { valid: false, normalized, error: 'Please enter a valid email address' };
  }
  const [localPart, domain] = normalized.split('@');
  if (!localPart || localPart.length > 64 || !domain || domain.includes('..') || localPart.includes('..')) {
    return { valid: false, normalized, error: 'Please enter a valid email address' };
  }
  if (checkDisposable && DISPOSABLE_DOMAINS.has(domain)) {
    return { valid: false, normalized, error: 'Disposable or temporary email addresses are not allowed.' };
  }
  return { valid: true, normalized, error: '' };
}

export function validateSignupPassword(password, { name = '', email = '' } = {}) {
  if (typeof password !== 'string') {
    return { valid: false, score: 0, label: '', rules: {}, error: 'Password is required.' };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      score: 0,
      label: 'Too long',
      rules: {},
      error: `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`,
    };
  }

  const lower = password.toLowerCase();
  const cleanName = typeof name === 'string' ? name.trim().toLowerCase() : '';
  const emailLocal = normalizeEmail(email).split('@')[0] || '';
  const nameTokens = cleanName.split(/\s+/).filter((t) => t.length >= 3);

  const containsPersonal =
    (emailLocal.length >= 3 && lower.includes(emailLocal)) ||
    nameTokens.some((tok) => lower.includes(tok));
  const isBreached = BREACHED_PASSWORDS.has(lower);

  const rules = {
    length: password.length >= MIN_PASSWORD_LENGTH && password.length <= MAX_PASSWORD_LENGTH,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?`~]/.test(password),
    notPersonalOrBreached: password.length > 0 && !containsPersonal && !isBreached,
  };

  const passedCount = Object.values(rules).filter(Boolean).length;
  const valid = Object.values(rules).every(Boolean);

  let score = 0;
  if (password.length > 0) {
    if (passedCount <= 2) score = 1;
    else if (passedCount <= 4) score = 2;
    else if (passedCount === 5) score = 3;
    else score = 4;
  }
  const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];

  let error = '';
  if (!rules.length) error = `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`;
  else if (!rules.upper || !rules.lower || !rules.number || !rules.special) {
    error = 'Include uppercase, lowercase, a number, and a special character.';
  } else if (isBreached) {
    error = 'This password appears in common breaches. Please pick a unique password.';
  } else if (containsPersonal) {
    error = 'Password cannot contain your name or email.';
  }

  return { valid, score, label: labels[score] || '', rules, error };
}

export function validateLoginPassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    return { valid: false, error: 'Please enter your password.' };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return { valid: false, error: `Password must be at most ${MAX_PASSWORD_LENGTH} characters.` };
  }
  return { valid: true, error: '' };
}

export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export const DEFAULT_PASSWORD_OPTIONS: PasswordGeneratorOptions = {
  length: 20,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: true,
};

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const NUMBERS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{}|;:,.<>?';
const AMBIGUOUS = new Set(['0', 'O', 'o', '1', 'l', 'I']);

function getRandomInt(max: number): number {
  const array = new Uint32Array(1);
  globalThis.crypto.getRandomValues(array);
  return array[0] % max;
}

function filterAmbiguous(chars: string, exclude: boolean): string {
  if (!exclude) return chars;
  return [...chars].filter((ch) => !AMBIGUOUS.has(ch)).join('');
}

export function generatePassword(options: PasswordGeneratorOptions): string {
  const length = Math.max(4, Math.min(128, Math.floor(options.length || 16)));
  const pools: string[] = [];

  if (options.uppercase) pools.push(filterAmbiguous(UPPER, options.excludeAmbiguous));
  if (options.lowercase) pools.push(filterAmbiguous(LOWER, options.excludeAmbiguous));
  if (options.numbers) pools.push(filterAmbiguous(NUMBERS, options.excludeAmbiguous));
  if (options.symbols) pools.push(SYMBOLS);

  if (pools.length === 0) {
    pools.push(filterAmbiguous(LOWER, options.excludeAmbiguous));
  }

  const combined = pools.join('');
  const chars: string[] = [];

  // Guarantee at least one character from each selected pool when length allows
  for (const pool of pools) {
    if (chars.length < length && pool.length > 0) {
      chars.push(pool[getRandomInt(pool.length)]);
    }
  }

  while (chars.length < length) {
    chars.push(combined[getRandomInt(combined.length)]);
  }

  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = getRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export function estimatePasswordStrength(password: string): {
  label: 'Weak' | 'Fair' | 'Strong' | 'Very Strong';
  score: number;
} {
  let score = 0;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;
  if (password.length >= 24) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2) return { label: 'Weak', score };
  if (score <= 3) return { label: 'Fair', score };
  if (score <= 4) return { label: 'Strong', score };
  return { label: 'Very Strong', score };
}

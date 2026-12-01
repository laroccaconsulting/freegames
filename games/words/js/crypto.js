// Cryptogram: a quote with every letter swapped for another (the same
// letter always for the same letter, and never itself). Work out the swap.
// A few letters are given to start. Pure (no DOM), seeded.
//
// puzzle: { text, author, code: { plain: cipher }, given: [plain letters], letters: [plain letters used] }

import { mulberry32, shuffle } from '../core/rng.js';
import { QUOTES } from './quotes.js';

const ABC = 'abcdefghijklmnopqrstuvwxyz';

export function generate(seed, { given = 3, minLetters = 0, maxLength = 999 } = {}) {
  const random = mulberry32(seed);
  const pool = QUOTES.filter(([t]) => t.length <= maxLength && new Set(t.toLowerCase().replace(/[^a-z]/g, '')).size >= minLetters);
  const [text, author] = (pool.length ? pool : QUOTES)[Math.floor(random() * (pool.length || QUOTES.length))];
  // A derangement: no letter stands for itself.
  let perm;
  do perm = shuffle(ABC.split(''), random);
  while (perm.some((c, i) => c === ABC[i]));
  const code = Object.fromEntries(ABC.split('').map((c, i) => [c, perm[i]]));
  const letters = [...new Set(text.toLowerCase().replace(/[^a-z]/g, ''))];
  // Give the most common letters first: they unlock the most words.
  const freq = {};
  for (const c of text.toLowerCase().replace(/[^a-z]/g, '')) freq[c] = (freq[c] || 0) + 1;
  const byFreq = letters.slice().sort((a, b) => freq[b] - freq[a] || a.localeCompare(b));
  return { text, author, code, given: byFreq.slice(0, Math.min(given, letters.length - 2)), letters };
}

// guesses: { cipher letter: plain letter }.
export function isSolved(p, guesses) {
  return p.letters.every((l) => p.given.includes(l) || guesses[p.code[l]] === l);
}
export function mistakes(p, guesses) {
  const plainOf = Object.fromEntries(Object.entries(p.code).map(([pl, c]) => [c, pl]));
  return Object.entries(guesses).filter(([c, l]) => l && plainOf[c] !== l).map(([c]) => c);
}

// Pairs: cards lie face down; turn two at a time. A match stays up; a
// miss turns back over. Find every pair in as few turns as you can.
// Pure (no DOM), seeded.
//
// state: { cols, rows, faces: [symbol id per card], up: [bool], found: [bool],
//          open: [card] (0–2 face up, unmatched), turns, misses, seen: Set }

import { mulberry32, shuffle } from '../core/rng.js';

// Board sizes: [cols, rows] (always an even number of cards).
export const SIZES = {
  small: [4, 3],
  medium: [4, 4],
  large: [4, 5],
  huge: [5, 6],
};
export const SYMBOLS = 24;

export function newGame(seed, size = 'medium') {
  const [cols, rows] = SIZES[size] || SIZES.medium;
  const n = cols * rows;
  const random = mulberry32(seed);
  const pick = shuffle(Array.from({ length: SYMBOLS }, (_, k) => k), random).slice(0, n / 2);
  const faces = shuffle([...pick, ...pick], random);
  return { cols, rows, faces, found: new Array(n).fill(false), open: [], turns: 0, misses: 0, seen: [], streak: 0, best: 0 };
}

// Turn a card. Returns 'open' (first of two), 'match', 'miss', or null.
// After a miss the two cards stay open until close() (so they can be seen).
export function flip(s, i) {
  if (s.found[i] || s.open.includes(i) || s.open.length >= 2) return null;
  s.open.push(i);
  if (s.open.length === 1) return 'open';
  const [a, b] = s.open;
  s.turns++;
  if (s.faces[a] === s.faces[b]) {
    s.found[a] = s.found[b] = true;
    s.open = [];
    s.streak++;
    s.best = Math.max(s.best, s.streak);
    remember(s, a, b);
    return 'match';
  }
  // A miss on a card you had already seen counts against you.
  if (s.seen.includes(a) && s.seen.includes(b)) s.misses++;
  s.streak = 0;
  remember(s, a, b);
  return 'miss';
}

function remember(s, ...cards) {
  for (const c of cards) if (!s.seen.includes(c)) s.seen.push(c);
}

// Turn the two missed cards back over.
export function close(s) {
  if (s.open.length === 2) s.open = [];
}

export const done = (s) => s.found.every(Boolean);
export const pairsOf = (s) => s.faces.length / 2;

// The fewest turns a perfect memory could hope for, on average: every pair
// takes a turn, and about a third of first looks are blind misses.
export const par = (s) => Math.round(pairsOf(s) * 1.4);

// Gin Rummy's cartridge for The Long Game: win a short match against the
// computer. Stars from the winning margin: 30 or more 3, 10 or more 2.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [computer level, points to win] by rank 1..10.
const MATCHES = [
  ['easy', 25],
  ['easy', 35],
  ['easy', 50],
  ['medium', 35],
  ['medium', 50],
  ['medium', 60],
  ['hard', 35],
  ['hard', 50],
  ['hard', 60],
  ['hard', 75],
];

export const cartridge = {
  slug: 'gin',
  name: 'Gin Rummy',
  kinds: {
    match: {
      name: 'Knock Match',
      attrs: ['strategy', 'fortune'],
      blurb: 'Draw, discard and build melds. Knock low, or go gin.',
      mods: [],
      make(rank, seed) {
        const [level, target] = MATCHES[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'gin', kind: 'match', level, target, seed, limit: 150 + target * 5 };
      },
      describe: (s) => `First to ${s.target} · vs ${s.level} computer`,
      assist: {
        name: 'Marked Deck',
        desc: 'Knock Matches: the computer plays a level easier.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'medium' : 'easy' }),
      },
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.85) };
        const m = outcome.margin ?? 0;
        return { won: true, stars: m >= 30 ? 3 : m >= 10 ? 2 : 1, p: 1 };
      },
    },
  },
};

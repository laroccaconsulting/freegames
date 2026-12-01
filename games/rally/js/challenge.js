// Rally's cartridge for The Long Game: win a short paddle match against the
// computer. Stars: a clean sheet 3, the computer held to a third of the
// target or less 2. Pure (no DOM); app.js plays it. The contract is in
// docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [computer level, points to win] by rank 1..10.
const MATCHES = [
  ['easy', 3],
  ['easy', 5],
  ['normal', 3],
  ['normal', 5],
  ['normal', 5],
  ['normal', 7],
  ['hard', 3],
  ['hard', 5],
  ['hard', 5],
  ['hard', 7],
];

export const cartridge = {
  slug: 'rally',
  name: 'Rally',
  kinds: {
    match: {
      name: 'Paddle Match',
      attrs: ['reflex'],
      blurb: 'Win a short paddle match against the computer.',
      mods: [],
      make(rank, seed) {
        const [level, to] = MATCHES[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'rally', kind: 'match', level, to, seed, limit: 60 + to * 30 };
      },
      describe: (s) => `First to ${s.to} · vs ${s.level} computer`,
      assist: {
        name: 'Wide Paddle',
        desc: 'Paddle Matches: the computer plays a level easier.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'normal' : 'easy' }),
      },
      // outcome.against: points the computer scored
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.9) };
        const a = outcome.against ?? spec.to;
        return { won: true, stars: a === 0 ? 3 : a <= spec.to / 3 ? 2 : 1, p: 1 };
      },
    },
  },
};

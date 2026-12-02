// Dominoes' cartridge for The Long Game: win a short match of the draw game.
// Stars come from the winning margin: 30 or more 3, 10 or more 2.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [computer level, points to win] by rank 1..10.
const MATCHES = [
  ['easy', 30],
  ['easy', 40],
  ['easy', 50],
  ['medium', 40],
  ['medium', 50],
  ['medium', 60],
  ['hard', 40],
  ['hard', 50],
  ['hard', 60],
  ['hard', 75],
];

export const cartridge = {
  slug: 'dominoes',
  name: 'Dominoes',
  kinds: {
    match: {
      name: 'Bone Match',
      attrs: ['fortune', 'strategy'],
      blurb: 'Match the ends, draw when you can’t, and empty your hand first.',
      mods: [],
      make(rank, seed) {
        const [level, target] = MATCHES[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'dominoes', kind: 'match', level, target, seed, limit: 120 + target * 4 };
      },
      describe: (s) => `First to ${s.target} · vs ${s.level} computer`,
      assist: {
        name: 'Loaded Boneyard',
        desc: 'Bone Matches: the computer plays a level easier.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'medium' : 'easy' }),
      },
      // outcome.margin: your points minus the computer's
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.85) };
        const m = outcome.margin ?? 0;
        return { won: true, stars: m >= 30 ? 3 : m >= 10 ? 2 : 1, p: 1 };
      },
    },
  },
};

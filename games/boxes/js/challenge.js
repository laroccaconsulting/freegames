// Dots and Boxes's cartridge for The Long Game: take more boxes than the
// computer. Stars come from the margin: a third of the board or more 3,
// two boxes or more 2. Pure (no DOM); app.js plays it. The contract is in
// docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [boxes across, computer level, who goes first] by rank 1..10.
const DUELS = [
  [3, 'easy', 'you'],
  [3, 'easy', 'computer'],
  [4, 'easy', 'you'],
  [3, 'normal', 'you'],
  [4, 'normal', 'you'],
  [4, 'normal', 'computer'],
  [5, 'normal', 'you'],
  [4, 'hard', 'you'],
  [5, 'hard', 'you'],
  [5, 'hard', 'computer'],
];

export const cartridge = {
  slug: 'boxes',
  name: 'Dots and Boxes',
  kinds: {
    duel: {
      name: 'Box Duel',
      attrs: ['strategy'],
      blurb: 'Draw lines, close boxes, and finish with more than the computer.',
      mods: [],
      make(rank, seed) {
        const [size, level, first] = DUELS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'boxes', kind: 'duel', size, level, first, seed, limit: 120 + size * size * 8 };
      },
      describe: (s) => `${s.size}×${s.size} boxes · vs ${s.level} computer · ${s.first === 'you' ? 'you start' : 'it starts'}`,
      assist: {
        name: 'Chalk Line',
        desc: 'Box Duels: the computer plays a level easier, and you go first.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'normal' : 'easy', first: 'you' }),
      },
      // outcome.margin: your boxes minus the computer's
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.8) };
        const m = outcome.margin ?? 0;
        return { won: true, stars: m >= Math.ceil((spec.size * spec.size) / 3) ? 3 : m >= 2 ? 2 : 1, p: 1 };
      },
    },
  },
};

// Nine Men's Morris's cartridge for The Long Game: beat the computer. Stars
// come from the pieces you still have at the end: 7 or more 3, 5 or more 2.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [computer level, who goes first] by rank 1..10.
const DUELS = [
  ['easy', 'you'],
  ['easy', 'you'],
  ['easy', 'computer'],
  ['normal', 'you'],
  ['normal', 'you'],
  ['normal', 'computer'],
  ['normal', 'computer'],
  ['hard', 'you'],
  ['hard', 'you'],
  ['hard', 'computer'],
];

export const cartridge = {
  slug: 'morris',
  name: 'Morris',
  kinds: {
    duel: {
      name: 'Mill Duel',
      attrs: ['strategy'],
      blurb: 'Make mills, take pieces, and leave the computer with two.',
      mods: [],
      make(rank, seed) {
        const [level, first] = DUELS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'morris', kind: 'duel', level, first, seed, limit: 330 };
      },
      describe: (s) => `vs ${s.level} computer · ${s.first === 'you' ? 'you start' : 'it starts'}`,
      assist: {
        name: 'Millwright',
        desc: 'Mill Duels: the computer plays a level easier, and you go first.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'normal' : 'easy', first: 'you' }),
      },
      // outcome.left: your pieces at the end (on the board and in hand)
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.8) };
        const left = outcome.left ?? 3;
        return { won: true, stars: left >= 7 ? 3 : left >= 5 ? 2 : 1, p: 1 };
      },
    },
  },
};

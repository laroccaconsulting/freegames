// Checkers's cartridge for The Long Game: beat the computer. Stars:
// 8 or more pieces left 3, 4 or more 2; a hint costs a star. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [computer level, who goes first] by rank 1..10.
const DUELS = [
  ['easy', 'you'],
  ['easy', 'you'],
  ['easy', 'computer'],
  ['medium', 'you'],
  ['medium', 'you'],
  ['medium', 'computer'],
  ['medium', 'computer'],
  ['hard', 'you'],
  ['hard', 'you'],
  ['hard', 'computer'],
];

export const cartridge = {
  slug: 'checkers',
  name: 'Checkers',
  kinds: {
    duel: {
      name: 'Checkers Duel',
      attrs: ['strategy'],
      blurb: 'Jump and crown your way past the computer. A draw is a loss.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [level, first] = DUELS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'checkers', kind: 'duel', level, first, seed, limit: 330, silence: Boolean(mods.silence) };
      },
      describe: (s) => `vs ${s.level} computer · ${s.first === 'you' ? 'you start' : 'it starts'}`,
      assist: {
        name: 'Crowned Head',
        desc: 'Checkers Duels: the computer plays a level easier, and you go first.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'medium' : 'easy', first: 'you' }),
      },
      // outcome.margin: your pieces left on the board
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.8) };
        const m = outcome.margin ?? 0;
        const base = m >= 8 ? 3 : m >= 4 ? 2 : 1;
        return { won: true, stars: clamp(base - Math.max(0, (outcome.hints || 0) - (outcome.freeHints || 0)), 1, 3), p: 1 };
      },
    },
  },
};

// Four in a Row's cartridge for The Long Game: beat the computer. Stars
// come from how quickly you win. Pure (no DOM); app.js plays it.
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
  slug: 'four',
  name: 'Four in a Row',
  kinds: {
    duel: {
      name: 'Duel of Four',
      attrs: ['strategy'],
      blurb: 'Line up four before the computer does. A draw is a loss.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [level, first] = DUELS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'four', kind: 'duel', level, first, seed, limit: 240, silence: Boolean(mods.silence) };
      },
      describe: (s) => `vs ${s.level} computer · ${s.first === 'you' ? 'you start' : 'it starts'}`,
      assist: {
        name: 'Opening Book',
        desc: 'In Duels of Four the computer plays a level easier, and you go first.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'medium' : 'easy', first: 'you' }),
      },
      // Stars from your own moves to win: 10 or fewer 3, 14 or fewer 2.
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.8) };
        const n = outcome.moves ?? 21;
        const base = n <= 10 ? 3 : n <= 14 ? 2 : 1;
        return { won: true, stars: clamp(base - Math.max(0, (outcome.hints || 0) - (outcome.freeHints || 0)), 1, 3), p: 1 };
      },
    },
  },
};

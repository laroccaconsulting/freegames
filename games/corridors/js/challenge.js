// Corridors's cartridge for The Long Game: race the computer across the
// board, walling it in on the way. Stars come from how far it still had to
// go when you arrived: 5 steps or more 3, 2 or more 2; a hint costs a star.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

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
  slug: 'corridors',
  name: 'Corridors',
  kinds: {
    race: {
      name: 'Wall Race',
      attrs: ['strategy', 'logic'],
      blurb: 'Reach the far side before the computer. Walls slow it down.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [level, first] = DUELS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'corridors', kind: 'race', level, first, seed, limit: 300, silence: Boolean(mods.silence) };
      },
      describe: (s) => `vs ${s.level} computer · ${s.first === 'you' ? 'you start' : 'it starts'}`,
      assist: {
        name: 'Surveyor’s Pole',
        desc: 'Wall Races: the computer plays a level easier, and you go first.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'medium' : 'easy', first: 'you' }),
      },
      // outcome.left: steps the computer still needed when you won
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.8) };
        const left = outcome.left ?? 0;
        const base = left >= 5 ? 3 : left >= 2 ? 2 : 1;
        return { won: true, stars: clamp(base - Math.max(0, (outcome.hints || 0) - (outcome.freeHints || 0)), 1, 3), p: 1 };
      },
    },
  },
};

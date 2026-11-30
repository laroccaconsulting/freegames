// Peaks' cartridge for The Long Game: clear a solitaire layout the solver
// has proven can be cleared, before time runs out. Pure (no DOM); app.js
// plays it. The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// [layout, seconds] by rank 1..10.
const DEALS = [
  ['tripeaks', 240],
  ['tripeaks', 210],
  ['tripeaks', 185],
  ['tripeaks', 165],
  ['tripeaks', 145],
  ['pyramid', 260],
  ['pyramid', 230],
  ['pyramid', 205],
  ['pyramid', 185],
  ['pyramid', 165],
];

export const cartridge = {
  slug: 'peaks',
  name: 'Peaks',
  kinds: {
    clear: {
      name: 'Card Peaks',
      attrs: ['fortune'],
      blurb: 'Clear every card from the layout. Every deal can be cleared.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [mode, limit] = DEALS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'peaks', kind: 'clear', mode, seed, limit, silence: Boolean(mods.silence) };
      },
      describe: (s) => (s.mode === 'pyramid' ? 'Pyramid: pairs that make 13' : 'TriPeaks: one higher or lower'),
      assist: {
        name: 'Marked Deck',
        desc: 'Card Peaks give you a quarter more time.',
        apply: (s) => ({ ...s, limit: Math.round(s.limit * 1.25) }),
      },
      grade: gradeByTime,
    },
  },
};

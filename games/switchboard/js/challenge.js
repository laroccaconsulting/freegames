// Switchboard's cartridge for The Long Game: turn every light off before
// time runs out. Stars from taps against par (the exact fewest): at par 3,
// within 2 more 2; a hint costs a star. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { gradeByMoves } from '../core/challenge.js';

// [size, seconds] by rank 1..10.
const BOARDS = [
  [3, 60],
  [3, 50],
  [4, 90],
  [4, 80],
  [5, 140],
  [5, 125],
  [5, 110],
  [6, 180],
  [6, 160],
  [7, 240],
];

export const cartridge = {
  slug: 'switchboard',
  name: 'Switchboard',
  kinds: {
    lights: {
      name: 'Switchboard',
      attrs: ['logic'],
      blurb: 'Each tap flips a light and its neighbours. Turn them all off.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [n, limit] = BOARDS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'switchboard', kind: 'lights', n, seed, limit, silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.n}×${s.n} lights`,
      assist: {
        name: 'Wiring Diagram',
        desc: 'Switchboards give you half as much time again.',
        apply: (s) => ({ ...s, limit: Math.round(s.limit * 1.5) }),
      },
      grade: gradeByMoves(2),
    },
  },
};

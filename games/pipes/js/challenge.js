// Pipes' cartridge for The Long Game: turn every tile until the water
// reaches them all, before time runs out. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { tOf, gradeByTime } from '../core/challenge.js';

// [w, h, edges wrap] by rank 1..10.
const BOARDS = [
  [4, 4, false],
  [5, 5, false],
  [5, 6, false],
  [6, 6, false],
  [6, 7, false],
  [7, 7, false],
  [7, 8, false],
  [8, 8, false],
  [7, 7, true],
  [8, 8, true],
];

export const cartridge = {
  slug: 'pipes',
  name: 'Pipes',
  kinds: {
    flow: {
      name: 'Waterworks',
      attrs: ['craft'],
      blurb: 'Turn the tiles until water reaches every pipe.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [w, h, wrap] = BOARDS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'pipes', kind: 'flow', w, h, wrap, seed, limit: Math.round((20 + w * h * (2.3 - 0.4 * tOf(rank))) * (wrap ? 1.3 : 1)), silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.w}×${s.h} pipes${s.wrap ? ' · edges wrap' : ''}`,
      assist: {
        name: 'Plumber’s Wrench',
        desc: 'Waterworks start with a third of the tiles already turned right.',
        apply: (s) => ({ ...s, preset: 0.33 }),
      },
      grade: gradeByTime,
    },
  },
};

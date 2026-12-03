// Popper's cartridge for The Long Game: clear one bubble board. Stars by
// time against the limit. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// [rows, colours, misses before the ceiling drops] by rank 1..10.
const BOARDS = [
  [4, 3, 8],
  [5, 3, 7],
  [5, 4, 7],
  [6, 4, 6],
  [6, 4, 5],
  [7, 5, 6],
  [7, 5, 5],
  [8, 5, 5],
  [8, 6, 5],
  [9, 6, 4],
];

export const cartridge = {
  slug: 'popper',
  name: 'Popper',
  kinds: {
    board: {
      name: 'Bubble Board',
      attrs: ['reflex', 'craft'],
      blurb: 'Drag to aim, bank off the walls, pop in threes. Clear the board.',
      mods: [],
      make(rank, seed) {
        const [rows, colours, allow] = BOARDS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'popper', kind: 'board', rows, colours, allow, seed, limit: 60 + rows * 18 };
      },
      describe: (s) => `${s.rows} rows · ${s.colours} colours`,
      assist: {
        name: 'Long Fuse',
        desc: 'Bubble Boards: two more misses before the ceiling drops.',
        apply: (s) => ({ ...s, allow: s.allow + 2 }),
      },
      grade: gradeByTime,
    },
  },
};

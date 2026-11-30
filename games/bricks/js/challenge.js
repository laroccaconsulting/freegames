// Bricks' cartridge for The Long Game: clear one wall of bricks before
// your balls run out. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// [level, balls] by rank 1..10 (levels from js/bricks.js).
const WALLS = [
  [1, 3],
  [2, 3],
  [3, 3],
  [4, 3],
  [5, 2],
  [6, 2],
  [7, 2],
  [8, 2],
  [9, 1],
  [10, 1],
];

export const cartridge = {
  slug: 'bricks',
  name: 'Bricks',
  kinds: {
    wall: {
      name: 'Brick Wall',
      attrs: ['reflex'],
      blurb: 'Bounce the ball and smash every brick in the wall.',
      mods: [],
      make(rank, seed) {
        const [level, lives] = WALLS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'bricks', kind: 'wall', level, lives, seed, limit: 70 + level * 14 };
      },
      describe: (s) => `Wall ${s.level} · ${s.lives} ball${s.lives > 1 ? 's' : ''}`,
      assist: {
        name: 'Spare Ball',
        desc: 'Brick Walls give you one more ball.',
        apply: (s) => ({ ...s, lives: s.lives + 1 }),
      },
      grade: gradeByTime,
    },
  },
};

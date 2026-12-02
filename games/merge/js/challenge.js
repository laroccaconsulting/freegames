// Merge's cartridge for The Long Game: slide and merge tiles until one
// reaches the target. Stars by time. Pure (no DOM); app.js plays it. The
// contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// [tile to reach, seconds] by rank 1..10.
const GOALS = [
  [64, 120],
  [64, 100],
  [128, 160],
  [128, 140],
  [128, 125],
  [256, 230],
  [256, 210],
  [256, 190],
  [512, 360],
  [512, 320],
];

export const cartridge = {
  slug: 'merge',
  name: 'Merge',
  kinds: {
    tiles: {
      name: 'Merge Up',
      attrs: ['craft', 'logic'],
      blurb: 'Slide tiles; equal numbers merge. Reach the target tile.',
      mods: [],
      make(rank, seed) {
        const [target, limit] = GOALS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'merge', kind: 'tiles', target, seed, limit };
      },
      describe: (s) => `Make a ${s.target}`,
      assist: {
        name: 'Abacus',
        desc: 'Merge Ups give you half as much time again.',
        apply: (s) => ({ ...s, limit: Math.round(s.limit * 1.5) }),
      },
      grade: gradeByTime,
    },
  },
};

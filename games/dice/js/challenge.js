// Dice's cartridge for The Long Game: a short game of Yacht with a score
// to reach. The dice are seeded, so a spec always rolls the same first
// dice; after that, what you hold decides. Targets come from the computer's
// typical scores over that many rounds (about its median at rank 5).
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// [rounds, points to reach] by rank 1..10.
const TABLES = [
  [4, 60],
  [4, 70],
  [5, 85],
  [5, 95],
  [6, 110],
  [6, 120],
  [7, 130],
  [7, 140],
  [7, 150],
  [7, 160],
];

export const cartridge = {
  slug: 'dice',
  name: 'Dice',
  kinds: {
    yacht: {
      name: 'Gambler’s Table',
      attrs: ['fortune'],
      blurb: 'Play a short game of Yacht and reach the target score.',
      mods: [],
      make(rank, seed) {
        const [rounds, target] = TABLES[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'dice', kind: 'yacht', rounds, target, seed, limit: 30 + rounds * 30 };
      },
      describe: (s) => `${s.target} points in ${s.rounds} rounds`,
      assist: {
        name: 'Weighted Cup',
        desc: "Gambler's Tables give you one more round.",
        apply: (s) => ({ ...s, rounds: s.rounds + 1 }),
      },
      grade: gradeByTime,
    },
  },
};

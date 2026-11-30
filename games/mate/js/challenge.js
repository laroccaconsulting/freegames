// Checkmate's cartridge for The Long Game: solve a set of mates against
// the clock. A miss or a hint costs a star. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// Puzzles by rank 1..10 (levels from js/puzzles.js).
const SETS = [
  ['one'],
  ['one', 'one'],
  ['one', 'one', 'one'],
  ['two'],
  ['one', 'two'],
  ['two', 'two'],
  ['one', 'two', 'two'],
  ['hard'],
  ['two', 'hard'],
  ['hard', 'hard'],
];
const SECONDS = { one: 40, two: 90, hard: 120 };

export const cartridge = {
  slug: 'mate',
  name: 'Checkmate',
  kinds: {
    mate: {
      name: 'Mating Net',
      attrs: ['strategy'],
      blurb: 'Find the checkmate in every position before time runs out.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const puzzles = SETS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'mate', kind: 'mate', puzzles, seed, limit: 15 + puzzles.reduce((t, l) => t + SECONDS[l], 0), silence: Boolean(mods.silence) };
      },
      describe: (s) => s.puzzles.map((l) => ({ one: 'mate in 1', two: 'mate in 2', hard: 'hard mate in 2' })[l]).join(' · '),
      assist: {
        name: 'Annotated Board',
        desc: 'Mating Nets get 30% more time.',
        apply: (s) => ({ ...s, limit: Math.round(s.limit * 1.3) }),
      },
      grade: gradeByTime,
    },
  },
};

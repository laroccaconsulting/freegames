// Pairs' cartridge for The Long Game: find every pair before time runs
// out. Stars from turns against par: at par 3, within 4 more 2.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { gradeByMoves } from '../core/challenge.js';

// [size, seconds] by rank 1..10.
const BOARDS = [
  ['small', 75],
  ['small', 65],
  ['medium', 100],
  ['medium', 90],
  ['medium', 80],
  ['large', 120],
  ['large', 105],
  ['large', 95],
  ['huge', 170],
  ['huge', 150],
];

export const cartridge = {
  slug: 'pairs',
  name: 'Pairs',
  kinds: {
    memory: {
      name: 'Matching Pairs',
      attrs: ['lore', 'fortune'],
      blurb: 'Turn two cards at a time and find every pair.',
      mods: [],
      make(rank, seed) {
        const [size, limit] = BOARDS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'pairs', kind: 'memory', size, seed, limit };
      },
      describe: (s) => `${{ small: 12, medium: 16, large: 20, huge: 30 }[s.size]} cards`,
      assist: {
        name: 'Marked Cards',
        desc: 'Matching Pairs give you half as much time again.',
        apply: (s) => ({ ...s, limit: Math.round(s.limit * 1.5) }),
      },
      // outcome: { moves (turns), par }
      grade: gradeByMoves(4),
    },
  },
};

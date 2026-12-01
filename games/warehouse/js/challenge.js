// Warehouse's cartridge for The Long Game: push every crate home before
// time runs out. Stars from pushes against par (the fewest possible): at
// par 3, within 4 more 2. Pure (no DOM); app.js plays it. The contract is
// in docs/longgame.md.

import { gradeByMoves } from '../core/challenge.js';

// [size, seconds] by rank 1..10.
const LEVELS = [
  ['small', 150],
  ['small', 135],
  ['small', 120],
  ['medium', 240],
  ['medium', 220],
  ['medium', 200],
  ['medium', 185],
  ['large', 330],
  ['large', 300],
  ['large', 270],
];

export const cartridge = {
  slug: 'warehouse',
  name: 'Warehouse',
  kinds: {
    crates: {
      name: 'Crate Shuffle',
      attrs: ['logic', 'craft'],
      blurb: 'Push every crate onto a target. You can never pull one back.',
      mods: [],
      make(rank, seed) {
        const [size, limit] = LEVELS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'warehouse', kind: 'crates', size, seed, limit };
      },
      describe: (s) => `${{ small: 'Two', medium: 'Three', large: 'Four' }[s.size]} crates · ${s.size} floor`,
      assist: {
        name: 'Pallet Jack',
        desc: 'Crate Shuffles are a size smaller.',
        apply: (s) => ({ ...s, size: s.size === 'large' ? 'medium' : 'small' }),
      },
      // outcome: { moves (pushes), par }
      grade: gradeByMoves(4),
    },
  },
};

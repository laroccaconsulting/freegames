// Drift's cartridge for The Long Game: clear waves of rocks before your
// ships run out. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// [waves to clear, ships] by rank 1..10.
const FIELDS = [
  [1, 3],
  [1, 2],
  [2, 3],
  [2, 2],
  [2, 1],
  [3, 3],
  [3, 2],
  [3, 1],
  [4, 2],
  [4, 1],
];

export const cartridge = {
  slug: 'drift',
  name: 'Drift',
  kinds: {
    rocks: {
      name: 'Rock Field',
      attrs: ['reflex'],
      blurb: 'Hold to steer and thrust; it fires by itself. Clear the rocks.',
      mods: [],
      make(rank, seed) {
        const [waves, lives] = FIELDS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'drift', kind: 'rocks', waves, lives, seed, limit: 35 + waves * 50 };
      },
      describe: (s) => `Clear ${s.waves} wave${s.waves > 1 ? 's' : ''} · ${s.lives} ship${s.lives > 1 ? 's' : ''}`,
      assist: {
        name: 'Reinforced Hull',
        desc: 'Rock Fields give you one more ship.',
        apply: (s) => ({ ...s, lives: s.lives + 1 }),
      },
      grade: gradeByTime,
    },
  },
};

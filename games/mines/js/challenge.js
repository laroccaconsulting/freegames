// Minesweeper's cartridge for The Long Game: what a Minefield fight looks
// like at each rank, and how it's graded. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { tOf, gradeByTime } from '../core/challenge.js';

// [w, h, mines] by rank 1..10. At most 16 wide so it fits a phone.
const FIELDS = [
  [8, 8, 8],
  [9, 9, 10],
  [9, 9, 12],
  [10, 10, 15],
  [12, 12, 22],
  [12, 14, 28],
  [14, 14, 34],
  [16, 16, 40],
  [16, 16, 46],
  [16, 18, 54],
];

export const cartridge = {
  slug: 'mines',
  name: 'Minesweeper',
  kinds: {
    field: {
      name: 'Minefield',
      attrs: ['logic'],
      icon: 'mine',
      blurb: 'Clear every safe square. One mine ends it.',
      // Traits this game understands (the frame handles time and grading).
      mods: ['fog', 'silence'],
      make(rank, seed, mods = {}) {
        const [w, h, mines] = FIELDS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        const limit = Math.round(25 + w * h * (0.85 - 0.15 * tOf(rank)));
        return { game: 'mines', kind: 'field', w, h, mines, seed, limit, reveal: 0, fog: Boolean(mods.fog), silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.w}×${s.h} field · ${s.mines} mines${s.reveal ? ` · ${s.reveal} squares shown` : ''}${s.fog ? ' · numbers fade' : ''}`,
      assist: {
        name: "Sapper's Lens",
        desc: 'Minefields open 5 extra safe squares at the start.',
        apply: (s) => ({ ...s, reveal: s.reveal + 5 }),
      },
      grade: gradeByTime,
    },
  },
};

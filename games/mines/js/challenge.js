// Minesweeper's cartridge for The Long Game: what a Minefield fight looks
// like at each rank, and how it's graded. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { tOf, gradeByTime } from '../core/challenge.js';

// [w, h, mines] by rank 1..10. At most 16 wide so it fits a phone.
const FIELDS = [
  [8, 8, 8],
  [9, 9, 10],
  [9, 9, 12],
  [10, 10, 14],
  [10, 12, 18],
  [12, 12, 22],
  [12, 14, 26],
  [14, 14, 32],
  [14, 16, 38],
  [16, 16, 44],
];
// Fog (numbers fade) is played two ranks smaller, with a little more time.
const FOG_SHRINK = 2;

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
        const size = Math.round(rank) - (mods.fog ? FOG_SHRINK : 0);
        const [w, h, mines] = FIELDS[Math.max(0, Math.min(9, size - 1))];
        // About 1.25s a square at the start, 0.95s at the top (a phone, no guessing).
        const limit = Math.round((30 + w * h * (1.25 - 0.3 * tOf(rank))) * (mods.fog ? 1.15 : 1));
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

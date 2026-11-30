// Sudoku's cartridge for The Long Game: finish a real puzzle with some of
// its squares already given. Extra givens keep the solution unique.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// [level, squares left to fill, seconds per square] by rank 1..10.
const GRIDS = [
  ['easy', 12, 7],
  ['easy', 18, 6.5],
  ['easy', 24, 6],
  ['medium', 26, 6],
  ['medium', 32, 5.6],
  ['medium', 38, 5.3],
  ['hard', 38, 5.6],
  ['hard', 44, 5.2],
  ['hard', 50, 5],
  ['expert', 54, 5.2],
];

export const cartridge = {
  slug: 'sudoku',
  name: 'Sudoku',
  kinds: {
    fill: {
      name: 'Fill the Grid',
      attrs: ['logic'],
      icon: 'grid',
      blurb: 'Finish the sudoku. Some squares are already given.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [level, empties, per] = GRIDS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'sudoku', kind: 'fill', level, empties, seed, limit: Math.round(20 + empties * per), silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.empties} squares to fill · ${s.level}`,
      assist: {
        name: "Scholar's Quill",
        desc: 'Fill the Grid gives 4 more squares (and keeps its time).',
        apply: (s) => ({ ...s, empties: Math.max(6, s.empties - 4) }),
      },
      grade: gradeByTime,
    },
  },
};

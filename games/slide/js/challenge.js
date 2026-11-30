// Slide's cartridge for The Long Game: two kinds of fight.
//   unblock: slide the gold block out; stars from moves against par
//   tiles:   put the number tiles in order; stars from moves against par
// Pure (no DOM); app.js plays them. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

const byMoves = (slack) => (spec, outcome) => {
  if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.8) };
  const over = (outcome.moves ?? 99) - (outcome.par ?? 0);
  const base = over <= 0 ? 3 : over <= slack ? 2 : 1;
  return { won: true, stars: clamp(base - Math.max(0, (outcome.hints || 0) - (outcome.freeHints || 0)), 1, 3), p: 1 };
};
const at = (list, rank) => list[Math.max(0, Math.min(9, Math.round(rank) - 1))];

export const cartridge = {
  slug: 'slide',
  name: 'Slide',
  kinds: {
    unblock: {
      name: 'Gridlock',
      attrs: ['craft'],
      blurb: 'Slide the blocks aside and get the gold block out.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const target = at([4, 6, 8, 9, 10, 12, 13, 14, 16, 18], rank);
        return { game: 'slide', kind: 'unblock', target, seed, limit: 40 + target * 12, silence: Boolean(mods.silence) };
      },
      describe: (s) => `A ${s.target}-move jam`,
      assist: {
        name: 'Greased Rails',
        desc: 'Gridlocks are 3 moves shorter.',
        apply: (s) => ({ ...s, target: Math.max(3, s.target - 3) }),
      },
      grade: byMoves(4),
    },
    tiles: {
      name: 'Fifteen Tiles',
      attrs: ['logic'],
      blurb: 'Slide the numbered tiles back into order.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const steps = at([10, 16, 24, 32, 44, 60, 80, 110, 150, 200], rank);
        return { game: 'slide', kind: 'tiles', n: 3, steps, seed, limit: at([60, 70, 85, 100, 115, 130, 140, 150, 160, 170], rank), silence: Boolean(mods.silence) };
      },
      describe: (s) => `3×3 tiles · ${s.steps < 40 ? 'lightly' : s.steps < 100 ? 'well' : 'fully'} shuffled`,
      grade: byMoves(6),
    },
  },
};

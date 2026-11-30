// Flood's cartridge for The Long Game: flood the board within par plus a
// little slack. Stars come from moves against the solver's par.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [size, colours, moves allowed over par] by rank 1..10.
const BOARDS = [
  [8, 4, 4],
  [9, 4, 3],
  [10, 5, 3],
  [11, 5, 3],
  [12, 5, 2],
  [12, 6, 2],
  [13, 6, 2],
  [14, 6, 1],
  [15, 6, 1],
  [16, 6, 0],
];

export const cartridge = {
  slug: 'flood',
  name: 'Flood',
  kinds: {
    tide: {
      name: 'Rising Tide',
      attrs: ['craft'],
      blurb: 'Turn the whole board one colour within the move limit.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [n, colors, slack] = BOARDS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'flood', kind: 'tide', n, colors, slack, seed, limit: 40 + n * 8, silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.n}×${s.n} · ${s.colors} colours · par +${s.slack} moves`,
      assist: {
        name: 'Spare Bucket',
        desc: 'Rising Tides allow 2 more moves.',
        apply: (s) => ({ ...s, slack: s.slack + 2 }),
      },
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.95) };
        const over = (outcome.moves ?? 99) - (outcome.par ?? 0);
        const base = over <= 0 ? 3 : over === 1 ? 2 : 1;
        return { won: true, stars: clamp(base - Math.max(0, (outcome.hints || 0) - (outcome.freeHints || 0)), 1, 3), p: 1 };
      },
    },
  },
};

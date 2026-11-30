// Gems' cartridge for The Long Game: clear a fixed board of gems, every
// one, with as few swaps as you can. Stars from swaps against par.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { gradeByMoves } from '../core/challenge.js';

// [swaps to clear, colours] by rank 1..10.
const BOARDS = [
  [3, 3],
  [4, 4],
  [5, 4],
  [6, 5],
  [7, 5],
  [8, 5],
  [9, 6],
  [10, 6],
  [11, 6],
  [12, 6],
];

export const cartridge = {
  slug: 'gems',
  name: 'Gems',
  kinds: {
    clear: {
      name: 'Gem Vault',
      attrs: ['craft'],
      blurb: 'Swap gems to clear the whole board. Nothing falls in from above.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [swaps, colors] = BOARDS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'gems', kind: 'clear', swaps, colors, seed, limit: 40 + swaps * 22, silence: Boolean(mods.silence) };
      },
      describe: (s) => `Clear in ${s.swaps} swaps · ${s.colors} colours`,
      assist: {
        name: 'Jeweller’s Glass',
        desc: 'Gem Vaults have one colour fewer.',
        apply: (s) => ({ ...s, colors: Math.max(3, s.colors - 1) }),
      },
      grade: gradeByMoves(2),
    },
  },
};

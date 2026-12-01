// Bluff's cartridge for The Long Game: win a table of liar's dice against
// computer rivals. Stars come from the dice you keep: 4 or more 3, 2 or
// more 2. Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [rivals, their level, dice each] by rank 1..10.
const TABLES = [
  [1, 'easy', 4],
  [1, 'easy', 5],
  [2, 'easy', 4],
  [1, 'medium', 5],
  [2, 'medium', 4],
  [2, 'medium', 5],
  [1, 'hard', 5],
  [2, 'hard', 4],
  [2, 'hard', 5],
  [3, 'hard', 5],
];

export const cartridge = {
  slug: 'bluff',
  name: 'Bluff',
  kinds: {
    table: {
      name: 'Liar’s Table',
      attrs: ['fortune', 'strategy'],
      blurb: 'Bid on the dice under every cup, or call a bluff. Keep your last die.',
      mods: [],
      make(rank, seed) {
        const [rivals, level, dice] = TABLES[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'bluff', kind: 'table', rivals, level, dice, seed, limit: 120 + rivals * dice * 30 };
      },
      describe: (s) => `${s.rivals} ${s.level} rival${s.rivals > 1 ? 's' : ''} · ${s.dice} dice each`,
      assist: {
        name: 'Glass Cup',
        desc: 'Liar’s Tables: your rivals play a level easier.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'medium' : 'easy' }),
      },
      // outcome.left: dice you kept
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.8) };
        const left = outcome.left ?? 1;
        return { won: true, stars: left >= Math.min(4, spec.dice) ? 3 : left >= 2 ? 2 : 1, p: 1 };
      },
    },
  },
};

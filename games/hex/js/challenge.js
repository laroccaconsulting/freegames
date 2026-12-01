// Hex's cartridge for The Long Game: join your sides before the computer
// joins its. Stars come from how few stones it took: within two of the
// board's width 3, within half again 2; a hint costs a star.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [board, computer level, who goes first] by rank 1..10.
const DUELS = [
  [7, 'easy', 'you'],
  [7, 'easy', 'computer'],
  [7, 'medium', 'you'],
  [9, 'easy', 'you'],
  [9, 'medium', 'you'],
  [9, 'medium', 'computer'],
  [7, 'hard', 'you'],
  [9, 'hard', 'you'],
  [9, 'hard', 'computer'],
  [11, 'hard', 'you'],
];

export const cartridge = {
  slug: 'hex',
  name: 'Hex',
  kinds: {
    duel: {
      name: 'Hex Bridge',
      attrs: ['strategy', 'logic'],
      blurb: 'Join your two sides of the board before the computer joins its.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [size, level, first] = DUELS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'hex', kind: 'duel', size, level, first, seed, limit: 120 + size * size * 2, silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.size}×${s.size} · vs ${s.level} computer · ${s.first === 'you' ? 'you start' : 'it starts'}`,
      assist: {
        name: 'Two-Bridge Chart',
        desc: 'Hex Bridges: the computer plays a level easier, and you go first.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'medium' : 'easy', first: 'you' }),
      },
      // outcome.stones: stones you placed
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.8) };
        const st = outcome.stones ?? 99;
        const base = st <= spec.size + 2 ? 3 : st <= spec.size * 1.5 ? 2 : 1;
        return { won: true, stars: clamp(base - Math.max(0, (outcome.hints || 0) - (outcome.freeHints || 0)), 1, 3), p: 1 };
      },
    },
  },
};

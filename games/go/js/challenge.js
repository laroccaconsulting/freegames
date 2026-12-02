// Go's cartridge for The Long Game: win a small game as Black (White gets
// komi). Stars come from the margin: 15 or more 3, 6 or more 2.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [board, computer level] by rank 1..10.
const GAMES = [
  [7, 'easy'],
  [7, 'easy'],
  [9, 'easy'],
  [7, 'medium'],
  [9, 'medium'],
  [9, 'medium'],
  [7, 'hard'],
  [9, 'hard'],
  [9, 'hard'],
  [9, 'hard'],
];

export const cartridge = {
  slug: 'go',
  name: 'Go',
  kinds: {
    game: {
      name: 'Territory',
      attrs: ['strategy', 'logic'],
      blurb: 'Surround more of the board than the computer.',
      mods: [],
      make(rank, seed) {
        const [size, level] = GAMES[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'go', kind: 'game', size, level, seed, limit: size === 7 ? 300 : 480 };
      },
      describe: (s) => `${s.size}×${s.size} · vs ${s.level} computer`,
      assist: {
        name: 'Handicap Stone',
        desc: 'Territory: the computer plays a level easier.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'medium' : 'easy' }),
      },
      // outcome.margin: points won by
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.8) };
        const m = outcome.margin ?? 0;
        return { won: true, stars: m >= 15 ? 3 : m >= 6 ? 2 : 1, p: 1 };
      },
    },
  },
};

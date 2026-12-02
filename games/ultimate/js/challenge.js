// Ultimate Noughts' cartridge for The Long Game: beat the computer. Stars
// come from small boards won: 5 or more 3, 4 2. A draw is a loss.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [computer level, who goes first] by rank 1..10.
const DUELS = [
  ['easy', 'you'],
  ['easy', 'you'],
  ['easy', 'computer'],
  ['medium', 'you'],
  ['medium', 'you'],
  ['medium', 'computer'],
  ['medium', 'computer'],
  ['hard', 'you'],
  ['hard', 'you'],
  ['hard', 'computer'],
];

export const cartridge = {
  slug: 'ultimate',
  name: 'Ultimate Noughts',
  kinds: {
    duel: {
      name: 'Nine Boards',
      attrs: ['strategy'],
      blurb: 'Noughts and crosses nine boards deep: where you play sends your rival.',
      mods: [],
      make(rank, seed) {
        const [level, first] = DUELS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'ultimate', kind: 'duel', level, first, seed, limit: 300 };
      },
      describe: (s) => `vs ${s.level} computer · ${s.first === 'you' ? 'you start' : 'it starts'}`,
      assist: {
        name: 'Ninefold Map',
        desc: 'Nine Boards: the computer plays a level easier, and you go first.',
        apply: (s) => ({ ...s, level: s.level === 'hard' ? 'medium' : 'easy', first: 'you' }),
      },
      // outcome.boards: small boards you won
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.8) };
        const b = outcome.boards ?? 3;
        return { won: true, stars: b >= 5 ? 3 : b >= 4 ? 2 : 1, p: 1 };
      },
    },
  },
};

// Pulse's cartridge for The Long Game: clear one generated level (proven
// beatable by the bot) before time runs out, with as many tries as the
// clock allows. Stars: first try 3, within three tries 2.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { clamp } from '../core/challenge.js';

// [difficulty (0 Easy, 1 Normal, 2 Hard), seconds] by rank 1..10.
const RUNS = [
  [0, 200],
  [0, 170],
  [1, 260],
  [1, 230],
  [1, 200],
  [2, 300],
  [2, 270],
  [2, 240],
  [2, 210],
  [2, 180],
];
const NAMES = ['easy', 'normal', 'hard'];

export const cartridge = {
  slug: 'pulse',
  name: 'Pulse',
  kinds: {
    run: {
      name: 'Neon Run',
      attrs: ['reflex'],
      blurb: 'Jump to the beat and clear the level before time runs out.',
      mods: [],
      make(rank, seed) {
        const [d, limit] = RUNS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'pulse', kind: 'run', d, seed: seed % 1000000, limit };
      },
      describe: (s) => `A ${NAMES[s.d]} level · as many tries as the clock allows`,
      assist: {
        name: 'Metronome Click',
        desc: 'Neon Runs are a difficulty easier.',
        apply: (s) => ({ ...s, d: Math.max(0, s.d - 1) }),
      },
      // outcome.tries: attempts it took
      grade(spec, outcome) {
        if (!outcome.won) return { won: false, stars: 0, p: clamp(outcome.p || 0, 0, 0.95) };
        const t = outcome.tries ?? 9;
        return { won: true, stars: t <= 1 ? 3 : t <= 3 ? 2 : 1, p: 1 };
      },
    },
  },
};

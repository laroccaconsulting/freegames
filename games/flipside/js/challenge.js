// Flipside's cartridges for The Long Game. High Score: reach a score
// before the balls run out. Mission: finish one of the table's missions.
// Pure (no DOM); app.js plays them.
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';
import { MISSIONS } from './flipside.js';

const clamp = (rank) => Math.max(1, Math.min(10, Math.round(rank)));
const fmt = (n) => n.toLocaleString('en-US');
const extraBall = {
  name: 'Extra Ball',
  desc: 'Pinball: one more ball.',
  apply: (s) => ({ ...s, balls: s.balls + 1, limit: s.limit + 60 }),
};

export const cartridge = {
  slug: 'flipside',
  name: 'Flipside',
  kinds: {
    score: {
      name: 'High Score',
      attrs: ['reflex'],
      blurb: 'Keep the ball alive with the flippers and run up the score before your balls drain.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        const balls = r <= 6 ? 2 : 1;
        const target = [4000, 6000, 8000, 10000, 13000, 16000, 9000, 12000, 15000, 20000][r - 1];
        return { game: 'flipside', kind: 'score', balls, target, seed, limit: 100 * balls + 40 };
      },
      describe: (s) => `${fmt(s.target)} points · ${s.balls} ball${s.balls > 1 ? 's' : ''}`,
      assist: extraBall,
      grade: gradeByTime,
    },
    mission: {
      name: 'Mission',
      attrs: ['reflex', 'craft'],
      blurb: 'Aim your shots to finish one mission on the table before your balls drain.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        // targets, bumpers, lanes, lock, orbit: from easy to hard.
        const order = [2, 2, 0, 0, 1, 1, 4, 4, 3, 3];
        const balls = [1, 1, 2, 2, 2, 2, 2, 2, 3, 3][r - 1];
        return { game: 'flipside', kind: 'mission', mission: order[r - 1], balls, seed, limit: 110 * balls + 30 };
      },
      describe: (s) => `${MISSIONS[s.mission].name} · ${s.balls} ball${s.balls > 1 ? 's' : ''}`,
      assist: extraBall,
      grade: gradeByTime,
    },
  },
};

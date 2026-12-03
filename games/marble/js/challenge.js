// Marble's cartridge for The Long Game: roll one course home. Stars by
// time against the limit (about twice the course's par). Pure (no DOM);
// app.js plays it. The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';
import { makeCourse } from './marble.js';

export const cartridge = {
  slug: 'marble',
  name: 'Marble',
  kinds: {
    run: {
      name: 'Marble Run',
      attrs: ['reflex', 'craft'],
      blurb: 'Drag to roll, tap to jump. Get the marble to the goal.',
      mods: [],
      make(rank, seed) {
        const difficulty = Math.max(1, Math.min(10, Math.round(rank)));
        const course = makeCourse(seed, difficulty);
        return { game: 'marble', kind: 'run', difficulty, seed, par: course.par, limit: Math.round(course.par * 2.2 + 10) };
      },
      describe: (s) => `Course ${s.difficulty} of 10 · par ${s.par} s`,
      assist: {
        name: 'Rubber Marble',
        desc: 'Marble Runs: the course is one step easier.',
        apply: (s) => {
          const difficulty = Math.max(1, s.difficulty - 1);
          const course = makeCourse(s.seed, difficulty);
          return { ...s, difficulty, par: course.par, limit: Math.round(course.par * 2.2 + 10) };
        },
      },
      grade: gradeByTime,
    },
  },
};

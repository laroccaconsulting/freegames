// Echo's cartridge for The Long Game: watch a sequence of pads and play it
// back, round after round, until it reaches the target length. Stars by
// time; a replay costs a star. Pure (no DOM); app.js plays it. The
// contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// [pads, backwards, length to reach, speed ×] by rank 1..10.
const RUNS = [
  [4, false, 5, 1],
  [4, false, 6, 1],
  [4, false, 7, 1.05],
  [6, false, 7, 1.05],
  [6, false, 8, 1.1],
  [4, true, 6, 1],
  [6, false, 10, 1.15],
  [6, true, 7, 1.1],
  [9, false, 9, 1.15],
  [9, true, 8, 1.2],
];

export const cartridge = {
  slug: 'echo',
  name: 'Echo',
  kinds: {
    recall: {
      name: 'Echo Chamber',
      attrs: ['lore', 'reflex'],
      blurb: 'Watch the pads light up, then play the sequence back. It grows every round.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const [pads, reverse, target, speed] = RUNS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        // Watching takes time too: every round replays the whole sequence.
        const limit = Math.round(30 + (target * (target + 1) * 0.55 * 1.35) / speed + target * 4);
        return { game: 'echo', kind: 'recall', pads, reverse, target, speed, seed, limit, silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.pads} pads · echo ${s.target}${s.reverse ? ' backwards' : ''}`,
      assist: {
        name: 'Tuning Fork',
        desc: 'Echo Chambers ask for 2 fewer notes.',
        apply: (s) => ({ ...s, target: Math.max(3, s.target - 2) }),
      },
      grade: gradeByTime,
    },
  },
};

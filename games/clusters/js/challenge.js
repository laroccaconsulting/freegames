// Clusters' cartridge for The Long Game: pop groups until your score
// reaches a share of the computer's best playout. Big groups score far
// more, so patience pays. Pure (no DOM); app.js plays it.
// The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';

// [cols, rows, colours, share of the computer's score] by rank 1..10.
const BOARDS = [
  [8, 8, 3, 0.45],
  [8, 8, 3, 0.6],
  [8, 8, 3, 0.75],
  [10, 12, 4, 0.45],
  [10, 12, 4, 0.55],
  [10, 12, 4, 0.65],
  [10, 12, 4, 0.75],
  [10, 12, 5, 0.55],
  [10, 12, 5, 0.65],
  [10, 12, 5, 0.75],
];

export const cartridge = {
  slug: 'clusters',
  name: 'Clusters',
  kinds: {
    score: {
      name: 'Cluster Burst',
      attrs: ['craft'],
      blurb: 'Pop groups of a colour. Bigger groups score far more.',
      mods: [],
      make(rank, seed) {
        const [cols, rows, colors, share] = BOARDS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        return { game: 'clusters', kind: 'score', cols, rows, colors, share, seed, limit: 50 + cols * rows * 0.9 };
      },
      describe: (s) => `${s.cols}×${s.rows} · ${s.colors} colours · ${Math.round(s.share * 100)}% of the target`,
      assist: {
        name: 'Magnet',
        desc: 'Cluster Bursts need a tenth less score.',
        apply: (s) => ({ ...s, share: Math.max(0.3, Math.round((s.share - 0.1) * 100) / 100) }),
      },
      grade: gradeByTime,
    },
  },
};

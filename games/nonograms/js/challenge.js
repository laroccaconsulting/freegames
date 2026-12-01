// Nonograms' cartridge for The Long Game: a timed picture to reveal.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { tOf, gradeByTime } from '../core/challenge.js';
import { mulberry32 } from '../core/rng.js';
import { fromPicture, solve } from './nonogram.js';

// Square sizes by rank 1..10.
const SIZES = [5, 5, 5, 6, 6, 7, 8, 8, 10, 10];

export const cartridge = {
  slug: 'nonograms',
  name: 'Nonograms',
  kinds: {
    picture: {
      name: 'Hidden Picture',
      attrs: ['logic'],
      icon: 'grid',
      blurb: 'Fill the grid from the clues before time runs out.',
      mods: ['silence'],
      make(rank, seed, mods = {}) {
        const n = SIZES[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        // About 3s a square at the start, 2.4s at the top: a 10×10 gets 4½ minutes.
        const limit = Math.round(25 + n * n * (3 - 0.6 * tOf(rank)));
        return { game: 'nonograms', kind: 'picture', w: n, h: n, seed, limit, reveal: 0, silence: Boolean(mods.silence) };
      },
      describe: (s) => `${s.w}×${s.h} picture${s.rows ? ' (drawn from the last phase)' : ''}${s.reveal ? ` · ${s.reveal} squares shown` : ''}`,
      assist: {
        name: 'Ruler',
        desc: 'Hidden Pictures start with 4 squares filled in.',
        apply: (s) => ({ ...s, reveal: s.reveal + 4 }),
      },
      grade: gradeByTime,
    },
  },
};

// A picture from a shape (rows of 1/0, e.g. a cleared minefield), shrunk to
// n×n and nudged until line logic alone solves it. Null if no nudge works.
export function pictureFrom(bits, w, h, n, seed) {
  let g = Array.from({ length: n * n }, (_, i) => {
    const r = Math.floor(i / n);
    const c = i % n;
    let on = 0;
    let all = 0;
    for (let y = Math.floor((r * h) / n); y < Math.max(Math.floor(((r + 1) * h) / n), Math.floor((r * h) / n) + 1); y++)
      for (let x = Math.floor((c * w) / n); x < Math.max(Math.floor(((c + 1) * w) / n), Math.floor((c * w) / n) + 1); x++) {
        all++;
        on += bits[y * w + x] ? 1 : 0;
      }
    return on * 2 >= all ? 1 : 0;
  });
  const random = mulberry32(seed);
  for (let t = 0; t < 300; t++) {
    const rows = Array.from({ length: n }, (_, r) => g.slice(r * n, r * n + n).map((v) => (v ? '#' : '.')).join(''));
    const p = fromPicture(rows);
    if (!p.rows.some((x) => !x.length) && !p.cols.some((x) => !x.length)) {
      const s = solve(p);
      if (s && s.every((v, i) => (v === 1) === (g[i] === 1))) return rows;
    }
    g = g.slice();
    g[Math.floor(random() * g.length)] ^= 1;
  }
  return null;
}

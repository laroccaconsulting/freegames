// Little Links' cartridges for The Long Game. One Hole: sink it within a
// stroke limit. Three Holes: a short round under a total. Stars by
// strokes against par. Pure (no DOM); app.js plays them.
// The contract is in docs/longgame.md.

import { gradeByMoves } from '../core/challenge.js';
import { mulberry32 } from '../core/rng.js';
import { HOLES } from './links.js';

const clamp = (rank) => Math.max(1, Math.min(10, Math.round(rank)));
// Hole indexes from gentle to tricky.
const TIERS = [
  [0, 5, 2, 8],
  [1, 3, 6, 9],
  [4, 7, 10, 11],
];
const tierOf = (r) => (r <= 3 ? 0 : r <= 7 ? 1 : 2);

export const cartridge = {
  slug: 'links',
  name: 'Little Links',
  kinds: {
    hole: {
      name: 'One Hole',
      attrs: ['craft'],
      blurb: 'Pull back from the ball and let go to putt. Sink it within the stroke limit.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        const pool = TIERS[tierOf(r)];
        const hole = pool[Math.floor(mulberry32(seed)() * pool.length)];
        const par = HOLES[hole].par;
        return { game: 'links', kind: 'hole', holes: [hole], par, max: par + (r <= 5 ? 3 : 2), seed, limit: 120 };
      },
      describe: (s) => `${HOLES[s.holes[0]].name} · par ${s.par} · ${s.max} strokes at most`,
      assist: {
        name: 'Mulligan',
        desc: 'Mini golf: two more strokes allowed.',
        apply: (s) => ({ ...s, max: s.max + 2 }),
      },
      grade: gradeByMoves(1),
    },
    round: {
      name: 'Three Holes',
      attrs: ['craft', 'reflex'],
      blurb: 'Three holes in a row. Finish under the stroke total.',
      mods: [],
      make(rank, seed) {
        const r = clamp(rank);
        const random = mulberry32(seed);
        const pool = [...TIERS[Math.max(0, tierOf(r) - 1)], ...TIERS[tierOf(r)]];
        const holes = [];
        while (holes.length < 3) {
          const h = pool[Math.floor(random() * pool.length)];
          if (!holes.includes(h)) holes.push(h);
        }
        const par = holes.reduce((n, h) => n + HOLES[h].par, 0);
        return { game: 'links', kind: 'round', holes, par, max: par + (r <= 4 ? 6 : r <= 7 ? 4 : 3), seed, limit: 300 };
      },
      describe: (s) => `${s.holes.map((h) => HOLES[h].name).join(', ')} · par ${s.par}`,
      assist: {
        name: 'Mulligan',
        desc: 'Mini golf: two more strokes allowed.',
        apply: (s) => ({ ...s, max: s.max + 2 }),
      },
      grade: gradeByMoves(1),
    },
  },
};

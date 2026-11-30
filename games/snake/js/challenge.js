// Snake's cartridge for The Long Game: eat enough before time runs out, in
// a pit that gets faster and fills with rocks as the rank climbs.
// Pure (no DOM); app.js plays it. The contract is in docs/longgame.md.

import { gradeByTime } from '../core/challenge.js';
import { mulberry32, shuffle } from '../core/rng.js';
import { startCells } from './snake.js';

// [size, apples to eat, tick ms, rocks, mode] by rank 1..10.
const PITS = [
  [15, 6, 150, 0, 'wrap'],
  [15, 8, 140, 0, 'classic'],
  [15, 10, 130, 4, 'classic'],
  [17, 12, 125, 6, 'classic'],
  [17, 14, 120, 8, 'classic'],
  [17, 16, 112, 10, 'classic'],
  [17, 18, 105, 12, 'classic'],
  [19, 20, 100, 14, 'classic'],
  [19, 22, 95, 16, 'classic'],
  [19, 25, 90, 20, 'classic'],
];

// Walls that leave the start clear and no square the snake can't reach.
export function pitWalls(w, h, walls) {
  const start = new Set(startCells(w, h));
  const set = new Set(walls.filter((c) => !start.has(c)));
  const seen = new Set([start.values().next().value]);
  const queue = [...seen];
  while (queue.length) {
    const c = queue.pop();
    const x = c % w;
    const y = Math.floor(c / w);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx;
      if (!set.has(n) && !seen.has(n)) {
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return [...Array(w * h).keys()].filter((c) => !seen.has(c));
}

export const cartridge = {
  slug: 'snake',
  name: 'Snake',
  kinds: {
    pit: {
      name: 'Snake Pit',
      attrs: ['reflex'],
      icon: 'snake',
      blurb: 'Eat enough apples before time runs out. Walls and rocks are deadly.',
      mods: [],
      make(rank, seed) {
        const [n, target, tick, rocks, mode] = PITS[Math.max(0, Math.min(9, Math.round(rank) - 1))];
        const random = mulberry32(seed);
        const walls = pitWalls(n, n, shuffle([...Array(n * n).keys()], random).slice(0, rocks));
        return { game: 'snake', kind: 'pit', w: n, h: n, target, tick, mode, walls, seed, limit: 20 + target * 6 };
      },
      describe: (s) => `Eat ${s.target} · ${s.w}×${s.h}${s.walls.length ? ` · ${s.walls.length} rocks` : ''}${s.mode === 'wrap' ? ' · edges wrap' : ''}`,
      assist: {
        name: 'Slow Charm',
        desc: 'Snake Pits run 15% slower.',
        apply: (s) => ({ ...s, tick: Math.round(s.tick * 1.15) }),
      },
      grade: gradeByTime,
    },
  },
};

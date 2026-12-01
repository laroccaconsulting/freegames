// Warehouse: push every crate onto a target. You can push a crate (one at a
// time, if the square behind it is clear) but never pull it. Pure (no DOM).
//
// A level: { w, h, walls: Set-like array of 0/1, goals: [i], boxes: [i], start: i, par }
// A position: { player: i, boxes: [i] (sorted) }
//
// Levels are generated backwards: crates start on their targets, then the
// keeper walks around pulling them away at random, so every level can be
// solved. A breadth-first search over pushes then finds the fewest pushes
// (par), and levels that are too easy are thrown back.

import { mulberry32 } from '../core/rng.js';

export const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export const SIZES = {
  small: { w: 7, h: 7, boxes: 2, minPar: 8, pulls: 220 },
  medium: { w: 8, h: 8, boxes: 3, minPar: 13, pulls: 320 },
  large: { w: 9, h: 9, boxes: 4, minPar: 18, pulls: 420 },
};

const step = (lv, i, d) => {
  const x = (i % lv.w) + DIRS[d][0];
  const y = Math.floor(i / lv.w) + DIRS[d][1];
  return x < 0 || y < 0 || x >= lv.w || y >= lv.h ? -1 : y * lv.w + x;
};
const isFloor = (lv, i) => i >= 0 && !lv.walls[i];

// ---------- Playing ----------

// Move the keeper one square (pushing a crate if there is one). Returns the
// new position and whether a crate moved, or null if the move is blocked.
export function move(lv, pos, d) {
  const to = step(lv, pos.player, d);
  if (!isFloor(lv, to)) return null;
  const k = pos.boxes.indexOf(to);
  if (k < 0) return { pos: { player: to, boxes: pos.boxes }, pushed: false };
  const beyond = step(lv, to, d);
  if (!isFloor(lv, beyond) || pos.boxes.includes(beyond)) return null;
  const boxes = pos.boxes.slice();
  boxes[k] = beyond;
  return { pos: { player: to, boxes: boxes.sort((a, b) => a - b) }, pushed: true, box: k };
}

export const solved = (lv, pos) => pos.boxes.every((b) => lv.goals.includes(b));
export const onGoal = (lv, pos) => pos.boxes.filter((b) => lv.goals.includes(b)).length;

// Squares the keeper can reach without pushing anything.
function reach(lv, player, boxes) {
  const seen = new Uint8Array(lv.w * lv.h);
  const stack = [player];
  seen[player] = 1;
  while (stack.length) {
    const i = stack.pop();
    for (let d = 0; d < 4; d++) {
      const j = step(lv, i, d);
      if (isFloor(lv, j) && !seen[j] && !boxes.includes(j)) {
        seen[j] = 1;
        stack.push(j);
      }
    }
  }
  return seen;
}

// A crate in a corner that isn't a target can never move again.
function deadCorner(lv, i) {
  if (lv.goals.includes(i)) return false;
  const wall = (d) => !isFloor(lv, step(lv, i, d));
  return (wall(0) || wall(2)) && (wall(1) || wall(3));
}

// Fewest pushes to solve from a position (breadth-first over pushes), or -1.
export function solve(lv, pos, { limit = 200000 } = {}) {
  const key = (boxes, region) => `${boxes.join(',')}|${region}`;
  const start = { boxes: pos.boxes.slice().sort((a, b) => a - b), player: pos.player };
  const regionOf = (seen) => seen.indexOf(1);
  let frontier = [start];
  const visited = new Set([key(start.boxes, regionOf(reach(lv, start.player, start.boxes)))]);
  for (let pushes = 0; frontier.length; pushes++) {
    const next = [];
    for (const s of frontier) {
      if (s.boxes.every((b) => lv.goals.includes(b))) return pushes;
      const seen = reach(lv, s.player, s.boxes);
      for (let k = 0; k < s.boxes.length; k++) {
        const b = s.boxes[k];
        for (let d = 0; d < 4; d++) {
          const from = step(lv, b, (d + 2) % 4);
          const to = step(lv, b, d);
          if (from < 0 || !seen[from] || !isFloor(lv, to) || s.boxes.includes(to) || deadCorner(lv, to)) continue;
          const boxes = s.boxes.slice();
          boxes[k] = to;
          boxes.sort((a, c) => a - c);
          const region = regionOf(reach(lv, b, boxes));
          const id = key(boxes, region);
          if (visited.has(id)) continue;
          visited.add(id);
          if (visited.size > limit) return -1;
          next.push({ boxes, player: b });
        }
      }
    }
    frontier = next;
  }
  return -1;
}

// ---------- Making levels ----------

function room(random, w, h) {
  const walls = new Array(w * h).fill(0);
  for (let i = 0; i < w * h; i++) {
    const x = i % w;
    const y = Math.floor(i / w);
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) walls[i] = 1;
  }
  // A few inner walls: single blocks and short bars.
  const pieces = Math.floor((w * h) / 12);
  for (let k = 0; k < pieces; k++) {
    const x = 1 + Math.floor(random() * (w - 2));
    const y = 1 + Math.floor(random() * (h - 2));
    walls[y * w + x] = 1;
    if (random() < 0.4) {
      const horiz = random() < 0.5;
      const x2 = x + (horiz ? 1 : 0);
      const y2 = y + (horiz ? 0 : 1);
      if (x2 < w - 1 && y2 < h - 1) walls[y2 * w + x2] = 1;
    }
  }
  return walls;
}

function connected(lv) {
  const floor = lv.walls.flatMap((v, i) => (v ? [] : [i]));
  if (!floor.length) return false;
  const seen = reach(lv, floor[0], []);
  return floor.every((i) => seen[i]);
}

// A level from a seed and a size. Tries rooms and pulls until one is hard
// enough; returns the best found if none is.
export function generate(seed, size = 'medium') {
  const cfg = SIZES[size] || SIZES.medium;
  const random = mulberry32(seed);
  let best = null;
  const attempts = cfg.boxes >= 4 ? 18 : 40;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const walls = room(random, cfg.w, cfg.h);
    const lv = { w: cfg.w, h: cfg.h, walls };
    if (!connected(lv)) continue;
    const floor = walls.flatMap((v, i) => (v ? [] : [i]));
    // Targets away from the walls' corners, so crates can leave them.
    const open = floor.filter((i) => DIRS.filter((_, d) => isFloor(lv, step(lv, i, d))).length >= 3);
    if (open.length < cfg.boxes + 2) continue;
    const goals = [];
    while (goals.length < cfg.boxes) {
      const g = open[Math.floor(random() * open.length)];
      if (!goals.includes(g)) goals.push(g);
    }
    lv.goals = goals.sort((a, b) => a - b);
    let boxes = goals.slice();
    let player = floor.filter((i) => !boxes.includes(i))[Math.floor(random() * (floor.length - boxes.length))];
    // Walk backwards: wander, and now and then pull a crate behind you.
    // Walking on in the same direction keeps a pull going, so crates travel.
    let d = 0;
    for (let t = 0; t < cfg.pulls; t++) {
      if (random() < 0.35) d = Math.floor(random() * 4);
      const to = step(lv, player, d);
      if (!isFloor(lv, to) || boxes.includes(to)) {
        d = Math.floor(random() * 4);
        continue;
      }
      const behind = step(lv, player, (d + 2) % 4);
      const k = boxes.indexOf(behind);
      if (k >= 0 && random() < 0.85) {
        boxes[k] = player;
        boxes = boxes.slice().sort((a, b) => a - b);
      }
      player = to;
    }
    if (boxes.some((b) => goals.includes(b)) && attempt < attempts - 4) continue;
    const pos = { player, boxes };
    const par = solve(lv, pos);
    if (par < 0) continue;
    const level = { ...lv, boxes, start: player, par };
    if (!best || par > best.par) best = level;
    if (par >= cfg.minPar) return level;
  }
  return best;
}

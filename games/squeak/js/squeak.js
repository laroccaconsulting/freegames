// Squeak: a maze chase. A mouse runs a hedge maze eating crumbs while four
// cats hunt it, each in its own way. Big cheese turns the tables for a
// few seconds: the cats get scared, and a mouse that catches one sends it
// home to its basket. Pure (no DOM), seeded.
//
// The maze is a grid of tiles (true = hedge). Everything moves from tile
// centre to tile centre: an actor is on tile (x, y), heading `dir`, with
// `p` (0..1) of the way to the next tile.

import { mulberry32 } from '../core/rng.js';

export const COLS = 19;
export const ROWS = 21;
export const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const ORDER = ['up', 'left', 'down', 'right'];

// ---------- The maze ----------

// A maze mirrored left to right with no dead ends, a basket in the
// middle for the cats and a tunnel through the sides.
export function makeMaze(seed) {
  const random = mulberry32(seed);
  const cw = (COLS - 1) / 2; // 9 cells across
  const ch = (ROWS - 1) / 2; // 10 cells down
  const half = Math.ceil(cw / 2); // carve columns 0..4, mirror the rest
  const wall = Array.from({ length: ROWS }, () => Array(COLS).fill(true));
  const open = (cx, cy) => (wall[cy * 2 + 1][cx * 2 + 1] = false);
  const seen = new Set();
  const stack = [[half - 1, Math.floor(ch / 2)]];
  seen.add(stack[0].join());
  open(...stack[0]);
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const next = [];
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx >= 0 && nx < half && ny >= 0 && ny < ch && !seen.has(`${nx},${ny}`)) next.push([nx, ny, dx, dy]);
    }
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [nx, ny, dx, dy] = next[Math.floor(random() * next.length)];
    wall[cy * 2 + 1 + dy][cx * 2 + 1 + dx] = false;
    open(nx, ny);
    seen.add(`${nx},${ny}`);
    stack.push([nx, ny]);
  }
  // Mirror the left half (and the middle column) onto the right.
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < (COLS - 1) / 2; x++) wall[y][COLS - 1 - x] = wall[y][x];
  // Knock out walls until no path tile is a dead end (mirrored as we go).
  const isPath = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS && !wall[y][x];
  const exits = (x, y) => Object.values(DIRS).filter(([dx, dy]) => isPath(x + dx, y + dy)).length;
  for (let cy = 0; cy < ch; cy++) {
    for (let cx = 0; cx < half; cx++) {
      const x = cx * 2 + 1;
      const y = cy * 2 + 1;
      if (exits(x, y) > 1) continue;
      const options = Object.values(DIRS).filter(([dx, dy]) => {
        const wx = x + dx;
        const wy = y + dy;
        return wall[wy]?.[wx] && wx > 0 && wx < COLS - 1 && wy > 0 && wy < ROWS - 1;
      });
      if (!options.length) continue;
      // Prefer opening towards the middle so the halves join up more.
      const [dx, dy] = options[Math.floor(random() * options.length)];
      wall[y + dy][x + dx] = false;
      wall[y + dy][COLS - 1 - (x + dx)] = false;
    }
  }
  // The middle column joins the halves in a few more places.
  const mid = (COLS - 1) / 2;
  for (let y = 1; y < ROWS - 1; y += 2) {
    if (random() < 0.35) {
      wall[y][mid - 1] = false;
      wall[y][mid + 1] = false;
      wall[y][mid] = false;
    }
  }
  // The basket: an open box in the middle with one door at the top.
  const by = Math.floor(ROWS / 2);
  for (let y = by - 1; y <= by + 1; y++) for (let x = mid - 2; x <= mid + 2; x++) wall[y][x] = y !== by || x === mid - 2 || x === mid + 2;
  for (let x = mid - 2; x <= mid + 2; x++) {
    wall[by - 2][x] = false; // a corridor over the basket
    wall[by + 2][x] = false; // and under it
  }
  wall[by - 1][mid] = false; // the door
  for (let y = by - 2; y <= by + 2; y++) {
    wall[y][mid - 3] = false;
    wall[y][mid + 3] = false;
  }
  // The tunnel: a row open at both edges.
  const ty = by - 4 >= 1 ? (by - 4) | 1 : by;
  for (let x = 0; x < COLS; x++) if (x < 3 || x > COLS - 4) wall[ty][x] = false;
  wall[ty][3] = false;
  wall[ty][COLS - 4] = false;
  return { wall, basket: { x: mid, y: by }, door: { x: mid, y: by - 1 }, tunnel: ty, start: { x: mid, y: Math.min(ROWS - 2, by + 6) | 1 } };
}

export const isWall = (m, x, y) => {
  if (y < 0 || y >= ROWS) return true;
  if (x < 0 || x >= COLS) return y !== m.tunnel;
  return m.wall[y][x];
};
const wrapX = (x) => (x + COLS) % COLS;

// ---------- The game ----------

export const CATS = [
  { name: 'Ginger', way: 'chase' }, // straight for the mouse
  { name: 'Smoke', way: 'ahead' }, // where the mouse is going
  { name: 'Patch', way: 'flank' }, // cuts off from the far side
  { name: 'Snowball', way: 'wander' }, // close in, then loses interest
];
const CORNERS = [
  [COLS - 2, 0],
  [1, 0],
  [COLS - 2, ROWS - 1],
  [1, ROWS - 1],
];

// Level n: everyone faster, scares shorter.
export const speedOf = (level) => ({
  mouse: 5.2 + Math.min(2, level * 0.15),
  cat: 4.4 + Math.min(2.4, level * 0.22),
  scared: 2.8,
  home: 9,
  scare: Math.max(2, 7 - level * 0.5),
});

export function newGame({ seed = 1, level = 1, lives = 3, score = 0, cats = 4 } = {}) {
  const s = { seed, level, lives, score, catCount: cats, events: [], over: false, won: false, scaredOff: 0, extra: score >= 10000 };
  startLevel(s);
  return s;
}

function startLevel(s) {
  s.maze = makeMaze(s.seed * 7919 + s.level * 104729);
  const m = s.maze;
  s.crumbs = new Set();
  s.cheese = new Set();
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (m.wall[y][x]) continue;
      if (Math.abs(y - m.basket.y) <= 1 && Math.abs(x - m.basket.x) <= 2) continue;
      if (y === m.tunnel && (x < 2 || x > COLS - 3)) continue;
      if (x === m.start.x && y === m.start.y) continue;
      s.crumbs.add(`${x},${y}`);
    }
  }
  // Big cheese on the path tiles nearest the four corners.
  for (const [cx, cy] of [[1, 1], [COLS - 2, 1], [1, ROWS - 2], [COLS - 2, ROWS - 2]]) {
    let best = null;
    let bd = Infinity;
    for (const k of s.crumbs) {
      const [x, y] = k.split(',').map(Number);
      const d = Math.abs(x - cx) + Math.abs(y - cy);
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    if (best) {
      s.crumbs.delete(best);
      s.cheese.add(best);
    }
  }
  s.total = s.crumbs.size + s.cheese.size;
  s.eaten = 0;
  s.treat = null;
  s.treats = 0;
  resetActors(s);
}

function resetActors(s) {
  const m = s.maze;
  s.mouse = { x: m.start.x, y: m.start.y, dir: 'left', want: 'left', p: 0, moving: true };
  s.cats = CATS.slice(0, s.catCount).map((c, i) => ({
    ...c,
    i,
    x: i === 0 ? m.door.x : m.basket.x - 1 + (i - 1),
    y: i === 0 ? m.door.y - 1 : m.basket.y,
    dir: 'left',
    p: 0,
    state: i === 0 ? 'out' : 'basket',
    wait: [0, 1.5, 4, 7][i],
    scared: 0,
  }));
  s.t = 0;
  s.mode = 'scatter';
  s.modeT = 0;
  s.fright = 0;
  s.chain = 0;
  s.ready = 1.6;
}

// Scatter (cats head for their corners) and chase take turns.
const PHASES = [7, 20, 7, 20, 5, 20, 5, Infinity];

export function turn(s, dir) {
  if (DIRS[dir]) s.mouse.want = dir;
}

const pos = (a) => {
  const [dx, dy] = DIRS[a.dir];
  return { x: a.x + dx * a.p, y: a.y + dy * a.p };
};
export const where = pos;

const canGo = (s, x, y, dir, cat = false) => {
  const [dx, dy] = DIRS[dir];
  const nx = x + dx;
  const ny = y + dy;
  if (isWall(s.maze, nx, ny)) return false;
  // Only cats use the basket door, and only cats going in or out.
  if (!cat && nx === s.maze.door.x && ny === s.maze.door.y) return false;
  return true;
};

function stepMouse(s, dt) {
  const a = s.mouse;
  const sp = speedOf(s.level).mouse;
  // Turning back is allowed at any moment.
  if (a.want === OPP[a.dir] && a.p > 0) {
    const [dx, dy] = DIRS[a.dir];
    a.x = wrapX(a.x + dx);
    a.y += dy;
    a.p = 1 - a.p;
    a.dir = a.want;
  }
  let move = sp * dt;
  while (move > 0) {
    if (a.p === 0) {
      if (canGo(s, a.x, a.y, a.want)) a.dir = a.want;
      if (!canGo(s, a.x, a.y, a.dir)) {
        a.moving = false;
        return;
      }
    }
    a.moving = true;
    const room = 1 - a.p;
    if (move < room) {
      a.p += move;
      return;
    }
    move -= room;
    const [dx, dy] = DIRS[a.dir];
    a.x = wrapX(a.x + dx);
    a.y += dy;
    a.p = 0;
    arrive(s);
  }
}

function arrive(s) {
  const k = `${s.mouse.x},${s.mouse.y}`;
  if (s.crumbs.delete(k)) {
    s.score += 10;
    s.eaten++;
    s.events.push({ type: 'crumb' });
  } else if (s.cheese.delete(k)) {
    s.score += 50;
    s.eaten++;
    s.fright = speedOf(s.level).scare;
    s.chain = 0;
    for (const c of s.cats) {
      if (c.state === 'out') {
        c.scared = 1;
        if (c.p > 0) reverse(c);
      }
    }
    s.events.push({ type: 'cheese' });
  }
  if (s.treat && s.treat.x === s.mouse.x && s.treat.y === s.mouse.y) {
    s.score += s.treat.points;
    s.events.push({ type: 'treat', points: s.treat.points, x: s.treat.x, y: s.treat.y });
    s.treat = null;
  }
  // Treats appear twice a maze, under the basket.
  if ((s.eaten === 60 || s.eaten === 150) && !s.treat) {
    s.treats++;
    s.treat = { x: s.maze.basket.x, y: s.maze.basket.y + 2, t: 9, points: 100 * Math.min(10, s.level + s.treats - 1) };
  }
  if (!s.crumbs.size && !s.cheese.size) {
    s.won = true;
    s.events.push({ type: 'clear' });
  }
}

function reverse(c) {
  const [dx, dy] = DIRS[c.dir];
  c.x = wrapX(c.x + dx);
  c.y += dy;
  c.p = 1 - c.p;
  c.dir = OPP[c.dir];
}

function targetOf(s, c) {
  const m = s.mouse;
  const [mdx, mdy] = DIRS[m.dir];
  if (c.state === 'home') return [s.maze.door.x, s.maze.door.y];
  if (s.mode === 'scatter') return CORNERS[c.i];
  if (c.way === 'chase') return [m.x, m.y];
  if (c.way === 'ahead') return [m.x + mdx * 4, m.y + mdy * 4];
  if (c.way === 'flank') {
    const lead = s.cats[0];
    const ax = m.x + mdx * 2;
    const ay = m.y + mdy * 2;
    return [ax * 2 - lead.x, ay * 2 - lead.y];
  }
  // wander: chase from afar, go to its corner when close.
  return (c.x - m.x) ** 2 + (c.y - m.y) ** 2 > 64 ? [m.x, m.y] : CORNERS[c.i];
}

function chooseDir(s, c, random) {
  const options = ORDER.filter((d) => d !== OPP[c.dir] && canGo(s, c.x, c.y, d, c.state === 'home' || (c.x === s.maze.door.x && c.y === s.maze.door.y)));
  if (!options.length) return OPP[c.dir];
  if (c.scared) return options[Math.floor(random() * options.length)];
  const [tx, ty] = targetOf(s, c);
  let best = options[0];
  let bd = Infinity;
  for (const d of options) {
    const [dx, dy] = DIRS[d];
    const dd = (c.x + dx - tx) ** 2 + (c.y + dy - ty) ** 2;
    if (dd < bd) {
      bd = dd;
      best = d;
    }
  }
  return best;
}

function stepCat(s, c, dt, random) {
  const sp = speedOf(s.level);
  if (c.state === 'basket') {
    c.wait -= dt;
    // Bob in the basket; leave when the wait is over.
    if (c.wait <= 0) {
      c.x = s.maze.door.x;
      c.y = s.maze.door.y;
      c.dir = 'up';
      c.p = 0;
      c.state = 'out';
      c.scared = 0;
    }
    return;
  }
  const inTunnel = c.y === s.maze.tunnel && (c.x < 3 || c.x > COLS - 4);
  let speed = c.state === 'home' ? sp.home : c.scared ? sp.scared : inTunnel ? sp.cat * 0.55 : sp.cat;
  let move = speed * dt;
  while (move > 0) {
    if (c.p === 0) {
      if (c.state === 'home' && c.x === s.maze.door.x && c.y === s.maze.door.y) {
        c.state = 'basket';
        c.x = s.maze.basket.x;
        c.y = s.maze.basket.y;
        c.wait = 1.2;
        c.scared = 0;
        return;
      }
      c.dir = chooseDir(s, c, random);
    }
    const room = 1 - c.p;
    if (move < room) {
      c.p += move;
      return;
    }
    move -= room;
    const [dx, dy] = DIRS[c.dir];
    c.x = wrapX(c.x + dx);
    c.y += dy;
    c.p = 0;
  }
}

// Advance the game by dt seconds.
export function step(s, dt) {
  s.events.length = 0;
  if (s.over || s.won) return;
  if (s.ready > 0) {
    s.ready -= dt;
    return;
  }
  s.random ||= mulberry32(s.seed + s.level * 31);
  s.t += dt;
  if (s.fright > 0) {
    s.fright -= dt;
    if (s.fright <= 0) for (const c of s.cats) c.scared = 0;
  } else {
    s.modeT += dt;
    const k = s.phaseIndex ?? 0;
    if (s.modeT >= PHASES[k]) {
      s.modeT = 0;
      s.phaseIndex = k + 1;
      s.mode = s.mode === 'scatter' ? 'chase' : 'scatter';
      for (const c of s.cats) if (c.state === 'out' && c.p > 0) reverse(c);
    }
  }
  if (s.treat) {
    s.treat.t -= dt;
    if (s.treat.t <= 0) s.treat = null;
  }
  stepMouse(s, dt);
  if (s.won) return;
  for (const c of s.cats) stepCat(s, c, dt, s.random);
  // Bumping into a cat.
  const mp = pos(s.mouse);
  for (const c of s.cats) {
    if (c.state !== 'out') continue;
    const cp = pos(c);
    const dx = Math.abs(cp.x - mp.x);
    if ((Math.min(dx, COLS - dx) ** 2 + (cp.y - mp.y) ** 2) > 0.45) continue;
    if (c.scared) {
      c.state = 'home';
      c.scared = 0;
      s.chain++;
      s.scaredOff++;
      const points = 200 * 2 ** Math.min(3, s.chain - 1);
      s.score += points;
      s.events.push({ type: 'scare', points, x: cp.x, y: cp.y, cat: c.i });
    } else {
      s.lives--;
      s.events.push({ type: 'caught', x: mp.x, y: mp.y });
      if (s.lives <= 0) {
        s.over = true;
        s.events.push({ type: 'over' });
      } else resetActors(s);
      return;
    }
  }
  if (!s.extra && s.score >= 10000) {
    s.extra = true;
    s.lives++;
    s.events.push({ type: 'extra' });
  }
}

// On to the next maze (keeps score and lives).
export function nextLevel(s) {
  s.level++;
  s.won = false;
  startLevel(s);
}

export const progressOf = (s) => s.eaten / Math.max(1, s.total);

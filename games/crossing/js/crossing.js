// Crossing: guide a duckling from the bank at the bottom, across five lanes
// of traffic, a strip of grass, and a river of drifting logs, to one of the
// nests at the top. Cars flatten you; the river drowns you unless you're on
// a log (which carries you, and off the edge if you ride too far). Fill
// every nest to clear the level; the next one is faster. Pure (no DOM),
// seeded, deterministic.
//
// Rows (0 = top): 0 nests, 1–5 river, 6 grass, 7–11 road, 12 start bank.

import { mulberry32 } from '../core/rng.js';

export const COLS = 9;
export const ROWS = 13;
export const NESTS = [1, 3, 5, 7]; // nest columns in row 0
export const START = { col: 4, row: 12 };
const HOP_TIME = 0.12;

const isRiver = (row) => row >= 1 && row <= 5;
const isRoad = (row) => row >= 7 && row <= 11;

// A level's lanes from the seed: speeds, directions and spacing.
function makeLanes(random, level, speedMul) {
  const lanes = {};
  for (let row = 1; row <= 11; row++) {
    if (row === 6) continue;
    const dir = row % 2 ? 1 : -1;
    const base = isRiver(row) ? 0.9 + random() * 0.8 : 1 + random() * 1.4;
    const speed = base * (1 + (level - 1) * 0.12) * speedMul;
    const len = isRiver(row) ? 2 + Math.floor(random() * 2) : row === 7 || row === 10 ? 2 : 1;
    const gap = isRiver(row) ? 1.6 + random() * 1.4 : 2.2 + random() * 2.2 - Math.min(1, level * 0.1);
    const items = [];
    for (let x = random() * gap; x < COLS + 3; x += len + gap) items.push({ x, len });
    lanes[row] = { dir, speed, items, span: Math.max(COLS + 3, items.length * (len + gap)), kind: isRiver(row) ? 'log' : 'car', hue: Math.floor(random() * 360) };
  }
  return lanes;
}

export function newGame({ seed = 1, lives = 3, speed = 1, level = 1 } = {}) {
  const s = { seed, speedMul: speed, level, lives, nests: NESTS.map(() => false), score: 0, over: false, t: 0, events: [], homes: 0 };
  s.lanes = makeLanes(mulberry32(seed + level * 1009), level, speed);
  spawn(s);
  return s;
}

function spawn(s) {
  s.player = { col: START.col, row: START.row, x: START.col, hop: 0, best: START.row, dead: 0 };
  s.clock = 30;
}

// Where an item is now (wrapping around).
const itemX = (lane, item) => {
  const span = lane.span;
  let x = (item.x + lane.offset) % span;
  if (x < 0) x += span;
  return x - 2;
};

export function hop(s, dir) {
  const p = s.player;
  if (s.over || p.dead || p.hop > 0) return false;
  const [dc, dr] = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir];
  const col = Math.round(p.x) + dc;
  const row = p.row + dr;
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
  // Nest row: only the nests themselves can be landed on.
  if (row === 0 && !NESTS.includes(col)) return false;
  p.x = col;
  p.col = col;
  p.row = row;
  p.hop = HOP_TIME;
  if (row < p.best) {
    p.best = row;
    s.score += 10;
  }
  s.events.push({ type: 'hop' });
  if (row === 0) home(s, NESTS.indexOf(col));
  return true;
}

function home(s, k) {
  if (s.nests[k]) {
    die(s, 'taken');
    return;
  }
  s.nests[k] = true;
  s.homes++;
  s.score += 50 + Math.round(s.clock) * 2;
  s.events.push({ type: 'home', nest: k });
  if (s.nests.every(Boolean)) {
    s.score += 200;
    s.level++;
    s.events.push({ type: 'level', level: s.level });
    s.nests = NESTS.map(() => false);
    s.lanes = makeLanes(mulberry32(s.seed + s.level * 1009), s.level, s.speedMul);
  }
  spawn(s);
}

function die(s, why) {
  const p = s.player;
  p.dead = 0.9;
  s.lives--;
  s.events.push({ type: 'die', why });
  if (s.lives <= 0) s.over = true;
}

export function step(s, dt) {
  if (s.over && !s.player.dead) return;
  s.t += dt;
  for (const lane of Object.values(s.lanes)) lane.offset = (lane.offset || 0) + lane.dir * lane.speed * dt;
  const p = s.player;
  if (p.dead) {
    p.dead -= dt;
    if (p.dead <= 0 && !s.over) spawn(s);
    if (p.dead <= 0) p.dead = 0;
    return;
  }
  if (p.hop > 0) p.hop = Math.max(0, p.hop - dt);
  s.clock -= dt;
  if (s.clock <= 0) return die(s, 'time');
  const lane = s.lanes[p.row];
  if (!lane) return;
  if (lane.kind === 'car') {
    for (const it of lane.items) {
      const x = itemX(lane, it);
      if (p.x + 0.7 > x + 0.1 && p.x + 0.3 < x + it.len - 0.1) return die(s, 'car');
    }
  } else if (p.hop === 0) {
    const on = lane.items.find((it) => {
      const x = itemX(lane, it);
      return p.x + 0.5 > x && p.x + 0.5 < x + it.len;
    });
    if (!on) return die(s, 'water');
    p.x += lane.dir * lane.speed * dt;
    if (p.x < -0.4 || p.x > COLS - 0.6) return die(s, 'swept');
  }
}

export { itemX, isRiver, isRoad };

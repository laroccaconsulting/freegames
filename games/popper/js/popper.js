// Popper: a bubble shooter. Aim, bank off the walls, and land a bubble next
// to two or more of its colour to pop them; anything left hanging falls for
// a bonus. Miss too often and the ceiling comes down (levels) or a new row
// pushes in (endless). Pure (no DOM), seeded.
//
// The board is a hex grid: rows alternate between COLS and COLS - 1 bubbles.
// Inserting a row at the top flips `parity`, so every bubble stays put.

import { mulberry32 } from '../core/rng.js';

export const W = 360;
export const H = 600;
export const R = 18;
export const COLS = 10;
export const ROWH = R * Math.sqrt(3);
export const SHOOTER = { x: W / 2, y: 556 };
export const LOSE_Y = 500;
export const COLOURS = 6;
const SPEED = 900; // px per second, for the flight animation
const STEP = 3;

export const isOdd = (s, r) => (r + s.parity) % 2 === 1;
export const colsIn = (s, r) => (isOdd(s, r) ? COLS - 1 : COLS);
export const key = (r, c) => `${r},${c}`;
export const pos = (s, r, c) => ({ x: R + c * 2 * R + (isOdd(s, r) ? R : 0), y: s.top + R + r * ROWH });

export function neighbours(s, r, c) {
  const odd = isOdd(s, r);
  const list = odd
    ? [[r, c - 1], [r, c + 1], [r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]]
    : [[r, c - 1], [r, c + 1], [r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]];
  return list.filter(([nr, nc]) => nr >= 0 && nc >= 0 && nc < colsIn(s, nr));
}

// mode: 'level' (clear the board; misses lower the ceiling) or 'endless'
// (misses push in a new row). rows: starting rows. colours: how many.
export function newGame({ seed = 1, mode = 'level', rows = 6, colours = 4, allow = 6 } = {}) {
  const s = { seed, random: mulberry32(seed), mode, colours, allow, cells: new Map(), parity: 0, top: 0, score: 0, shots: 0, misses: 0, combo: 0, over: false, won: false, popped: 0, dropped: 0, best: 0 };
  for (let r = 0; r < rows; r++) fillRow(s, r);
  s.current = nextColour(s);
  s.next = nextColour(s);
  return s;
}

function fillRow(s, r) {
  for (let c = 0; c < colsIn(s, r); c++) {
    // Runs of the same colour make for kinder boards.
    const left = s.cells.get(key(r, c - 1));
    const up = s.cells.get(key(r - 1, c));
    const roll = s.random();
    s.cells.set(key(r, c), roll < 0.3 && left != null ? left : roll < 0.45 && up != null ? up : Math.floor(s.random() * s.colours));
  }
}

// The colours still on the board (new bubbles only come in those).
export const present = (s) => [...new Set(s.cells.values())].sort((a, b) => a - b);
function nextColour(s) {
  const left = present(s);
  const pool = left.length ? left : Array.from({ length: s.colours }, (_, i) => i);
  return pool[Math.floor(s.random() * pool.length)];
}

export function swap(s) {
  if (s.over) return;
  [s.current, s.next] = [s.next, s.current];
}

// Fly a bubble at `angle` (radians; straight up is -PI/2). Returns the path
// (for drawing) and the cell it sticks in. Doesn't change the board.
export function trace(s, angle, maxBounces = 8) {
  let x = SHOOTER.x;
  let y = SHOOTER.y;
  const dx = Math.cos(angle);
  let vx = dx;
  const vy = Math.sin(angle);
  const path = [{ x, y }];
  let bounces = 0;
  const cells = [...s.cells.keys()].map((k) => {
    const [r, c] = k.split(',').map(Number);
    return pos(s, r, c);
  });
  const low = cells.reduce((m, p) => Math.max(m, p.y), 0) + 2 * R;
  for (let k = 0; k < 4000; k++) {
    x += vx * STEP;
    y += vy * STEP;
    if (x < R) {
      x = 2 * R - x;
      vx = -vx;
      path.push({ x: R, y });
      if (++bounces > maxBounces) break;
    } else if (x > W - R) {
      x = 2 * (W - R) - x;
      vx = -vx;
      path.push({ x: W - R, y });
      if (++bounces > maxBounces) break;
    }
    let hit = y <= s.top + R;
    if (!hit && y < low) {
      for (const p of cells) {
        if ((p.x - x) ** 2 + (p.y - y) ** 2 < (2 * R - 4) ** 2) {
          hit = true;
          break;
        }
      }
    }
    if (hit) {
      path.push({ x, y });
      return { path, cell: snap(s, x, y) };
    }
  }
  path.push({ x, y });
  return { path, cell: null };
}

// The empty cell nearest a point.
function snap(s, x, y) {
  const r0 = Math.max(0, Math.round((y - s.top - R) / ROWH));
  let best = null;
  let bd = Infinity;
  for (let r = Math.max(0, r0 - 1); r <= r0 + 1; r++) {
    for (let c = 0; c < colsIn(s, r); c++) {
      if (s.cells.has(key(r, c))) continue;
      // It must touch the ceiling or another bubble.
      if (r > 0 && !neighbours(s, r, c).some(([nr, nc]) => s.cells.has(key(nr, nc)))) continue;
      const p = pos(s, r, c);
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = [r, c];
      }
    }
  }
  return best;
}

function group(s, r, c, same = true) {
  const colour = s.cells.get(key(r, c));
  const seen = new Set([key(r, c)]);
  const stack = [[r, c]];
  while (stack.length) {
    const [a, b] = stack.pop();
    for (const [nr, nc] of neighbours(s, a, b)) {
      const k = key(nr, nc);
      if (seen.has(k) || !s.cells.has(k) || (same && s.cells.get(k) !== colour)) continue;
      seen.add(k);
      stack.push([nr, nc]);
    }
  }
  return [...seen];
}

// Shoot the current bubble. Returns { path, cell, popped: [{ x, y, colour }],
// dropped: [...] } and updates the board, score and ceiling.
export function shoot(s, angle) {
  if (s.over) return null;
  const { path, cell } = trace(s, angle);
  const out = { path, cell, popped: [], dropped: [], colour: s.current, events: [] };
  s.shots++;
  if (!cell) return out;
  const [r, c] = cell;
  s.cells.set(key(r, c), s.current);
  const g = group(s, r, c);
  if (g.length >= 3) {
    for (const k of g) {
      const [a, b] = k.split(',').map(Number);
      out.popped.push({ ...pos(s, a, b), colour: s.cells.get(k) });
      s.cells.delete(k);
    }
    // Anything no longer hanging from the ceiling falls.
    const held = new Set();
    for (const [k] of s.cells) {
      if (k.startsWith('0,') && !held.has(k)) for (const h of group(s, 0, Number(k.split(',')[1]), false)) held.add(h);
    }
    for (const [k, colour] of [...s.cells]) {
      if (held.has(k)) continue;
      const [a, b] = k.split(',').map(Number);
      out.dropped.push({ ...pos(s, a, b), colour });
      s.cells.delete(k);
    }
    s.combo++;
    const gain = out.popped.length * 10 + (out.dropped.length ? 20 * 2 ** Math.min(out.dropped.length, 10) : 0);
    s.score += gain * Math.min(5, s.combo);
    s.popped += out.popped.length;
    s.dropped += out.dropped.length;
    s.best = Math.max(s.best, out.popped.length + out.dropped.length);
    out.gain = gain * Math.min(5, s.combo);
  } else {
    s.combo = 0;
    s.misses++;
    if (s.misses >= s.allow) {
      s.misses = 0;
      if (s.mode === 'endless') {
        pushRow(s);
        out.events.push('row');
      } else {
        s.top += ROWH;
        out.events.push('ceiling');
      }
    }
  }
  if (!s.cells.size) {
    s.won = s.mode !== 'endless';
    if (s.mode === 'endless') {
      s.score += 1000;
      for (let k = 0; k < 4; k++) pushRow(s);
    } else s.over = true;
    out.events.push('clear');
  }
  for (const [k] of s.cells) {
    const [a, b] = k.split(',').map(Number);
    if (pos(s, a, b).y + R > LOSE_Y) {
      s.over = true;
      out.events.push('lose');
      break;
    }
  }
  s.current = s.next;
  s.next = nextColour(s);
  if (!present(s).includes(s.current) && present(s).length) s.current = nextColour(s);
  return out;
}

// Endless: everything moves down a row and a fresh row comes in on top.
export function pushRow(s) {
  const old = [...s.cells];
  s.cells.clear();
  for (const [k, v] of old) {
    const [r, c] = k.split(',').map(Number);
    s.cells.set(key(r + 1, c), v);
  }
  s.parity ^= 1;
  fillRow(s, 0);
  // Every so often a new colour joins in.
  if (s.mode === 'endless' && s.colours < COLOURS && s.random() < 0.08) s.colours++;
}

export const flightTime = (path) => {
  let d = 0;
  for (let i = 1; i < path.length; i++) d += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
  return d / SPEED;
};
export const clampAim = (a) => Math.max(-Math.PI + 0.12, Math.min(-0.12, a));

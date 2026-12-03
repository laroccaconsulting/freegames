// Marble: roll a marble down a floating course to the goal. Tilt (or drag)
// to roll, jump over gaps, ride boost pads, slide on ice, wade through mud,
// pick up gems. Fall off and you go back to the last checkpoint. Courses are
// made from a seed, and a breadth-first search proves each one can be
// finished. Pure (no DOM).
//
// Tiles: '.' void  '#' floor  'W' wall  'i' ice  'm' mud  'C' checkpoint
//        'G' goal  'v' '<' '>' boost pads (the way they push)

import { mulberry32 } from '../core/rng.js';

export const COLS = 9;
export const T = 40; // tile size
export const R = 11; // marble radius
export const W = COLS * T;
const ACC = 560;
const MAX = 300;
const BOOST_MAX = 620;
const BOOST = 1500;
const JUMP = 270;
const GRAVITY = 950;
const FRICTION = { '#': 1.1, C: 1.1, G: 1.1, i: 0.08, m: 5.5, v: 0.6, '<': 0.6, '>': 0.6 };
const TICK = 1 / 240;
export const WALKABLE = new Set(['#', 'i', 'm', 'C', 'G', 'v', '<', '>']);
export const BOOSTS = { v: [0, 1], '<': [-1, 0], '>': [1, 0] };

// Difficulty 1..10 from a course number.
export const difficultyOf = (level) => Math.min(10, 1 + Math.floor((level - 1) / 3));

export function makeCourse(seed, difficulty = 1) {
  const random = mulberry32(seed);
  const d = Math.max(1, Math.min(10, difficulty));
  const pick = (a) => a[Math.floor(random() * a.length)];
  const length = 36 + d * 6;
  const rows = [];
  const gems = [];
  const row = (r) => {
    while (rows.length <= r) rows.push(Array(COLS).fill('.'));
    return rows[r];
  };
  const set = (r, c, t) => {
    if (c >= 0 && c < COLS) row(r)[c] = t;
  };
  const span = (c, w) => {
    const lo = Math.max(0, Math.min(COLS - w, c - Math.floor((w - 1) / 2)));
    return [lo, lo + w - 1];
  };
  const widthNow = () => (d <= 2 ? 3 : d <= 5 ? pick([2, 3, 3]) : d <= 8 ? pick([1, 2, 2, 3]) : pick([1, 1, 2, 3]));
  // Start pad.
  for (let r = 0; r < 3; r++) for (let c = 3; c <= 5; c++) set(r, c, '#');
  let c = 4;
  let r = 3;
  let sinceCheck = 0;
  let last = 'start';
  while (r < length) {
    const options = ['straight', 'straight', 'shift', 'shift'];
    if (d >= 2) options.push('boost', 'pillars', 'pocket');
    if (d >= 3 && last !== 'gap') options.push('gap');
    if (d >= 4) options.push('ice');
    if (d >= 2) options.push('mud');
    if (d >= 6 && last !== 'gap') options.push('gap');
    let kind = pick(options);
    if (last === 'gap') kind = 'straight'; // land on something plain
    const w = kind === 'gap' || kind === 'ice' || last === 'gap' ? Math.max(2, widthNow()) : widthNow();
    const [lo, hi] = span(c, w);
    if (kind === 'straight' || kind === 'boost' || kind === 'ice' || kind === 'mud') {
      const len = 3 + Math.floor(random() * 4);
      for (let k = 0; k < len; k++) {
        for (let x = lo; x <= hi; x++) {
          let t = kind === 'ice' ? 'i' : kind === 'mud' && k > 0 && k < len - 1 ? 'm' : '#';
          if (kind === 'boost' && k === 1) t = 'v';
          set(r + k, x, t);
        }
      }
      if (kind === 'mud' || random() < 0.2) gems.push({ x: (pick([lo, hi]) + 0.5) * T, y: (r + Math.floor(len / 2) + 0.5) * T });
      r += len;
    } else if (kind === 'shift') {
      let to = c;
      while (to === c) to = 1 + Math.floor(random() * (COLS - 2));
      const h = Math.max(2, w);
      const [a, b] = [Math.min(c, to), Math.max(c, to)];
      const [lo2, hi2] = span(to, w);
      for (let k = 0; k < h; k++) for (let x = Math.min(a, lo, lo2); x <= Math.max(b, hi, hi2); x++) set(r + k, x, '#');
      // A boost pad along a long sideways run.
      if (d >= 3 && b - a >= 4 && random() < 0.5) set(r + h - 1, to > c ? a + 1 : b - 1, to > c ? '>' : '<');
      c = to;
      r += h;
    } else if (kind === 'gap') {
      // Two rows of run-up, a row of nothing, a landing.
      for (let k = 0; k < 2; k++) for (let x = lo; x <= hi; x++) set(r + k, x, '#');
      row(r + 2);
      r += 3;
    } else if (kind === 'pillars') {
      const [plo, phi] = span(c, Math.min(COLS, 5 + (d > 6 ? 0 : 2)));
      for (let k = 0; k < 5; k++) for (let x = plo; x <= phi; x++) set(r + k, x, '#');
      for (let k = 1; k < 5; k += 2) for (let x = plo + ((k >> 1) % 2); x <= phi; x += 2) if (x !== plo && x !== phi) set(r + k, x, 'W');
      gems.push({ x: (plo + 0.5) * T, y: (r + 2.5) * T });
      r += 5;
    } else if (kind === 'pocket') {
      // A side arm to a gem, over the void.
      for (let k = 0; k < 3; k++) for (let x = lo; x <= hi; x++) set(r + k, x, '#');
      const dir = c < COLS / 2 ? 1 : -1;
      const edge = dir > 0 ? hi : lo;
      const reach = Math.min(3, dir > 0 ? COLS - 1 - edge : edge);
      for (let k = 1; k <= reach; k++) set(r + 1, edge + dir * k, '#');
      if (reach > 0) gems.push({ x: (edge + dir * reach + 0.5) * T, y: (r + 1.5) * T });
      r += 3;
    }
    sinceCheck += 1;
    if (sinceCheck >= 4 && r < length - 4 && kind !== 'gap') {
      sinceCheck = 0;
      const [clo, chi] = span(c, Math.max(2, widthNow()));
      for (let x = clo; x <= chi; x++) set(r, x, 'C');
      r++;
    }
    last = kind;
  }
  // The goal.
  const [glo, ghi] = span(c, 3);
  for (let k = 0; k < 3; k++) for (let x = glo; x <= ghi; x++) set(r + k, x, k === 1 ? 'G' : '#');
  row(r + 3);
  const tiles = rows.map((a) => a.join(''));
  const course = { seed, difficulty: d, tiles, rows: tiles.length, gems, start: { x: 4.5 * T, y: 1.5 * T } };
  course.path = solve(course);
  course.par = Math.round(((course.path?.length || tiles.length) * T) / 165 + 3);
  return course;
}

export const tileAt = (course, x, y) => {
  const c = Math.floor(x / T);
  const r = Math.floor(y / T);
  if (c < 0 || c >= COLS || r < 0 || r >= course.rows) return '.';
  return course.tiles[r][c];
};

// Cheapest way from the start to a goal tile: a step to a walkable
// neighbour costs 1, a jump straight over one void tile costs 5 (so the way
// only jumps where it must). Returns the tiles on the way ([[r, c], ...]) or
// null if the goal can't be reached.
export function solve(course) {
  const key = (r, c) => r * COLS + c;
  const ok = (r, c) => r >= 0 && r < course.rows && c >= 0 && c < COLS && WALKABLE.has(course.tiles[r][c]);
  const hole = (r, c) => r >= 0 && r < course.rows && c >= 0 && c < COLS && course.tiles[r][c] === '.';
  const cost = new Map([[key(1, 4), 0]]);
  const prev = new Map([[key(1, 4), null]]);
  const buckets = [[[1, 4]]];
  for (let d = 0; d < buckets.length; d++) {
    for (const [r, c] of buckets[d] || []) {
      if (cost.get(key(r, c)) !== d) continue;
      if (course.tiles[r][c] === 'G') {
        const out = [];
        for (let k = key(r, c); k != null; k = prev.get(k)) out.push([Math.floor(k / COLS), k % COLS]);
        return out.reverse();
      }
      for (const [dr, dc] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) {
        for (const n of [1, 2]) {
          const nr = r + dr * n;
          const nc = c + dc * n;
          if (n === 2 && !hole(r + dr, c + dc)) continue;
          if (!ok(nr, nc)) continue;
          const nd = d + (n === 2 ? 5 : 1);
          if (cost.has(key(nr, nc)) && cost.get(key(nr, nc)) <= nd) continue;
          cost.set(key(nr, nc), nd);
          prev.set(key(nr, nc), key(r, c));
          (buckets[nd] ||= []).push([nr, nc]);
        }
      }
    }
  }
  return null;
}

export function newRun(course) {
  return {
    course,
    x: course.start.x,
    y: course.start.y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    roll: 0,
    rollDir: Math.PI / 2,
    time: 0,
    falls: 0,
    falling: 0,
    check: { ...course.start },
    gems: course.gems.map(() => false),
    done: false,
    acc: 0,
    events: [],
  };
}

// Push the marble out of any wall tile it overlaps.
function walls(s) {
  const c0 = Math.floor((s.x - R) / T);
  const c1 = Math.floor((s.x + R) / T);
  const r0 = Math.floor((s.y - R) / T);
  const r1 = Math.floor((s.y + R) / T);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (r < 0 || r >= s.course.rows || c < 0 || c >= COLS || s.course.tiles[r][c] !== 'W') continue;
      const nx = Math.max(c * T, Math.min(s.x, (c + 1) * T));
      const ny = Math.max(r * T, Math.min(s.y, (r + 1) * T));
      const dx = s.x - nx;
      const dy = s.y - ny;
      const d = Math.hypot(dx, dy);
      if (d >= R || d === 0) continue;
      const ux = dx / d;
      const uy = dy / d;
      s.x = nx + ux * R;
      s.y = ny + uy * R;
      const vn = s.vx * ux + s.vy * uy;
      if (vn < 0) {
        s.vx -= 1.5 * vn * ux;
        s.vy -= 1.5 * vn * uy;
        if (vn < -120) s.events.push({ type: 'bump', power: -vn });
      }
    }
  }
}

function tick(s, c) {
  const dt = TICK;
  s.time += dt;
  if (s.falling > 0) {
    s.falling -= dt;
    s.z -= 400 * dt;
    if (s.falling <= 0) {
      Object.assign(s, { x: s.check.x, y: s.check.y, z: 0, vx: 0, vy: 0, vz: 0 });
      s.events.push({ type: 'respawn' });
    }
    return;
  }
  const air = s.z > 0 || s.vz > 0;
  const under = tileAt(s.course, s.x, s.y);
  let ix = c.x || 0;
  let iy = c.y || 0;
  const len = Math.hypot(ix, iy);
  if (len > 1) {
    ix /= len;
    iy /= len;
  }
  const grip = air ? 0.35 : under === 'i' ? 0.35 : 1;
  s.vx += ix * ACC * grip * dt;
  s.vy += iy * ACC * grip * dt;
  let max = MAX;
  if (!air && BOOSTS[under]) {
    const [bx, by] = BOOSTS[under];
    s.vx += bx * BOOST * dt;
    s.vy += by * BOOST * dt;
    if (!s.boosting) s.events.push({ type: 'boost' });
    s.boosting = true;
  } else if (!air) s.boosting = false;
  if (s.boosting || air) max = BOOST_MAX;
  const fr = air ? 0.05 : FRICTION[under] ?? 1;
  const keep = Math.exp(-fr * dt);
  s.vx *= keep;
  s.vy *= keep;
  const sp = Math.hypot(s.vx, s.vy);
  if (sp > max) {
    // Ease back down rather than snapping (so a boost fades).
    const k = Math.max(max / sp, 1 - dt * 2);
    s.vx *= k;
    s.vy *= k;
  }
  if (c.jump && !air) {
    s.vz = JUMP;
    s.events.push({ type: 'jump' });
  }
  if (air || s.vz > 0) {
    s.vz -= GRAVITY * dt;
    s.z = Math.max(0, s.z + s.vz * dt);
    if (s.z === 0 && s.vz < 0) {
      s.vz = 0;
      s.events.push({ type: 'land' });
    }
  }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  walls(s);
  const speed = Math.hypot(s.vx, s.vy);
  s.roll += (speed * dt) / R;
  if (speed > 5) s.rollDir = Math.atan2(s.vy, s.vx);
  // Gems.
  s.course.gems.forEach((g, i) => {
    if (!s.gems[i] && Math.hypot(g.x - s.x, g.y - s.y) < R + 10 && s.z < 20) {
      s.gems[i] = true;
      s.events.push({ type: 'gem', i });
    }
  });
  if (s.z > 0) return;
  const t = tileAt(s.course, s.x, s.y);
  if (t === '.') {
    s.falling = 0.9;
    s.falls++;
    s.events.push({ type: 'fall', x: s.x, y: s.y });
  } else if (t === 'C') {
    const r = Math.floor(s.y / T);
    const cols = [...s.course.tiles[r]].map((ch, i) => (ch === 'C' ? i : -1)).filter((i) => i >= 0);
    const mid = cols[Math.floor(cols.length / 2)];
    const at = { x: (mid + 0.5) * T, y: (r + 0.5) * T };
    if (at.y > s.check.y) {
      s.check = at;
      s.events.push({ type: 'check' });
    }
  } else if (t === 'G') {
    s.done = true;
    s.events.push({ type: 'goal', time: s.time });
  }
}

// Advance by dt seconds. controls: { x, y } tilt (-1..1) and jump (pressed).
export function step(s, dt, c = {}) {
  s.events = [];
  if (s.done) return s.events;
  s.acc += Math.min(dt, 0.05);
  let jump = c.jump;
  while (s.acc >= TICK && !s.done) {
    s.acc -= TICK;
    tick(s, { ...c, jump });
    jump = false;
  }
  return s.events;
}

// Final time: each gem takes a second off.
export const finalTime = (s) => Math.max(0, s.time - s.gems.filter(Boolean).length);
// Stars against the course's par.
export const starsFor = (course, time) => (time <= course.par ? 3 : time <= course.par * 1.35 ? 2 : 1);

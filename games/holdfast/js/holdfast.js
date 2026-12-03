// Hold Fast: tower defence. Pure (no DOM).
//
// A map is a grid with a winding road. Raiders walk the road in waves;
// you build towers on the grass beside it, upgrade and sell them. A raider
// that reaches the end of the road costs lives (a boss costs five). Survive
// every wave to win the map, or go on as long as you can (endless).
//
// Positions are in cells (a cell is 1×1, its centre at x + 0.5). Time is
// in seconds. step() is deterministic for a given seed.

import { mulberry32 } from '../core/rng.js';

export const COLS = 9;
export const ROWS = 12;

// Road waypoints (cell coordinates). The road runs through the centres of
// the cells between them; the first and last may sit off the grid.
export const MAPS = [
  { name: 'Meadow', waves: 10, gold: 160, road: [[1, -1], [1, 3], [7, 3], [7, 7], [1, 7], [1, 10], [4, 10], [4, 12]] },
  { name: 'Riverbend', waves: 12, gold: 160, road: [[4, -1], [4, 2], [1, 2], [1, 5], [7, 5], [7, 9], [4, 9], [4, 12]] },
  { name: 'Switchback', waves: 15, gold: 170, road: [[-1, 1], [7, 1], [7, 4], [1, 4], [1, 7], [7, 7], [7, 10], [-1, 10]] },
  { name: 'Long Way Round', waves: 15, gold: 150, road: [[1, -1], [1, 9], [3, 9], [3, 1], [5, 1], [5, 9], [7, 9], [7, 12]] },
  { name: 'Crossroads', waves: 18, gold: 190, road: [[4, -1], [4, 4], [2, 4], [2, 8], [6, 8], [6, 12]] },
  { name: 'The Keep', waves: 20, gold: 180, road: [[-1, 0], [8, 0], [8, 11], [0, 11], [0, 2], [6, 2], [6, 9], [2, 9], [2, 4], [4, 4], [4, 7]] },
];

// Towers: cost to build, then per level: range (cells), rate (shots a
// second), dmg. Arrow: one target. Cannon: splash. Frost: slows. Spark:
// jumps between raiders and ignores armour.
export const TOWERS = {
  arrow: {
    name: 'Archer',
    cost: 50,
    up: [60, 110],
    levels: [
      { range: 2.5, rate: 1.5, dmg: 11 },
      { range: 2.8, rate: 1.9, dmg: 17 },
      { range: 3.2, rate: 2.4, dmg: 28 },
    ],
  },
  cannon: {
    name: 'Cannon',
    cost: 90,
    up: [90, 160],
    levels: [
      { range: 2.3, rate: 0.55, dmg: 30, splash: 0.9 },
      { range: 2.5, rate: 0.65, dmg: 50, splash: 1.0 },
      { range: 2.8, rate: 0.75, dmg: 85, splash: 1.15 },
    ],
  },
  frost: {
    name: 'Frost',
    cost: 70,
    up: [70, 120],
    levels: [
      { range: 2.2, rate: 1, dmg: 4, splash: 0.7, slow: 0.45, slowT: 1.4 },
      { range: 2.5, rate: 1.1, dmg: 7, splash: 0.85, slow: 0.4, slowT: 1.8 },
      { range: 2.8, rate: 1.25, dmg: 12, splash: 1, slow: 0.32, slowT: 2.2 },
    ],
  },
  spark: {
    name: 'Spark',
    cost: 120,
    up: [110, 180],
    levels: [
      { range: 2.6, rate: 0.8, dmg: 20, chain: 2 },
      { range: 2.8, rate: 0.9, dmg: 32, chain: 3 },
      { range: 3.1, rate: 1, dmg: 50, chain: 4 },
    ],
  },
};
export const TOWER_KINDS = Object.keys(TOWERS);

// Raiders: hp, speed (cells a second), armour (taken off each hit, never
// below a quarter of it), gold for a kill, lives it costs if it gets through.
export const RAIDERS = {
  grunt: { name: 'Grunt', hp: 40, speed: 1, armor: 0, gold: 5, lives: 1 },
  runner: { name: 'Runner', hp: 24, speed: 1.9, armor: 0, gold: 4, lives: 1 },
  swarm: { name: 'Swarmer', hp: 13, speed: 1.4, armor: 0, gold: 2, lives: 1 },
  brute: { name: 'Brute', hp: 150, speed: 0.6, armor: 3, gold: 12, lives: 2 },
  knight: { name: 'Knight', hp: 80, speed: 0.85, armor: 7, gold: 9, lives: 1 },
  ogre: { name: 'Ogre', hp: 900, speed: 0.45, armor: 5, gold: 60, lives: 5 },
};

export const START_LIVES = 20;

// ---------- The road ----------

// The road as points through cell centres, and the cells it covers.
export function roadOf(map) {
  if (map._road) return map._road;
  const pts = map.road.map(([x, y]) => [x + 0.5, y + 0.5]);
  const cells = new Set();
  for (let i = 0; i + 1 < map.road.length; i++) {
    const [ax, ay] = map.road[i];
    const [bx, by] = map.road[i + 1];
    const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
    for (let k = 0; k <= n; k++) {
      const x = ax + Math.sign(bx - ax) * k;
      const y = ay + Math.sign(by - ay) * k;
      if (x >= 0 && x < COLS && y >= 0 && y < ROWS) cells.add(y * COLS + x);
    }
  }
  const segs = [];
  let length = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push({ a: pts[i], b: pts[i + 1], from: length, len });
    length += len;
  }
  const out = { pts, cells, segs, length };
  Object.defineProperty(map, '_road', { value: out, enumerable: false });
  return out;
}

// Where a raider stands after walking d cells along the road.
export function roadAt(map, d) {
  const { segs } = roadOf(map);
  for (const s of segs) {
    if (d <= s.from + s.len) {
      const t = s.len ? (d - s.from) / s.len : 0;
      return [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t];
    }
  }
  const last = segs[segs.length - 1];
  return [...last.b];
}

export const isRoad = (map, x, y) => roadOf(map).cells.has(y * COLS + x);

// ---------- Waves ----------

const HP_GROWTH = (n) => 1 + 0.35 * (n - 1) + 0.045 * (n - 1) ** 2;

// Wave n (1-based): a list of { kind, at } (seconds after the wave starts)
// and an hp scale. The same n and seed always give the same wave.
export function waveSpec(n, seed = 1) {
  const random = mulberry32(seed * 7919 + n * 104729);
  const kinds = ['grunt'];
  if (n >= 2) kinds.push('runner');
  if (n >= 3) kinds.push('swarm');
  if (n >= 4) kinds.push('brute');
  if (n >= 6) kinds.push('knight');
  const cost = { grunt: 1, runner: 1, swarm: 0.5, brute: 3, knight: 2.2 };
  let budget = 7 + n * 2.8;
  const groups = [];
  // A wave is two to four groups, each one kind.
  const parts = Math.min(4, 2 + Math.floor(n / 5));
  for (let g = 0; g < parts; g++) {
    const kind = g === 0 && n <= 2 ? 'grunt' : kinds[Math.floor(random() * kinds.length)];
    const share = g === parts - 1 ? budget : budget * (0.3 + random() * 0.3);
    const count = Math.max(1, Math.round(share / cost[kind]));
    budget -= count * cost[kind];
    groups.push({ kind, count });
    if (budget <= 0) break;
  }
  if (n % 10 === 0) groups.push({ kind: 'ogre', count: n / 10 });
  const gap = { grunt: 0.9, runner: 0.6, swarm: 0.35, brute: 1.6, knight: 1.1, ogre: 3 };
  const list = [];
  let t = 0;
  for (const g of groups) {
    for (let i = 0; i < g.count; i++) {
      list.push({ kind: g.kind, at: t });
      t += gap[g.kind];
    }
    t += 1.5;
  }
  return { list, hp: HP_GROWTH(n) };
}

// ---------- A game ----------

export function newGame(mapIndex, opts = {}) {
  const map = MAPS[mapIndex];
  return {
    mapIndex,
    map,
    seed: opts.seed ?? 1,
    waves: opts.endless ? Infinity : opts.waves ?? map.waves,
    gold: opts.gold ?? map.gold,
    lives: opts.lives ?? START_LIVES,
    maxLives: opts.lives ?? START_LIVES,
    wave: opts.from ? opts.from - 1 : 0, // waves started
    from: opts.from ?? 1,
    towers: [],
    raiders: [],
    queue: [],
    waveT: 0,
    t: 0,
    nextId: 1,
    kills: 0,
    leaked: 0,
    over: false,
    won: false,
    events: [],
  };
}

export const towerAt = (s, x, y) => s.towers.find((t) => t.x === x && t.y === y) || null;
export const stats = (kind, level) => TOWERS[kind].levels[level];
export const upgradeCost = (t) => (t.level < 2 ? TOWERS[t.kind].up[t.level] : null);
export const sellValue = (t) => Math.floor(t.spent * 0.7);
export const waveActive = (s) => s.queue.length > 0 || s.raiders.length > 0;
export const wavesDone = (s) => s.wave - (waveActive(s) ? 1 : 0) - (s.from - 1);

export function canBuild(s, kind, x, y) {
  if (s.over) return false;
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  if (isRoad(s.map, x, y) || towerAt(s, x, y)) return false;
  return s.gold >= TOWERS[kind].cost;
}

export function build(s, kind, x, y) {
  if (!canBuild(s, kind, x, y)) return null;
  const t = { id: s.nextId++, kind, x, y, level: 0, cd: 0, spent: TOWERS[kind].cost, aim: -Math.PI / 2 };
  s.gold -= t.spent;
  s.towers.push(t);
  s.events.push({ type: 'build', x, y, kind });
  return t;
}

export function upgrade(s, id) {
  const t = s.towers.find((q) => q.id === id);
  const cost = t && upgradeCost(t);
  if (!t || cost == null || s.gold < cost || s.over) return false;
  s.gold -= cost;
  t.spent += cost;
  t.level++;
  s.events.push({ type: 'upgrade', x: t.x, y: t.y, level: t.level });
  return true;
}

export function sell(s, id) {
  const i = s.towers.findIndex((q) => q.id === id);
  if (i < 0 || s.over) return false;
  const t = s.towers[i];
  s.gold += sellValue(t);
  s.towers.splice(i, 1);
  s.events.push({ type: 'sell', x: t.x, y: t.y });
  return true;
}

// Send the next wave. Calling it early, while raiders are still on the
// road, pays a bonus.
export function startWave(s) {
  if (s.over || s.queue.length || s.wave >= s.from - 1 + s.waves) return false;
  if (s.raiders.length) {
    const bonus = 5 + s.wave;
    s.gold += bonus;
    s.events.push({ type: 'early', gold: bonus });
  }
  s.wave++;
  const spec = waveSpec(s.wave, s.seed);
  s.waveHp = spec.hp;
  s.queue = spec.list.map((q) => ({ ...q }));
  s.waveT = 0;
  s.events.push({ type: 'wave', n: s.wave });
  return true;
}

function spawn(s, kind, hpScale) {
  const r = RAIDERS[kind];
  const hp = Math.round(r.hp * hpScale);
  const [x, y] = roadAt(s.map, 0);
  s.raiders.push({ id: s.nextId++, kind, hp, max: hp, d: 0, x, y, slowT: 0, slow: 1, hit: 0 });
}

function hurt(s, r, dmg, pierce = false) {
  const armor = pierce ? 0 : RAIDERS[r.kind].armor;
  const dealt = Math.max(dmg * 0.25, dmg - armor);
  r.hp -= dealt;
  r.hit = 0.12;
}

function inRange(t, r, range) {
  return Math.hypot(r.x - (t.x + 0.5), r.y - (t.y + 0.5)) <= range;
}

export function step(s, dt) {
  if (s.over) return;
  s.t += dt;
  // Spawns.
  if (s.queue.length) {
    s.waveT += dt;
    while (s.queue.length && s.queue[0].at <= s.waveT) spawn(s, s.queue.shift().kind, s.waveHp);
  }
  // Walk.
  const { length } = roadOf(s.map);
  for (const r of s.raiders) {
    if (r.slowT > 0) {
      r.slowT -= dt;
      if (r.slowT <= 0) r.slow = 1;
    }
    r.hit = Math.max(0, r.hit - dt);
    r.d += RAIDERS[r.kind].speed * r.slow * dt;
    [r.x, r.y] = roadAt(s.map, r.d);
  }
  for (const r of s.raiders.filter((q) => q.d >= length)) {
    s.lives -= RAIDERS[r.kind].lives;
    s.leaked++;
    r.hp = -Infinity;
    s.events.push({ type: 'leak', kind: r.kind, lives: RAIDERS[r.kind].lives });
  }
  s.raiders = s.raiders.filter((q) => q.d < length);
  if (s.lives <= 0) {
    s.lives = 0;
    s.over = true;
    s.events.push({ type: 'lost' });
    return;
  }
  // Towers fire at the raider furthest along in range.
  for (const t of s.towers) {
    t.cd -= dt;
    if (t.cd > 0) continue;
    const st = stats(t.kind, t.level);
    let target = null;
    for (const r of s.raiders) if (r.hp > 0 && inRange(t, r, st.range) && (!target || r.d > target.d)) target = r;
    if (!target) {
      t.cd = 0;
      continue;
    }
    t.cd = 1 / st.rate;
    const cx = t.x + 0.5;
    const cy = t.y + 0.5;
    t.aim = Math.atan2(target.y - cy, target.x - cx);
    if (t.kind === 'arrow') {
      hurt(s, target, st.dmg);
      s.events.push({ type: 'shot', kind: t.kind, from: [cx, cy], to: [target.x, target.y] });
    } else if (t.kind === 'cannon' || t.kind === 'frost') {
      const [bx, by] = [target.x, target.y];
      for (const r of s.raiders) {
        if (r.hp > 0 && Math.hypot(r.x - bx, r.y - by) <= st.splash) {
          hurt(s, r, st.dmg);
          if (st.slow) {
            r.slow = Math.min(r.slow, st.slow);
            r.slowT = Math.max(r.slowT, st.slowT * (r.kind === 'ogre' ? 0.5 : 1));
          }
        }
      }
      s.events.push({ type: 'shot', kind: t.kind, from: [cx, cy], to: [bx, by], r: st.splash });
    } else if (t.kind === 'spark') {
      const hit = [target];
      let cur = target;
      for (let k = 0; k < st.chain; k++) {
        let next = null;
        let best = 1.6;
        for (const r of s.raiders) {
          if (r.hp <= 0 || hit.includes(r)) continue;
          const d = Math.hypot(r.x - cur.x, r.y - cur.y);
          if (d < best) {
            best = d;
            next = r;
          }
        }
        if (!next) break;
        hit.push(next);
        cur = next;
      }
      hit.forEach((r, k) => hurt(s, r, st.dmg * 0.8 ** k, true));
      s.events.push({ type: 'shot', kind: t.kind, from: [cx, cy], to: [target.x, target.y], chain: hit.map((r) => [r.x, r.y]) });
    }
  }
  // The fallen.
  for (const r of s.raiders) {
    if (r.hp <= 0) {
      const gold = RAIDERS[r.kind].gold;
      s.gold += gold;
      s.kills++;
      s.events.push({ type: 'kill', kind: r.kind, x: r.x, y: r.y, gold });
    }
  }
  s.raiders = s.raiders.filter((r) => r.hp > 0);
  // A wave is over when its queue is spent and the road is clear.
  if (s.waveT > 0 && !s.queue.length && !s.raiders.length && !s.cleared) {
    s.cleared = true;
    const bonus = 10 + 2 * s.wave;
    s.gold += bonus;
    s.events.push({ type: 'cleared', n: s.wave, gold: bonus });
    if (s.wave >= s.from - 1 + s.waves) {
      s.over = true;
      s.won = true;
      s.events.push({ type: 'won' });
    }
  }
  if (s.queue.length) s.cleared = false;
}

// How far along a game is (0..1), for partial credit.
export function progressOf(s) {
  if (!Number.isFinite(s.waves)) return 0;
  return Math.max(0, Math.min(1, wavesDone(s) / s.waves));
}

// Stars for a won map: by lives kept.
export function starsFor(s) {
  if (!s.won) return 0;
  const f = s.lives / s.maxLives;
  return f >= 0.9 ? 3 : f >= 0.5 ? 2 : 1;
}

// The gold a map would have paid out before wave `from` (its starting
// gold, every kill and every clear bonus), for games that start part way.
export function goldBefore(mapIndex, from, seed = 1) {
  let gold = MAPS[mapIndex].gold;
  for (let n = 1; n < from; n++) {
    for (const q of waveSpec(n, seed).list) gold += RAIDERS[q.kind].gold;
    gold += 10 + 2 * n;
  }
  return gold;
}

// Roughly how long wave n lasts at 1× speed if nothing dies: its spawns,
// then the slowest raider's walk down the whole road.
export function waveTime(mapIndex, n, seed = 1) {
  const { list } = waveSpec(n, seed);
  const slowest = Math.min(...list.map((q) => RAIDERS[q.kind].speed));
  return list[list.length - 1].at + roadOf(MAPS[mapIndex]).length / slowest;
}

// A fair time limit (seconds) for waves from..from+waves-1, played at
// `speed`, with a minute to build.
export function timeFor(mapIndex, from, waves, seed = 1, speed = 2) {
  let t = 0;
  for (let n = from; n < from + waves; n++) t += waveTime(mapIndex, n, seed);
  return Math.round((t / speed) * 1.45 + 60);
}

// Neon: a twin-stick arena shooter. Fly with one stick, aim with the other
// (or let it aim at the nearest enemy), and survive swarms that come faster
// and stranger. Kills drop sparks; collect them to raise the multiplier and
// add streams to your guns. Pure (no DOM) and deterministic per seed.
//
// controls: { move: { x, y } (each -1..1, length up to 1), aim: angle | null,
//             bomb: boolean (pressed this frame) }
// step(s, dt, controls) advances the game and returns this frame's events.

import { mulberry32 } from '../core/rng.js';

export const W = 360;
export const H = 600;
export const SHIP_R = 9;
const SPEED = 210;
const FIRE_GAP = 0.09;
const BULLET_SPEED = 560;
const WARN = 0.8; // seconds an enemy shimmers before it can move or hurt
const TICK = 1 / 120;
const SPARK_LIFE = 5;
const MAGNET = 80;

// Kinds of enemy: radius, points, hits to kill, when they start to appear (seconds).
export const KINDS = {
  drift: { r: 11, points: 25, hp: 1, from: 0 },
  seek: { r: 10, points: 50, hp: 1, from: 8 },
  split: { r: 13, points: 75, hp: 2, from: 22 },
  mini: { r: 6, points: 20, hp: 1, from: Infinity },
  dodge: { r: 10, points: 100, hp: 1, from: 38 },
  well: { r: 18, points: 250, hp: 10, from: 60 },
};

export function newGame({ seed = 1, lives = 3, bombs = 3, pace = 1 } = {}) {
  return {
    seed,
    random: mulberry32(seed),
    t: 0,
    acc: 0,
    pace,
    score: 0,
    lives,
    bombs,
    sparks: 0,
    kills: 0,
    over: false,
    ship: { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, shield: 2 },
    respawn: 0,
    bullets: [],
    enemies: [],
    drops: [],
    cooldown: 0,
    spawnClock: 1,
    swarmClock: 18,
    nextLife: 50000,
    nextBomb: 30000,
    events: [],
  };
}

// The multiplier and how many streams the guns fire, from sparks collected.
export const multOf = (s) => Math.min(20, 1 + Math.floor(s.sparks / 6));
export const streamsOf = (s) => (s.sparks >= 160 ? 4 : s.sparks >= 50 ? 3 : 2);
// How hard the arena is pushing now (spawns per second).
export const rateOf = (s) => Math.min(4.5, (0.7 + s.t / 22) * s.pace);

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function spawn(s, kind, x, y) {
  const k = KINDS[kind];
  const a = s.random() * Math.PI * 2;
  const v = kind === 'drift' ? 60 + s.random() * 40 : kind === 'mini' ? 130 : 0;
  const e = { kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: k.r, hp: k.hp, warn: kind === 'mini' ? 0 : WARN, spin: s.random() * 6, phase: s.random() * 6 };
  s.enemies.push(e);
  return e;
}

// A spot away from the ship.
function spot(s, away = 130) {
  for (let k = 0; k < 20; k++) {
    const x = 20 + s.random() * (W - 40);
    const y = 20 + s.random() * (H - 40);
    if (!s.ship || Math.hypot(x - s.ship.x, y - s.ship.y) > away) return { x, y };
  }
  return { x: 20, y: 20 };
}

function pickKind(s) {
  const open = Object.entries(KINDS).filter(([, k]) => s.t * s.pace >= k.from);
  // Newer kinds are rarer; wells are rarest.
  const weights = open.map(([id]) => (id === 'well' ? 0.25 : id === 'drift' ? 1.4 : 1));
  let r = s.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < open.length; i++) {
    r -= weights[i];
    if (r <= 0) return open[i][0];
  }
  return 'drift';
}

function director(s, dt) {
  s.spawnClock -= dt * rateOf(s);
  while (s.spawnClock <= 0) {
    s.spawnClock += 1;
    const kind = pickKind(s);
    if (kind === 'well' && s.enemies.filter((e) => e.kind === 'well').length >= 2) continue;
    const p = spot(s);
    spawn(s, kind, p.x, p.y);
  }
  // Now and then a swarm: seekers pour in from the four corners.
  s.swarmClock -= dt;
  if (s.swarmClock <= 0) {
    s.swarmClock = Math.max(10, 20 - s.t / 30);
    const n = Math.min(4, 2 + Math.floor(s.t / 45));
    for (const [cx, cy] of [[24, 24], [W - 24, 24], [24, H - 24], [W - 24, H - 24]]) {
      if (s.ship && Math.hypot(cx - s.ship.x, cy - s.ship.y) < 120) continue;
      for (let k = 0; k < n; k++) spawn(s, s.t * s.pace > 45 && k === 0 ? 'dodge' : 'seek', cx + (s.random() - 0.5) * 20, cy + (s.random() - 0.5) * 20);
    }
    s.events.push({ type: 'swarm' });
  }
}

function nearest(s) {
  let best = null;
  let bd = Infinity;
  for (const e of s.enemies) {
    if (e.warn > 0) continue;
    const d = Math.hypot(e.x - s.ship.x, e.y - s.ship.y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

function fire(s, aim) {
  const n = streamsOf(s);
  const spread = 0.07;
  for (let k = 0; k < n; k++) {
    const a = aim + (k - (n - 1) / 2) * spread;
    s.bullets.push({ x: s.ship.x + Math.cos(a) * 10, y: s.ship.y + Math.sin(a) * 10, vx: Math.cos(a) * BULLET_SPEED, vy: Math.sin(a) * BULLET_SPEED });
  }
  s.events.push({ type: 'fire' });
}

function kill(s, e, byBomb = false) {
  const k = KINDS[e.kind];
  s.enemies.splice(s.enemies.indexOf(e), 1);
  s.kills++;
  s.score += k.points * multOf(s);
  s.events.push({ type: 'kill', kind: e.kind, x: e.x, y: e.y });
  if (e.kind === 'split') for (let i = 0; i < 3; i++) spawn(s, 'mini', e.x + (s.random() - 0.5) * 16, e.y + (s.random() - 0.5) * 16);
  if (!byBomb) {
    const n = e.kind === 'well' ? 6 : e.kind === 'mini' ? 0 : 1;
    for (let i = 0; i < n; i++) s.drops.push({ x: e.x + (s.random() - 0.5) * 14, y: e.y + (s.random() - 0.5) * 14, life: SPARK_LIFE });
  }
  rewards(s);
}

function rewards(s) {
  while (s.score >= s.nextLife) {
    s.nextLife += 50000;
    s.lives++;
    s.events.push({ type: 'extra', what: 'life' });
  }
  while (s.score >= s.nextBomb) {
    s.nextBomb += 30000;
    s.bombs = Math.min(9, s.bombs + 1);
    s.events.push({ type: 'extra', what: 'bomb' });
  }
}

export function bomb(s) {
  if (s.over || !s.ship || s.bombs <= 0) return false;
  s.bombs--;
  s.events.push({ type: 'bomb', x: s.ship.x, y: s.ship.y });
  for (const e of [...s.enemies]) kill(s, e, true);
  s.enemies = s.enemies.filter((e) => e.kind !== 'mini');
  return true;
}

function die(s) {
  s.events.push({ type: 'death', x: s.ship.x, y: s.ship.y });
  s.lives--;
  s.sparks = Math.floor(s.sparks / 2);
  s.ship = null;
  s.enemies = [];
  s.bullets = [];
  s.drops = [];
  if (s.lives <= 0) {
    s.over = true;
    s.events.push({ type: 'over' });
  } else s.respawn = 1.4;
}

function tick(s, c) {
  const dt = TICK;
  s.t += dt;
  if (!s.ship) {
    s.respawn -= dt;
    if (s.respawn <= 0) s.ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, shield: 2 };
    return;
  }
  const sh = s.ship;
  // Fly: velocity eases toward the stick.
  let mx = c.move?.x || 0;
  let my = c.move?.y || 0;
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  const ease = 1 - Math.exp(-dt * 14);
  sh.vx += (mx * SPEED - sh.vx) * ease;
  sh.vy += (my * SPEED - sh.vy) * ease;
  // Gravity wells pull the ship.
  for (const e of s.enemies) {
    if (e.kind !== 'well' || e.warn > 0) continue;
    const dx = e.x - sh.x;
    const dy = e.y - sh.y;
    const d = Math.max(30, Math.hypot(dx, dy));
    if (d < 200) {
      sh.vx += (dx / d) * (9000 / d) * dt;
      sh.vy += (dy / d) * (9000 / d) * dt;
    }
  }
  sh.x = clamp(sh.x + sh.vx * dt, SHIP_R, W - SHIP_R);
  sh.y = clamp(sh.y + sh.vy * dt, SHIP_R, H - SHIP_R);
  if (len > 0.1) sh.a = Math.atan2(my, mx);
  sh.shield = Math.max(0, sh.shield - dt);
  // Shoot: where you aim, or at the nearest enemy.
  s.cooldown -= dt;
  let aim = c.aim;
  if (aim == null) {
    const n = nearest(s);
    aim = n ? Math.atan2(n.y - sh.y, n.x - sh.x) : null;
  }
  sh.aim = aim;
  if (aim != null && s.cooldown <= 0) {
    s.cooldown = FIRE_GAP;
    fire(s, aim);
  }
  // Bullets.
  for (const b of s.bullets) {
    for (const e of s.enemies) {
      if (e.kind !== 'well' || e.warn > 0) continue;
      const dx = e.x - b.x;
      const dy = e.y - b.y;
      const d = Math.max(20, Math.hypot(dx, dy));
      if (d < 120) {
        b.vx += (dx / d) * (40000 / d) * dt;
        b.vy += (dy / d) * (40000 / d) * dt;
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  s.bullets = s.bullets.filter((b) => b.x > -5 && b.x < W + 5 && b.y > -5 && b.y < H + 5 && !b.dead);
  // Enemies.
  for (const e of s.enemies) {
    e.spin += dt * 3;
    if (e.warn > 0) {
      e.warn -= dt;
      continue;
    }
    const dx = sh.x - e.x;
    const dy = sh.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    if (e.kind === 'seek' || e.kind === 'split' || e.kind === 'dodge') {
      const sp = (e.kind === 'split' ? 70 : e.kind === 'dodge' ? 120 : 105) * (0.9 + s.pace * 0.1);
      let tx = (dx / d) * sp;
      let ty = (dy / d) * sp;
      if (e.kind === 'dodge') {
        // Step aside from a bullet heading this way.
        for (const b of s.bullets) {
          const bx = e.x - b.x;
          const by = e.y - b.y;
          const bd = Math.hypot(bx, by);
          if (bd < 70 && bx * b.vx + by * b.vy > 0) {
            const side = bx * b.vy - by * b.vx > 0 ? 1 : -1;
            tx = (-b.vy / BULLET_SPEED) * 230 * side;
            ty = (b.vx / BULLET_SPEED) * 230 * side;
            break;
          }
        }
      }
      const k = 1 - Math.exp(-dt * 4);
      e.vx += (tx - e.vx) * k;
      e.vy += (ty - e.vy) * k;
    } else if (e.kind === 'mini') {
      // Orbit around, drifting toward the ship.
      e.phase += dt * 5;
      e.vx = Math.cos(e.phase) * 110 + (dx / d) * 60;
      e.vy = Math.sin(e.phase) * 110 + (dy / d) * 60;
    } else if (e.kind === 'well') {
      e.vx *= 0.98;
      e.vy *= 0.98;
    }
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.x < e.r || e.x > W - e.r) {
      e.vx = -e.vx;
      e.x = clamp(e.x, e.r, W - e.r);
    }
    if (e.y < e.r || e.y > H - e.r) {
      e.vy = -e.vy;
      e.y = clamp(e.y, e.r, H - e.r);
    }
  }
  // Hits.
  for (const b of s.bullets) {
    for (const e of s.enemies) {
      if (e.warn > 0 || b.dead) continue;
      if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + 3) {
        b.dead = true;
        e.hp--;
        if (e.hp <= 0) kill(s, e);
        else {
          s.events.push({ type: 'hit', x: e.x, y: e.y });
          if (e.kind === 'well') e.r = KINDS.well.r + (KINDS.well.hp - e.hp) * 0.6;
        }
        break;
      }
    }
  }
  s.bullets = s.bullets.filter((b) => !b.dead);
  // Sparks drift to the ship when it's close.
  for (const p of s.drops) {
    p.life -= dt;
    const dx = sh.x - p.x;
    const dy = sh.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < MAGNET) {
      p.x += (dx / d) * 320 * dt;
      p.y += (dy / d) * 320 * dt;
    }
    if (d < SHIP_R + 6) {
      p.life = 0;
      s.sparks++;
      s.events.push({ type: 'spark', mult: multOf(s) });
    }
  }
  s.drops = s.drops.filter((p) => p.life > 0);
  // Crash.
  if (sh.shield <= 0) {
    for (const e of s.enemies) {
      if (e.warn > 0) continue;
      if (Math.hypot(e.x - sh.x, e.y - sh.y) < e.r + SHIP_R - 3) {
        die(s);
        return;
      }
    }
  }
  director(s, dt);
}

export function step(s, dt, c = {}) {
  s.events = [];
  if (s.over) return s.events;
  if (c.bomb) bomb(s);
  s.acc += Math.min(dt, 0.05);
  while (s.acc >= TICK && !s.over) {
    s.acc -= TICK;
    tick(s, c);
  }
  return s.events;
}

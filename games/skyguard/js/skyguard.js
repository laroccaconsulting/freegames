// Skyguard: missiles fall on six cities. Tap the sky and the nearest
// battery fires an interceptor there; it bursts into a cloud that destroys
// any missile flying into it. Survive the wave and the next one is faster.
// Lose every city and it's over. Pure (no DOM) and seeded: the same waves
// for the same seed. The world is 360 wide and 600 tall; y grows downward.
//
// state: { t, wave, cities: [{ x, alive }], batteries: [{ x, ammo }], missiles, shots,
//          blasts, toLaunch, launchIn, score, over, between }

import { mulberry32 } from '../core/rng.js';

export const W = 360;
export const H = 600;
export const GROUND = 560;
export const CITY_X = [62, 104, 146, 214, 256, 298];
export const BATTERY_X = [18, 180, 342];
const AMMO = 10;
const SHOT_SPEED = 520;
const BLAST_R = 34;
const BLAST_TIME = 1.1; // seconds to grow and shrink

export function newGame({ seed = 1, speed = 1 } = {}) {
  const s = {
    seed,
    speed,
    random: mulberry32(seed),
    t: 0,
    wave: 0,
    cities: CITY_X.map((x) => ({ x, alive: true })),
    batteries: BATTERY_X.map((x) => ({ x, ammo: AMMO })),
    missiles: [],
    shots: [],
    blasts: [],
    toLaunch: 0,
    launchIn: 0,
    score: 0,
    over: false,
    between: 0,
    events: [],
  };
  startWave(s);
  return s;
}

export const waveSize = (wave) => 6 + wave * 2;
export const waveSpeed = (wave, mul = 1) => (34 + wave * 7) * mul;

function startWave(s) {
  s.wave++;
  s.toLaunch = waveSize(s.wave);
  s.launchIn = 1.2;
  for (const b of s.batteries) b.ammo = AMMO;
}

// Targets: a living city, or a battery now and then.
function launch(s, from = null) {
  const r = s.random;
  const targets = [...s.cities.filter((c) => c.alive).map((c) => c.x), ...(r() < 0.25 ? BATTERY_X : [])];
  if (!targets.length) return;
  const tx = targets[Math.floor(r() * targets.length)] + (r() - 0.5) * 10;
  const x0 = from ? from.x : 10 + r() * (W - 20);
  const y0 = from ? from.y : -10;
  const sp = waveSpeed(s.wave, s.speed) * (0.85 + r() * 0.3);
  const dx = tx - x0;
  const dy = GROUND - y0;
  const len = Math.hypot(dx, dy);
  // From the third wave, some missiles split partway down.
  const split = !from && s.wave >= 3 && r() < 0.18 ? 150 + r() * 150 : 0;
  s.missiles.push({ x0, y0, x: x0, y: y0, vx: (dx / len) * sp, vy: (dy / len) * sp, split });
}

// Fire from the nearest battery with ammo. Returns false if none can.
export function fire(s, x, y) {
  if (s.over || y > GROUND - 24) return false;
  const ready = s.batteries.map((b, i) => ({ b, i })).filter(({ b }) => b.ammo > 0);
  if (!ready.length) return false;
  ready.sort((a, c) => Math.abs(a.b.x - x) - Math.abs(c.b.x - x));
  const { b, i } = ready[0];
  b.ammo--;
  const y0 = GROUND - 14;
  const len = Math.hypot(x - b.x, y - y0) || 1;
  s.shots.push({ x: b.x, y: y0, tx: x, ty: y, vx: ((x - b.x) / len) * SHOT_SPEED, vy: ((y - y0) / len) * SHOT_SPEED, battery: i });
  s.events.push({ type: 'fire', battery: i });
  return true;
}

export function step(s, dt) {
  if (s.over) return;
  s.t += dt;
  if (s.between > 0) {
    s.between -= dt;
    if (s.between <= 0) startWave(s);
    return;
  }
  // Launch the wave a few at a time.
  if (s.toLaunch > 0) {
    s.launchIn -= dt;
    if (s.launchIn <= 0) {
      const n = Math.min(s.toLaunch, 1 + Math.floor(s.random() * 3));
      for (let k = 0; k < n; k++) launch(s);
      s.toLaunch -= n;
      s.launchIn = Math.max(0.7, 2.6 - s.wave * 0.15) * (0.7 + s.random() * 0.6);
    }
  }
  for (const sh of s.shots) {
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
    if ((sh.vy < 0 && sh.y <= sh.ty) || Math.hypot(sh.tx - sh.x, sh.ty - sh.y) < SHOT_SPEED * dt) sh.done = true;
  }
  for (const sh of s.shots.filter((x) => x.done)) s.blasts.push({ x: sh.tx, y: sh.ty, age: 0, chain: 0 });
  s.shots = s.shots.filter((x) => !x.done);
  for (const b of s.blasts) b.age += dt;
  s.blasts = s.blasts.filter((b) => b.age < BLAST_TIME);
  for (const m of s.missiles) {
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (m.split && m.y >= m.split) {
      m.split = 0;
      launch(s, m);
      launch(s, m);
      s.events.push({ type: 'split' });
    }
    // Caught in a burst: it bursts too, and can catch others.
    for (const b of s.blasts) {
      if (Math.hypot(m.x - b.x, m.y - b.y) <= radius(b)) {
        m.dead = true;
        s.score += 25 * s.wave;
        s.blasts.push({ x: m.x, y: m.y, age: 0, chain: b.chain + 1, small: true });
        s.events.push({ type: 'hit', chain: b.chain + 1 });
        break;
      }
    }
    if (!m.dead && m.y >= GROUND) {
      m.dead = true;
      s.blasts.push({ x: m.x, y: GROUND, age: 0, chain: 0, ground: true });
      const city = s.cities.find((c) => c.alive && Math.abs(c.x - m.x) < 20);
      if (city) {
        city.alive = false;
        s.events.push({ type: 'city', x: city.x });
      } else {
        const bat = s.batteries.find((b) => Math.abs(b.x - m.x) < 16);
        if (bat) {
          bat.ammo = 0;
          s.events.push({ type: 'battery', x: bat.x });
        } else s.events.push({ type: 'ground' });
      }
    }
  }
  s.missiles = s.missiles.filter((m) => !m.dead);
  if (!s.cities.some((c) => c.alive)) {
    s.over = true;
    s.events.push({ type: 'over' });
    return;
  }
  // The wave is over when nothing is left to fall.
  if (s.toLaunch === 0 && !s.missiles.length && !s.shots.length) {
    const ammo = s.batteries.reduce((n, b) => n + b.ammo, 0);
    const cities = s.cities.filter((c) => c.alive).length;
    s.score += ammo * 5 + cities * 100;
    s.events.push({ type: 'wave', wave: s.wave, ammo, cities });
    s.between = 2.4;
  }
}

// A burst's radius: it swells, holds, then fades.
export function radius(b) {
  const max = b.small ? BLAST_R * 0.75 : b.ground ? 18 : BLAST_R;
  const f = b.age / BLAST_TIME;
  return Math.max(0, max * (f < 0.35 ? f / 0.35 : f < 0.7 ? 1 : 1 - (f - 0.7) / 0.3));
}

export const citiesLeft = (s) => s.cities.filter((c) => c.alive).length;
export const ammoLeft = (s) => s.batteries.reduce((n, b) => n + b.ammo, 0);

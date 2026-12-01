// Switchboard: a grid of lights. Tapping a light flips it and the lights
// above, below, left and right of it. Turn them all off. Pure (no DOM).
//
// Pressing a switch twice undoes it, and the order of presses doesn't
// matter, so a puzzle is a sum over GF(2): which switches to press once.
// That makes par exact: solve the linear system and, where it has free
// choices, try every one and keep the fewest presses.

import { mulberry32 } from '../core/rng.js';

export const SIZES = [3, 4, 5, 6, 7];

const neighbours = (n, i) => {
  const r = Math.floor(i / n);
  const c = i % n;
  const out = [i];
  if (r > 0) out.push(i - n);
  if (r < n - 1) out.push(i + n);
  if (c > 0) out.push(i - 1);
  if (c < n - 1) out.push(i + 1);
  return out;
};

// Press switch i: returns the new lights.
export function press(n, lights, i) {
  const out = lights.slice();
  for (const j of neighbours(n, i)) out[j] ^= 1;
  return out;
}

export const allOff = (lights) => lights.every((v) => !v);

// The fewest presses that turn every light off, as a list of switches, or
// null if it can't be done (some boards have unreachable patterns).
export function solve(n, lights) {
  const N = n * n;
  // Augmented matrix: row j says which presses flip light j, then the light.
  const rows = Array.from({ length: N }, (_, j) => {
    const row = new Uint8Array(N + 1);
    for (const i of neighbours(n, j)) row[i] = 1; // the press graph is symmetric
    row[N] = lights[j];
    return row;
  });
  const pivotOf = new Array(N).fill(-1);
  let r = 0;
  for (let c = 0; c < N && r < N; c++) {
    let p = r;
    while (p < N && !rows[p][c]) p++;
    if (p === N) continue;
    [rows[r], rows[p]] = [rows[p], rows[r]];
    for (let k = 0; k < N; k++) if (k !== r && rows[k][c]) for (let x = c; x <= N; x++) rows[k][x] ^= rows[r][x];
    pivotOf[c] = r;
    r++;
  }
  for (let k = r; k < N; k++) if (rows[k][N]) return null; // inconsistent
  const free = [];
  for (let c = 0; c < N; c++) if (pivotOf[c] < 0) free.push(c);
  let best = null;
  for (let mask = 0; mask < 1 << free.length; mask++) {
    const x = new Uint8Array(N);
    free.forEach((c, k) => (x[c] = (mask >> k) & 1));
    for (let c = N - 1; c >= 0; c--) {
      const pr = pivotOf[c];
      if (pr < 0) continue;
      let v = rows[pr][N];
      for (let k = c + 1; k < N; k++) if (rows[pr][k]) v ^= x[k];
      x[c] = v;
    }
    const presses = [];
    for (let i = 0; i < N; i++) if (x[i]) presses.push(i);
    if (!best || presses.length < best.length) best = presses;
  }
  return best;
}

// A puzzle from a seed: press a set of random switches on a dark board, so
// it can always be solved. Par is the fewest presses (often fewer than were
// used to make it).
export function generate(seed, n = 5, presses = null) {
  const random = mulberry32(seed);
  const count = presses ?? Math.round(n * n * 0.4);
  for (let tries = 0; tries < 20; tries++) {
    let lights = new Array(n * n).fill(0);
    const picked = new Set();
    while (picked.size < count) picked.add(Math.floor(random() * n * n));
    for (const i of picked) lights = press(n, lights, i);
    if (allOff(lights)) continue;
    const best = solve(n, lights);
    if (best && best.length >= Math.min(count, Math.max(2, n - 1))) return { n, lights, par: best.length };
  }
  const lights = press(n, new Array(n * n).fill(0), Math.floor((n * n) / 2));
  return { n, lights, par: 1 };
}

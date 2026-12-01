// Merge: a 4×4 board of numbered tiles. Slide them all one way; two equal
// tiles that meet become one tile of their sum (once per move). After every
// move that changes the board, a 2 (or now and then a 4) appears in an
// empty square. The game ends when no move changes the board. Pure (no
// DOM), seeded: the same seed and moves give the same game.
//
// state: { n, tiles: [{ id, v, i }], next (id counter), score, seed, spawns, over }

import { mulberry32 } from '../core/rng.js';

export const N = 4;

export function newGame(seed = 1) {
  const s = { n: N, tiles: [], next: 1, score: 0, seed, spawns: 0, over: false, best: 2 };
  spawn(s);
  spawn(s);
  return s;
}

// Spawns come from (seed, spawn count), so undo and replays stay seeded.
function spawn(s) {
  const random = mulberry32(s.seed * 7919 + s.spawns * 104729);
  s.spawns++;
  const used = new Set(s.tiles.map((t) => t.i));
  const empty = [];
  for (let i = 0; i < s.n * s.n; i++) if (!used.has(i)) empty.push(i);
  if (!empty.length) return null;
  const tile = { id: s.next++, v: random() < 0.9 ? 2 : 4, i: empty[Math.floor(random() * empty.length)], fresh: true };
  s.tiles.push(tile);
  return tile;
}

// The squares of each line, ordered so the slide goes towards index 0.
function lines(n, dir) {
  const out = [];
  for (let a = 0; a < n; a++) {
    const line = [];
    for (let b = 0; b < n; b++) {
      // dir: 0 up, 1 right, 2 down, 3 left
      const [r, c] = dir === 0 ? [b, a] : dir === 2 ? [n - 1 - b, a] : dir === 3 ? [a, b] : [a, n - 1 - b];
      line.push(r * n + c);
    }
    out.push(line);
  }
  return out;
}

// Slide every tile one way. Returns { moved, merges: [{ id, v }] } and
// updates the state (tiles that merged away are dropped).
export function move(s, dir) {
  if (s.over) return { moved: false, merges: [] };
  const at = new Map(s.tiles.map((t) => [t.i, t]));
  const merges = [];
  const keep = [];
  let moved = false;
  for (const t of s.tiles) t.fresh = false;
  for (const line of lines(s.n, dir)) {
    const row = line.map((i) => at.get(i)).filter(Boolean);
    let k = 0;
    for (let j = 0; j < row.length; j++) {
      const t = row[j];
      const nextT = row[j + 1];
      if (nextT && nextT.v === t.v) {
        const v = t.v * 2;
        const merged = { id: s.next++, v, i: line[k], merged: true, from: [t.id, nextT.id] };
        // Both old tiles slide to the merge square (for the animation), then go.
        t.i = line[k];
        nextT.i = line[k];
        t.gone = nextT.gone = true;
        keep.push(t, nextT, merged);
        merges.push({ id: merged.id, v });
        s.score += v;
        s.best = Math.max(s.best, v);
        moved = true;
        j++;
      } else {
        if (t.i !== line[k]) moved = true;
        t.i = line[k];
        keep.push(t);
      }
      k++;
    }
  }
  s.tiles = keep;
  if (moved) {
    s.tiles = s.tiles.filter((t) => !t.gone).map((t) => ({ ...t, merged: t.merged || false }));
    spawn(s);
    if (!canMove(s)) s.over = true;
  } else s.tiles = s.tiles.filter((t) => !t.gone);
  return { moved, merges, slid: keep };
}

export function canMove(s) {
  if (s.tiles.length < s.n * s.n) return true;
  const v = new Array(s.n * s.n);
  for (const t of s.tiles) v[t.i] = t.v;
  for (let i = 0; i < v.length; i++) {
    const r = Math.floor(i / s.n);
    const c = i % s.n;
    if (c < s.n - 1 && v[i] === v[i + 1]) return true;
    if (r < s.n - 1 && v[i] === v[i + s.n]) return true;
  }
  return false;
}

export const maxTile = (s) => s.tiles.reduce((m, t) => Math.max(m, t.v), 0);
export const clone = (s) => ({ ...s, tiles: s.tiles.map((t) => ({ ...t })) });

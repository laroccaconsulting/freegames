// Stacker: a block slides back and forth above the tower; tap to drop it.
// Whatever overhangs the block below is cut off and falls. Miss the tower
// completely and the game is over. A perfect drop (within a few units of
// the block below) keeps the full width, and a run of perfect drops grows
// the block back. Pure (no DOM) and deterministic: the same taps at the
// same times always build the same tower, so tests can play whole games.
//
// state: { width, layers: [{ x, w }], cur: { x, w, dir, speed }, combo,
//          perfects, score, over }

export const W = 300; // the world is 300 units wide
export const START_W = 160;
export const PERFECT = 5; // units of slack for a perfect drop
export const REGROW = 10; // units a block grows back on every third perfect in a row

// How fast the block slides at a given height (units per second).
export const speedAt = (n, mul = 1) => Math.min(430, 120 + n * 7) * mul;

export function newTower({ width = START_W, speed = 1 } = {}) {
  const s = { width, speed, layers: [{ x: (W - width) / 2, w: width }], cur: null, combo: 0, perfects: 0, score: 0, over: false };
  spawn(s);
  return s;
}

// A new block, sliding in from alternate sides.
function spawn(s) {
  const top = s.layers[s.layers.length - 1];
  const fromLeft = s.layers.length % 2 === 1;
  s.cur = { x: fromLeft ? -top.w * 0.6 : W - top.w * 0.4, w: top.w, dir: fromLeft ? 1 : -1, speed: speedAt(s.layers.length - 1, s.speed) };
}

// Slide the block; it bounces between the two sides of the screen.
export function step(s, dt) {
  if (s.over) return;
  const c = s.cur;
  c.x += c.dir * c.speed * dt;
  const lo = -c.w * 0.6;
  const hi = W - c.w * 0.4;
  if (c.x < lo) {
    c.x = lo + (lo - c.x);
    c.dir = 1;
  } else if (c.x > hi) {
    c.x = hi - (c.x - hi);
    c.dir = -1;
  }
}

// Drop the block. Returns what happened: { miss } | { perfect, cut: { x, w } | null, layer }.
export function drop(s) {
  if (s.over) return null;
  const c = s.cur;
  const top = s.layers[s.layers.length - 1];
  const left = Math.max(c.x, top.x);
  const right = Math.min(c.x + c.w, top.x + top.w);
  if (right - left <= 0) {
    s.over = true;
    s.combo = 0;
    return { miss: true, fall: { x: c.x, w: c.w } };
  }
  let layer;
  let cut = null;
  const perfect = Math.abs(c.x - top.x) <= PERFECT;
  if (perfect) {
    s.combo++;
    s.perfects++;
    let w = top.w;
    let x = top.x;
    // Three perfect drops in a row win some width back.
    if (s.combo >= 3 && s.combo % 3 === 0 && w < s.width) {
      const grow = Math.min(REGROW, s.width - w);
      w += grow;
      x = Math.max(0, Math.min(W - w, x - grow / 2));
    }
    layer = { x, w };
  } else {
    s.combo = 0;
    layer = { x: left, w: right - left };
    cut = c.x < top.x ? { x: c.x, w: top.x - c.x } : { x: right, w: c.x + c.w - right };
  }
  s.layers.push(layer);
  s.score++;
  spawn(s);
  return { perfect, cut, layer, grew: perfect && s.combo >= 3 && s.combo % 3 === 0 };
}

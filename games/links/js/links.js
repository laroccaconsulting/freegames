// Little Links: mini golf. Top-down holes with walls, bumpers, sand,
// water, slopes and spinning windmill bars. Pure (no DOM).
//
// A hole is data (see HOLES). The ball rolls with friction, bounces off
// walls and bumpers, slows in sand, gets pushed by slopes; water costs a
// stroke and puts the ball back where it was hit from. It drops if it
// crosses the cup slowly enough.

export const W = 360;
export const H = 600;
export const BALL_R = 6;
export const CUP_R = 10;
export const MAX_SPEED = 950; // px per second at full power

const rect = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];

// shape: the fairway outline (its edges are walls). blocks: solid
// polygons inside. sand, water: polygons. slopes: { poly, ax, ay } (a push
// in px/s²). bumpers: { x, y, r }. spinners: { x, y, len, speed } (rad/s).
export const HOLES = [
  { name: 'First Tee', par: 2, tee: [180, 490], cup: [180, 130], shape: rect(90, 70, 270, 550) },
  {
    name: 'Dogleg',
    par: 3,
    tee: [110, 500],
    cup: [250, 125],
    shape: [[60, 70], [300, 70], [300, 300], [165, 300], [165, 550], [60, 550]],
  },
  {
    name: 'Pinball',
    par: 2,
    tee: [180, 510],
    cup: [180, 105],
    shape: rect(60, 60, 300, 560),
    bumpers: [{ x: 180, y: 310, r: 22 }, { x: 115, y: 225, r: 15 }, { x: 245, y: 225, r: 15 }, { x: 180, y: 175, r: 12 }],
  },
  {
    name: 'The Trap',
    par: 3,
    tee: [110, 505],
    cup: [115, 105],
    shape: rect(60, 60, 300, 560),
    blocks: [rect(60, 290, 225, 312)],
    sand: [rect(60, 150, 300, 192)],
  },
  {
    name: 'Windmill',
    par: 3,
    tee: [180, 510],
    cup: [180, 110],
    shape: rect(100, 60, 260, 560),
    blocks: [rect(100, 285, 158, 315), rect(202, 285, 260, 315)],
    spinners: [{ x: 180, y: 300, len: 62, speed: 1.5 }],
  },
  {
    name: 'Uphill',
    par: 2,
    tee: [180, 505],
    cup: [180, 125],
    shape: rect(60, 60, 300, 560),
    slopes: [{ poly: rect(60, 240, 300, 390), ax: 0, ay: 300 }],
  },
  {
    name: 'Water Hazard',
    par: 3,
    tee: [120, 505],
    cup: [115, 115],
    shape: rect(60, 60, 300, 560),
    water: [rect(60, 255, 238, 345)],
  },
  {
    name: 'Zigzag',
    par: 3,
    tee: [95, 525],
    cup: [250, 115],
    shape: rect(60, 60, 300, 560),
    blocks: [rect(135, 440, 300, 462), rect(60, 320, 225, 342), rect(135, 200, 300, 222)],
  },
  {
    name: 'Bank Shot',
    par: 2,
    tee: [180, 515],
    cup: [180, 110],
    shape: [[110, 60], [250, 60], [310, 140], [310, 480], [250, 560], [110, 560], [50, 480], [50, 140]],
    blocks: [rect(150, 210, 210, 400)],
  },
  {
    name: 'The Island',
    par: 3,
    tee: [180, 510],
    cup: [180, 115],
    shape: rect(50, 60, 310, 560),
    water: [rect(50, 190, 160, 270), rect(200, 190, 310, 270)],
    sand: [rect(160, 170, 200, 190)],
  },
  {
    name: 'Twin Mills',
    par: 3,
    tee: [180, 525],
    cup: [180, 100],
    shape: rect(115, 60, 245, 565),
    spinners: [{ x: 180, y: 415, len: 58, speed: 2 }, { x: 180, y: 240, len: 58, speed: -2.5 }],
  },
  {
    name: 'Grand Finale',
    par: 3,
    tee: [105, 520],
    cup: [255, 410],
    shape: [[60, 560], [150, 560], [150, 150], [210, 150], [210, 450], [300, 450], [300, 60], [60, 60]],
    bumpers: [{ x: 255, y: 105, r: 14 }],
    sand: [rect(210, 255, 300, 300)],
    slopes: [{ poly: rect(150, 60, 210, 150), ax: 0, ay: -160 }],
  },
];

export const coursePar = (holes = HOLES) => holes.reduce((n, h) => n + h.par, 0);

// ---------- Geometry ----------

export function inPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const edges = (poly) => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);

// Every fixed wall of a hole as segments [[x1, y1], [x2, y2]].
export function wallsOf(hole) {
  if (hole._walls) return hole._walls;
  const out = [...edges(hole.shape)];
  for (const b of hole.blocks || []) out.push(...edges(b));
  Object.defineProperty(hole, '_walls', { value: out, enumerable: false });
  return out;
}

// A spinner's two arms at time t, as one segment through its centre.
export function spinnerAt(sp, t) {
  const a = sp.speed * t;
  const dx = Math.cos(a) * sp.len;
  const dy = Math.sin(a) * sp.len;
  return [[sp.x - dx, sp.y - dy], [sp.x + dx, sp.y + dy]];
}

function closest(seg, x, y) {
  const [[ax, ay], [bx, by]] = seg;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
  return [ax + dx * t, ay + dy * t];
}

export const surfaceAt = (hole, x, y) => {
  for (const w of hole.water || []) if (inPoly(w, x, y)) return 'water';
  for (const s of hole.sand || []) if (inPoly(s, x, y)) return 'sand';
  return 'grass';
};

// ---------- The ball ----------

export function newBall(hole) {
  return { x: hole.tee[0], y: hole.tee[1], vx: 0, vy: 0, from: [...hole.tee], strokes: 0, sunk: false, moving: false, t: 0, events: [] };
}

export function putt(b, angle, power) {
  if (b.moving || b.sunk) return false;
  const p = Math.max(0.03, Math.min(1, power));
  b.vx = Math.cos(angle) * p * MAX_SPEED;
  b.vy = Math.sin(angle) * p * MAX_SPEED;
  b.from = [b.x, b.y];
  b.strokes++;
  b.moving = true;
  b.events.push({ type: 'putt', power: p });
  return true;
}

const SUB = 1 / 240;

// Advance by dt seconds (time keeps running for the spinners even when
// the ball is still).
export function step(b, hole, dt) {
  let left = dt;
  while (left > 1e-9) {
    const h = Math.min(SUB, left);
    left -= h;
    b.t += h;
    if (b.moving && !b.sunk) sub(b, hole, h);
  }
}

function sub(b, hole, h) {
  const surface = surfaceAt(hole, b.x, b.y);
  if (surface === 'water') {
    b.events.push({ type: 'water', x: b.x, y: b.y });
    b.strokes++;
    b.x = b.from[0];
    b.y = b.from[1];
    b.vx = b.vy = 0;
    b.moving = false;
    return;
  }
  // Slopes push; grass and sand slow.
  for (const s of hole.slopes || []) {
    if (inPoly(s.poly, b.x, b.y)) {
      b.vx += s.ax * h;
      b.vy += s.ay * h;
    }
  }
  const speed = Math.hypot(b.vx, b.vy);
  const [k, roll] = surface === 'sand' ? [4.2, 160] : [0.9, 32];
  const after = Math.max(0, speed * (1 - k * h) - roll * h);
  if (speed > 0) {
    b.vx *= after / speed;
    b.vy *= after / speed;
  }
  b.x += b.vx * h;
  b.y += b.vy * h;
  // The cup: drops if slow enough; a little pull at the rim.
  const cdx = hole.cup[0] - b.x;
  const cdy = hole.cup[1] - b.y;
  const cd = Math.hypot(cdx, cdy);
  const sp = Math.hypot(b.vx, b.vy);
  if (cd < CUP_R - 2 && sp < 320) {
    b.sunk = true;
    b.moving = false;
    b.x = hole.cup[0];
    b.y = hole.cup[1];
    b.vx = b.vy = 0;
    b.events.push({ type: 'sunk', strokes: b.strokes });
    return;
  }
  if (cd < CUP_R + 3 && sp < 140) {
    b.vx += (cdx / cd) * 900 * h;
    b.vy += (cdy / cd) * 900 * h;
  }
  // Walls.
  for (const seg of wallsOf(hole)) bounce(b, seg, 0.72, 0, 0);
  // Spinners: a moving wall; the arm's own speed is added at the contact.
  for (const spn of hole.spinners || []) {
    const seg = spinnerAt(spn, b.t);
    const [px, py] = closest(seg, b.x, b.y);
    const rx = px - spn.x;
    const ry = py - spn.y;
    bounce(b, seg, 0.6, -spn.speed * ry, spn.speed * rx, 'spinner');
  }
  // Bumpers.
  for (const bp of hole.bumpers || []) {
    const dx = b.x - bp.x;
    const dy = b.y - bp.y;
    const d = Math.hypot(dx, dy);
    if (d < bp.r + BALL_R && d > 0) {
      const nx = dx / d;
      const ny = dy / d;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const out = Math.max(-vn * 1.15, 160);
        b.vx += (out - vn) * nx;
        b.vy += (out - vn) * ny;
        b.events.push({ type: 'bumper', x: bp.x, y: bp.y });
      }
      b.x = bp.x + nx * (bp.r + BALL_R);
      b.y = bp.y + ny * (bp.r + BALL_R);
    }
  }
  // Stop when slow for a moment (a ball held against a wall by a slope
  // stops too).
  if (Math.hypot(b.vx, b.vy) < 6) {
    b.slow = (b.slow || 0) + h;
    const onSlope = (hole.slopes || []).some((s) => inPoly(s.poly, b.x, b.y));
    if (!onSlope || b.slow > 0.4) {
      b.vx = b.vy = 0;
      b.moving = false;
      b.slow = 0;
      b.events.push({ type: 'stop' });
    }
  } else b.slow = 0;
}

function bounce(b, seg, rest, wvx, wvy, kind = 'wall') {
  const [px, py] = closest(seg, b.x, b.y);
  const dx = b.x - px;
  const dy = b.y - py;
  const d = Math.hypot(dx, dy);
  if (d >= BALL_R || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  // Velocity relative to the wall.
  const rvx = b.vx - wvx;
  const rvy = b.vy - wvy;
  const vn = rvx * nx + rvy * ny;
  b.x = px + nx * BALL_R;
  b.y = py + ny * BALL_R;
  if (vn >= 0) return;
  const nvx = rvx - (1 + rest) * vn * nx;
  const nvy = rvy - (1 + rest) * vn * ny;
  b.vx = nvx + wvx;
  b.vy = nvy + wvy;
  if (-vn > 60) b.events.push({ type: kind, speed: -vn });
}

// Play one shot to the end (for tests and hints). Returns the ball after.
export function simulate(hole, from, angle, power, t0 = 0, maxT = 12) {
  const b = newBall(hole);
  b.x = from[0];
  b.y = from[1];
  b.t = t0;
  putt(b, angle, power);
  let t = 0;
  while (b.moving && t < maxT) {
    step(b, hole, 1 / 60);
    t += 1 / 60;
  }
  b.events.length = 0;
  return b;
}

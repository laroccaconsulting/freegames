// Flipside: a pinball table. Pure (no DOM).
//
// One table: two flippers, slingshots above them, three pop bumpers, three
// top lanes, a bank of three drop targets, a saucer that locks balls, and
// an orbit up the right side. Missions run one after another; the last
// one starts multiball. Positions are in table pixels (W×H), time in
// seconds; step() is deterministic.

export const W = 360;
export const H = 640;
export const BALL_R = 8;
export const GRAVITY = 1000;
const SUB = 1 / 600;

const FLIP_LEN = 52;
const FLIP_R = 7;
const FLIP_REST = 0.5; // radians below level
const FLIP_UP = -0.52;
const FLIP_SPEED = 30; // radians a second
export const FLIPPERS = {
  L: { x: 100, y: 556, side: 1 },
  R: { x: 232, y: 556, side: -1 },
};

// The rim: an arch over the top, then straight sides.
const ARCH = { cx: 180, cy: 150, rx: 170, ry: 140 };
function archPoints() {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI + (Math.PI * i) / 24;
    pts.push([ARCH.cx + Math.cos(a) * ARCH.rx, ARCH.cy + Math.sin(a) * ARCH.ry]);
  }
  return pts;
}

const seg = (x1, y1, x2, y2, extra = {}) => ({ a: [x1, y1], b: [x2, y2], ...extra });

function makeWalls() {
  const out = [];
  const arch = archPoints();
  out.push(seg(10, 660, 10, 150));
  for (let i = 0; i + 1 < arch.length; i++) out.push(seg(...arch[i], ...arch[i + 1]));
  out.push(seg(350, 150, 350, 660));
  // The plunger lane and its one-way gate at the top.
  out.push(seg(322, 660, 322, 200));
  // (Slanted, so a ball that lands on it rolls back into play.)
  out.push(seg(322, 200, 350, 174, { oneway: true }));
  out.push(seg(322, 612, 350, 612, { floor: true }));
  // Guides down to the flippers.
  // (Their lines run tangent to the top of each flipper's pivot, so no
  // pocket forms where they meet.)
  out.push(seg(10, 461, 105, 551));
  out.push(seg(322, 461, 227, 551));
  // Slingshots: the slanted faces kick.
  out.push(seg(40, 395, 40, 450), seg(40, 450, 80, 488), seg(40, 395, 80, 488, { kick: 'sling' }));
  out.push(seg(292, 395, 292, 450), seg(292, 450, 252, 488), seg(292, 395, 252, 488, { kick: 'sling' }));
  // Top lane posts.
  for (const x of [125, 165, 205, 245]) out.push(seg(x, 60, x, 96, { post: true }));
  // The orbit's inner wall.
  out.push(seg(280, 250, 280, 375));
  return out;
}
export const WALLS = makeWalls();
export const BUMPERS = [
  { x: 115, y: 215, r: 19 },
  { x: 215, y: 215, r: 19 },
  { x: 165, y: 290, r: 19 },
];
export const TARGETS = [280, 310, 340].map((y) => seg(26, y - 12, 26, y + 12));
export const LANES = [145, 185, 225];
export const SAUCER = { x: 70, y: 160, r: 12 };
export const PLUNGER = { x: 336, y: 612 - BALL_R };

export const MISSIONS = [
  { id: 'bumpers', name: 'Pop the bumpers', goal: 15 },
  { id: 'lanes', name: 'Light the top lanes', goal: 3 },
  { id: 'targets', name: 'Drop the targets', goal: 3 },
  { id: 'orbit', name: 'Shoot the orbit', goal: 3 },
  { id: 'lock', name: 'Lock two balls', goal: 2 },
];

export const SCORE = { bumper: 100, sling: 10, lane: 500, lanesAll: 2500, target: 250, targetsAll: 2000, saucer: 1000, orbit: 750, mission: 5000 };
const BALL_SAVE = 6;

// ---------- Geometry ----------

function closest(s, x, y) {
  const [ax, ay] = s.a;
  const [bx, by] = s.b;
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2));
  return [ax + dx * t, ay + dy * t, t];
}

export function flipperEnds(s, side) {
  const f = FLIPPERS[side];
  const a = s.flippers[side].a;
  return [
    [f.x, f.y],
    [f.x + Math.cos(a) * FLIP_LEN * f.side, f.y + Math.sin(a) * FLIP_LEN],
  ];
}

// ---------- A game ----------

const newBall = () => ({ x: PLUNGER.x, y: PLUNGER.y, vx: 0, vy: 0, held: 0, inLane: true });

export function newTable(opts = {}) {
  return {
    balls: [newBall()],
    ballsLeft: (opts.balls ?? 3) - 1, // still to come after this one
    ballNo: 1,
    score: 0,
    mult: 1,
    bonus: 0,
    lanes: [false, false, false],
    targets: [false, false, false],
    mission: opts.mission ?? 0,
    progress: 0,
    missionsDone: 0,
    locked: 0,
    flippers: { L: { a: FLIP_REST, up: false }, R: { a: FLIP_REST, up: false } },
    saveT: 0,
    launched: false,
    orbitT: 0,
    t: 0,
    over: false,
    events: [],
    counts: { bumper: 0, orbit: 0, saucer: 0, targetsAll: 0, lanesAll: 0, flips: 0 },
  };
}

export const inLane = (s) => s.balls.some((b) => b.inLane);
export const missionOf = (s) => MISSIONS[s.mission % MISSIONS.length];

export function setFlipper(s, side, up) {
  if (s.over) return;
  if (up && !s.flippers[side].up) s.counts.flips++;
  s.flippers[side].up = up;
}

// Let the plunger go with power 0..1.
export function launch(s, power) {
  const b = s.balls.find((q) => q.inLane && q.y >= PLUNGER.y - 1);
  if (!b || s.over) return false;
  const p = Math.max(0, Math.min(1, power));
  b.vy = -(1050 + 650 * p);
  b.vx = 0;
  if (!s.launched) {
    s.launched = true;
    s.saveT = BALL_SAVE;
  }
  s.events.push({ type: 'launch', power: p });
  return true;
}

function add(s, what, x, y) {
  const pts = SCORE[what] * s.mult;
  s.score += pts;
  s.bonus += Math.round(SCORE[what] / 10);
  s.events.push({ type: what, x, y, points: pts });
}

function advance(s, id, n = 1) {
  const m = missionOf(s);
  if (m.id !== id) return;
  s.progress = id === 'lanes' ? n : s.progress + n;
  if (s.progress < m.goal) return;
  const pts = SCORE.mission * (s.missionsDone + 1);
  s.score += pts;
  s.missionsDone++;
  s.events.push({ type: 'mission', name: m.name, points: pts });
  s.mission++;
  s.progress = id === 'lanes' ? 0 : 0;
  if (id === 'lock') multiball(s);
  if (missionOf(s).id === 'lanes') s.progress = s.lanes.filter(Boolean).length;
}

function multiball(s) {
  for (const b of s.balls) if (b.held) b.held = 0.01;
  s.balls.push(newBall());
  const nb = s.balls[s.balls.length - 1];
  nb.vy = -1500;
  s.saveT = Math.max(s.saveT, 8);
  s.events.push({ type: 'multiball' });
}

export function step(s, dt) {
  if (s.over) return;
  let left = dt;
  while (left > 1e-9) {
    const h = Math.min(SUB, left);
    left -= h;
    sub(s, h);
    if (s.over) return;
  }
}

function moveFlippers(s, h) {
  const out = {};
  for (const side of ['L', 'R']) {
    const f = s.flippers[side];
    const old = flipperEnds(s, side);
    const target = f.up ? FLIP_UP : FLIP_REST;
    const da = Math.max(-FLIP_SPEED * h, Math.min(FLIP_SPEED * h, target - f.a));
    f.a += da;
    const now = flipperEnds(s, side);
    out[side] = { a: now[0], b: now[1], tipV: [(now[1][0] - old[1][0]) / h, (now[1][1] - old[1][1]) / h] };
  }
  return out;
}

function bounce(b, s, wall, rest, wv = [0, 0], radius = 0) {
  const [px, py, t] = closest(wall, b.x, b.y);
  const dx = b.x - px;
  const dy = b.y - py;
  const d = Math.hypot(dx, dy);
  const reach = BALL_R + radius;
  if (d >= reach || d === 0) return null;
  const nx = dx / d;
  const ny = dy / d;
  const cvx = wv[0] * t;
  const cvy = wv[1] * t;
  const rvx = b.vx - cvx;
  const rvy = b.vy - cvy;
  const vn = rvx * nx + rvy * ny;
  b.x = px + nx * reach;
  b.y = py + ny * reach;
  if (vn >= 0) return null;
  b.vx = rvx - (1 + rest) * vn * nx + cvx;
  b.vy = rvy - (1 + rest) * vn * ny + cvy;
  return { nx, ny, speed: -vn };
}

function sub(s, h) {
  s.t += h;
  if (s.saveT > 0) s.saveT -= h;
  if (s.orbitT > 0) s.orbitT -= h;
  const flips = moveFlippers(s, h);
  for (const b of s.balls) {
    if (b.gone) continue;
    if (b.held > 0) {
      b.held -= h;
      if (b.held <= 0) {
        // The saucer spits the ball out toward the middle.
        b.held = 0;
        b.vx = 330;
        b.vy = 40;
        b.x = SAUCER.x + 16;
        b.y = SAUCER.y + 4;
        b.free = 0.8; // the saucer can't catch it again straight away
        s.events.push({ type: 'eject' });
      }
      continue;
    }
    if (b.free > 0) b.free -= h;
    b.vy += GRAVITY * h;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 2400) {
      b.vx *= 2400 / sp;
      b.vy *= 2400 / sp;
    }
    const py = b.y;
    b.x += b.vx * h;
    b.y += b.vy * h;
    if (b.inLane && b.y < 174 - BALL_R) b.inLane = false;
    // Walls, slings and posts.
    for (const w of WALLS) {
      if (w.oneway) {
        const lineY = w.a[1] + ((b.x - w.a[0]) * (w.b[1] - w.a[1])) / (w.b[0] - w.a[0]);
        if (b.y > lineY || b.vy < 0) continue;
      }
      if (w.floor && !b.inLane) continue;
      const hit = bounce(b, s, w, w.kick ? 0.4 : 0.45);
      if (!hit) continue;
      if (w.kick === 'sling' && hit.speed > 60) {
        b.vx += hit.nx * 420;
        b.vy += hit.ny * 420;
        add(s, 'sling', b.x, b.y);
      } else if (hit.speed > 140 && !w.floor) s.events.push({ type: 'wall', speed: hit.speed });
    }
    // Drop targets.
    TARGETS.forEach((t, i) => {
      if (s.targets[i]) return;
      const hit = bounce(b, s, t, 0.5);
      if (!hit) return;
      s.targets[i] = true;
      add(s, 'target', b.x, b.y);
      if (s.targets.every(Boolean)) {
        s.counts.targetsAll++;
        add(s, 'targetsAll', 40, 310);
        s.targets = [false, false, false];
      }
      advance(s, 'targets', 1);
    });
    // Bumpers.
    for (const bp of BUMPERS) {
      const dx = b.x - bp.x;
      const dy = b.y - bp.y;
      const d = Math.hypot(dx, dy);
      if (d >= bp.r + BALL_R || d === 0) continue;
      const nx = dx / d;
      const ny = dy / d;
      const vn = b.vx * nx + b.vy * ny;
      b.x = bp.x + nx * (bp.r + BALL_R);
      b.y = bp.y + ny * (bp.r + BALL_R);
      if (vn < 0) {
        const out = Math.max(-vn * 0.9, 420);
        b.vx += (out - vn) * nx;
        b.vy += (out - vn) * ny;
        s.counts.bumper++;
        add(s, 'bumper', bp.x, bp.y);
        advance(s, 'bumpers');
      }
    }
    // Flippers.
    for (const side of ['L', 'R']) {
      const f = flips[side];
      const hit = bounce(b, s, f, 0.3, f.tipV, FLIP_R);
      if (hit && hit.speed > 200) s.events.push({ type: 'flip-hit', side, speed: hit.speed });
    }
    // Sensors: top lanes (crossing downward or upward), orbit, saucer.
    if ((py - 78) * (b.y - 78) <= 0) {
      LANES.forEach((x, i) => {
        if (Math.abs(b.x - x) > 14 || s.lanes[i]) return;
        s.lanes[i] = true;
        add(s, 'lane', x, 78);
        if (s.lanes.every(Boolean)) {
          s.counts.lanesAll++;
          add(s, 'lanesAll', 185, 78);
          s.lanes = [false, false, false];
          s.mult = Math.min(5, s.mult + 1);
          s.events.push({ type: 'mult', mult: s.mult });
          advance(s, 'lanes', 3);
        } else advance(s, 'lanes', s.lanes.filter(Boolean).length);
      });
    }
    if (b.x > 280 && b.x < 322 && py > 330 && b.y <= 330 && b.vy < 0) {
      s.counts.orbit++;
      add(s, 'orbit', 301, 330);
      if (s.orbitT > 0) add(s, 'orbit', 301, 330);
      s.orbitT = 3;
      advance(s, 'orbit');
    }
    if (!(b.free > 0) && Math.hypot(b.x - SAUCER.x, b.y - SAUCER.y) < SAUCER.r && Math.hypot(b.vx, b.vy) < 900) {
      b.held = 1.2;
      b.x = SAUCER.x;
      b.y = SAUCER.y;
      b.vx = b.vy = 0;
      s.counts.saucer++;
      add(s, 'saucer', SAUCER.x, SAUCER.y);
      if (missionOf(s).id === 'lock') {
        s.locked++;
        advance(s, 'lock');
      }
    }
    // Drained.
    if (b.y > H + 20) {
      b.gone = true;
      if (s.saveT > 0 && s.balls.filter((q) => !q.gone).length === 0) {
        s.balls = [newBall()];
        s.events.push({ type: 'save' });
        return;
      }
      s.events.push({ type: 'drain' });
    }
  }
  s.balls = s.balls.filter((b) => !b.gone);
  if (!s.balls.length) endBall(s);
}

function endBall(s) {
  const bonus = s.bonus * s.mult;
  s.score += bonus;
  s.events.push({ type: 'ball-over', bonus, mult: s.mult });
  s.bonus = 0;
  s.mult = 1;
  if (s.ballsLeft <= 0) {
    s.over = true;
    s.events.push({ type: 'over', score: s.score });
    return;
  }
  s.ballsLeft--;
  s.ballNo++;
  s.balls = [newBall()];
  s.launched = false;
  s.flippers.L.up = s.flippers.R.up = false;
}

// A simple player for tests and the attract mode: flip when a ball comes
// down onto a flipper, and launch with a little less than full power.
export function autoplay(s, random = Math.random) {
  if (inLane(s) && s.balls.some((b) => b.inLane && Math.abs(b.vy) < 60 && b.y >= PLUNGER.y - 1)) launch(s, 0.6 + random() * 0.4);
  for (const side of ['L', 'R']) {
    const f = FLIPPERS[side];
    const near = s.balls.some((b) => !b.inLane && !b.held && b.y > 500 && b.y < 590 && b.vy > 30 && (side === 'L' ? b.x < 168 && b.x > 70 : b.x >= 164 && b.x < 262));
    setFlipper(s, side, near && random() < 0.97);
    void f;
  }
}

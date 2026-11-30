// The title scene, painted. One night over the whole journey: a starry sky
// with a band of the galaxy, a haloed moon behind thin cloud, four ranges of
// hills fading into the mist, the Clockwork Foundry smoking on the far ridge,
// the Lantern Library's dome lit in the middle distance, the Vale's tower on
// the near hill, and a lantern-lit road winding up through all three.
//
// Painted in code on a canvas (no images), so it ships for nothing and works
// offline. The still picture is painted once per size; a light loop on top
// twinkles stars, flickers windows, puffs smoke and (at Christmas) snows and
// lights the tree. Seasons change the palette, not the scene.

const TAU = Math.PI * 2;

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

// Smooth 1D and 2D value noise, summed in octaves.
function noise1(seed) {
  const r = rng(seed);
  const v = Array.from({ length: 512 }, r);
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const t = f * f * (3 - 2 * f);
    return v[i & 511] * (1 - t) + v[(i + 1) & 511] * t;
  };
}
function fbm1(seed, oct = 5) {
  const ns = Array.from({ length: oct }, (_, k) => noise1(seed + k * 97));
  return (x) => {
    let a = 0;
    let amp = 0.5;
    let f = 1;
    for (const n of ns) {
      a += n(x * f) * amp;
      amp *= 0.5;
      f *= 2.03;
    }
    return a;
  };
}
function noise2(seed) {
  const r = rng(seed);
  const v = Array.from({ length: 64 * 64 }, r);
  const at = (x, y) => v[(y & 63) * 64 + (x & 63)];
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const tx = fx * fx * (3 - 2 * fx);
    const ty = fy * fy * (3 - 2 * fy);
    const a = at(xi, yi) * (1 - tx) + at(xi + 1, yi) * tx;
    const b = at(xi, yi + 1) * (1 - tx) + at(xi + 1, yi + 1) * tx;
    return a * (1 - ty) + b * ty;
  };
}
function fbm2(seed, oct = 5) {
  const ns = Array.from({ length: oct }, (_, k) => noise2(seed + k * 131));
  return (x, y) => {
    let a = 0;
    let amp = 0.5;
    let f = 1;
    for (const n of ns) {
      a += n(x * f, y * f) * amp;
      amp *= 0.5;
      f *= 2.01;
    }
    return a;
  };
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// Palettes per look. sky: top → horizon; hills: far → near; light: moonlight.
const LOOKS = {
  night: {
    sky: ['#04061a', '#0b1236', '#24204e', '#5a2f52', '#a2574f'],
    hills: ['#3b2a52', '#2a1d40', '#1a1229', '#0c0812'],
    mist: '#7d6a9a',
    light: '#ffe6b0',
    lamp: '#ffc768',
    galaxy: ['#8d7bd6', '#e8a6c4'],
  },
  hallows: {
    sky: ['#06030f', '#160a2c', '#341448', '#7a2a3e', '#d0662e'],
    hills: ['#3c1c46', '#2a1236', '#190a22', '#0b0510'],
    mist: '#8a5a78',
    light: '#ffcf8a',
    lamp: '#ff9c3a',
    galaxy: ['#9d5ad6', '#ff9a6a'],
  },
  light: {
    sky: ['#0a1430', '#173064', '#3a4f8a', '#8a6c9a', '#e39a72'],
    hills: ['#4a4a7a', '#33355e', '#22223f', '#120f1e'],
    mist: '#a59cc4',
    light: '#fff1c8',
    lamp: '#ffcf7a',
    galaxy: ['#9fb2ff', '#ffc2d6'],
  },
  christmas: {
    sky: ['#020617', '#071a35', '#123257', '#2c4c74', '#6f7fa6'],
    hills: ['#344a6e', '#22344f', '#142235', '#081019'],
    mist: '#9fb4d4',
    light: '#eef4ff',
    lamp: '#ffd27a',
    galaxy: ['#7fb4ff', '#b8f0e0'],
    snow: true,
  },
};

function lookOf() {
  const root = document.documentElement;
  if (root.dataset.season === 'christmas') return LOOKS.christmas;
  if (root.dataset.theme === 'hallows') return LOOKS.hallows;
  if (root.dataset.theme === 'light') return LOOKS.light;
  return LOOKS.night;
}

// ---------- the still picture ----------

function paintSky(ctx, w, h, L) {
  const g = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  L.sky.forEach((c, i) => g.addColorStop(i / (L.sky.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

// Galaxy band and cloud wisps: fbm painted on a small canvas, scaled up soft.
function paintClouds(ctx, w, h, L, moon) {
  const cw = 160;
  const ch = Math.round((cw * h) / w);
  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const o = off.getContext('2d');
  const img = o.createImageData(cw, ch);
  const n = fbm2(7, 5);
  const m = fbm2(19, 4);
  const g0 = hex(L.galaxy[0]);
  const g1 = hex(L.galaxy[1]);
  const lc = hex(L.light);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const u = x / cw;
      const v = y / ch;
      // A diagonal band across the upper sky.
      const d = Math.abs(v - (0.62 - u * 0.5));
      const band = Math.max(0, 1 - d / 0.2);
      const k = n(u * 7, v * 7);
      const gal = band * band * Math.max(0, k - 0.32) * 1.9;
      // Thin stretched clouds, lit near the moon.
      const c = m(u * 4, v * 11);
      const cloud = Math.max(0, c - 0.53) * 3.2 * Math.max(0, 1 - v * 1.25);
      const md = Math.hypot((u - moon.x / w) * (w / h), v - moon.y / h);
      const lit = Math.max(0, 1 - md / 0.45);
      const col = mix(mix(g0, g1, k), lc, lit * 0.9);
      const a = Math.min(1, gal * 0.55 + cloud * (0.25 + lit * 0.75));
      const i = (y * cw + x) * 4;
      img.data[i] = col[0];
      img.data[i + 1] = col[1];
      img.data[i + 2] = col[2];
      img.data[i + 3] = Math.round(a * 255);
    }
  }
  o.putImageData(img, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(off, 0, 0, w, h);
  ctx.restore();
}

function glow(ctx, x, y, r, color, a) {
  const c = hex(color);
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(c, a));
  g.addColorStop(0.35, rgba(c, a * 0.35));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function makeStars(w, h) {
  const r = rng(23);
  const stars = [];
  const count = Math.round((w * h) / 520);
  for (let i = 0; i < count; i++) {
    const size = 0.25 + r() ** 7 * 2;
    stars.push({
      x: r() * w,
      y: r() ** 1.35 * h * 0.62,
      size,
      tint: r(),
      phase: r() * TAU,
      speed: 0.6 + r() * 1.8,
      twinkle: r() < 0.3,
    });
  }
  return stars;
}

function drawStar(ctx, s, a) {
  const col = s.tint < 0.2 ? '#bcd2ff' : s.tint > 0.85 ? '#ffe2b8' : '#fff8ec';
  ctx.globalAlpha = a;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.size, 0, TAU);
  ctx.fill();
  if (s.size > 1.1) {
    glow(ctx, s.x, s.y, s.size * 5, col, 0.3 * a);
  }
  if (s.size > 1.7) {
    // A four-point glint on the brightest.
    ctx.strokeStyle = col;
    ctx.lineWidth = 0.6;
    ctx.globalAlpha = a * 0.55;
    const l = s.size * 4.5;
    ctx.beginPath();
    ctx.moveTo(s.x - l, s.y);
    ctx.lineTo(s.x + l, s.y);
    ctx.moveTo(s.x, s.y - l);
    ctx.lineTo(s.x, s.y + l);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function paintMoon(ctx, moon, L) {
  const { x, y, r } = moon;
  glow(ctx, x, y, r * 9, L.light, 0.22);
  glow(ctx, x, y, r * 3.2, L.light, 0.35);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#fffdf3');
  g.addColorStop(0.65, mix(hex('#fff4d6'), hex(L.light), 0.4).reduce((s, v, i) => s + v.toString(16).padStart(2, '0'), '#'));
  g.addColorStop(1, '#d8c6a0');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  // Maria: soft grey patches clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.clip();
  const rr = rng(5);
  for (let i = 0; i < 9; i++) {
    const px = x + (rr() - 0.45) * r * 1.3;
    const py = y + (rr() - 0.5) * r * 1.3;
    const pr = r * (0.12 + rr() * 0.28);
    const pg = ctx.createRadialGradient(px, py, 0, px, py, pr);
    pg.addColorStop(0, 'rgba(150,135,115,0.32)');
    pg.addColorStop(1, 'rgba(150,135,115,0)');
    ctx.fillStyle = pg;
    ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }
  // Limb shading.
  const limb = ctx.createRadialGradient(x, y, r * 0.6, x, y, r);
  limb.addColorStop(0, 'rgba(120,100,80,0)');
  limb.addColorStop(1, 'rgba(120,100,80,0.28)');
  ctx.fillStyle = limb;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

// A ridge from fbm: returns points [x, y] every few pixels.
function ridge(w, seed, base, amp, scale) {
  const f = fbm1(seed);
  const pts = [];
  for (let x = -4; x <= w + 4; x += 3) pts.push([x, base - (f(x / scale) - 0.5) * 2 * amp]);
  return pts;
}

function fillRidge(ctx, pts, h, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], h + 2);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(pts[pts.length - 1][0], h + 2);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// Moonlit rim along a ridge: brighter on slopes facing the moon.
function rimRidge(ctx, pts, moon, L, strength) {
  const lc = hex(L.light);
  ctx.lineWidth = 1.2;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const slope = (y1 - y0) / (x1 - x0);
    const facing = x1 < moon.x ? -slope : slope; // rising towards the moon
    const near = Math.max(0, 1 - Math.abs(x1 - moon.x) / (moon.x + 60));
    const a = Math.max(0, Math.min(1, 0.15 + facing * 0.9)) * (0.35 + near * 0.65) * strength;
    if (a < 0.02) continue;
    ctx.strokeStyle = rgba(lc, a);
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 0.4);
    ctx.lineTo(x1, y1 + 0.4);
    ctx.stroke();
  }
}

// Snow on a ridge: a pale cap below the line that thins out on steep parts.
function snowRidge(ctx, pts, h, depth, color) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], h + 2);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(pts[pts.length - 1][0], h + 2);
  ctx.closePath();
  ctx.clip();
  const f = fbm1(depth * 13 + 3);
  const patch = fbm1(depth * 7 + 11);
  const top = Math.min(...pts.map((p) => p[1]));
  const low = Math.max(...pts.map((p) => p[1]));
  // Snow lies deepest on the high ground and thins to nothing in patches.
  const depthAt = (x, y) => {
    const high = 1 - (y - top) / Math.max(1, low - top);
    const p = Math.max(0, (patch(x / 22) - 0.3) * 2.4);
    return depth * Math.min(1, p) * (0.3 + f(x / 26) * 0.8) * (0.35 + high * 0.9);
  };
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - 0.5) : ctx.moveTo(x, y - 0.5)));
  for (let i = pts.length - 1; i >= 0; i--) {
    const [x, y] = pts[i];
    ctx.lineTo(x, y + depthAt(x, y));
  }
  ctx.closePath();
  const c = hex(color);
  const g = ctx.createLinearGradient(0, top, 0, low + depth);
  g.addColorStop(0, rgba(c, 0.95));
  g.addColorStop(1, rgba(c, 0.35));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

function mistBand(ctx, w, y, hgt, color, a) {
  const c = hex(color);
  const g = ctx.createLinearGradient(0, y - hgt / 2, 0, y + hgt / 2);
  g.addColorStop(0, rgba(c, 0));
  g.addColorStop(0.5, rgba(c, a));
  g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, y - hgt / 2, w, hgt);
}

const yAt = (pts, x) => {
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][0] >= x) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return pts[pts.length - 1][1];
};

function pine(ctx, x, base, hgt, color, snow) {
  const tiers = 4;
  const w = hgt * 0.34;
  ctx.fillStyle = color;
  ctx.fillRect(x - hgt * 0.025, base - hgt * 0.12, hgt * 0.05, hgt * 0.14);
  for (let t = 0; t < tiers; t++) {
    const top = base - hgt + (t * hgt * 0.8) / tiers;
    const bot = base - hgt * 0.1 - ((tiers - 1 - t) * hgt * 0.12) / tiers;
    const half = w * (0.38 + (t / (tiers - 1)) * 0.62);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + half * 0.35, top + (bot - top) * 0.55, x + half, bot);
    ctx.lineTo(x + half * 0.45, bot - 1.2);
    ctx.lineTo(x, bot + 0.5);
    ctx.lineTo(x - half * 0.45, bot - 1.2);
    ctx.lineTo(x - half, bot);
    ctx.quadraticCurveTo(x - half * 0.35, top + (bot - top) * 0.55, x, top);
    ctx.fillStyle = color;
    ctx.fill();
    if (snow) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.quadraticCurveTo(x + half * 0.3, top + (bot - top) * 0.45, x + half * 0.82, bot - 1.5);
      ctx.lineTo(x + half * 0.5, bot - 3);
      ctx.quadraticCurveTo(x, bot - (bot - top) * 0.25, x - half * 0.5, bot - 3);
      ctx.lineTo(x - half * 0.82, bot - 1.5);
      ctx.quadraticCurveTo(x - half * 0.3, top + (bot - top) * 0.45, x, top);
      ctx.fillStyle = snow;
      ctx.fill();
    }
  }
}

function pineRow(ctx, pts, seed, from, to, hMin, hMax, gap, color, snow, skip = () => false) {
  const r = rng(seed);
  for (let x = from; x < to; x += gap * (0.5 + r())) {
    if (skip(x)) continue;
    const base = yAt(pts, x) + 4 + r() * 3;
    pine(ctx, x, base, hMin + r() * (hMax - hMin), color, snow);
  }
}

// Lit windows and the light they throw. Remembered for the flicker loop.
function windowAt(ctx, lights, x, y, w, h, color, glowR) {
  glow(ctx, x + w / 2, y + h / 2, glowR, color, 0.4);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(w, h) / 2.2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,240,0.55)';
  ctx.fillRect(x + w * 0.3, y + h * 0.25, w * 0.4, h * 0.35);
  lights.push({ x: x + w / 2, y: y + h / 2, r: glowR, color });
}

function foundry(ctx, x, base, s, color, L, lights, chimneys) {
  ctx.fillStyle = color;
  ctx.beginPath();
  // Sawtooth roof halls.
  ctx.moveTo(x, base);
  ctx.lineTo(x, base - 16 * s);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(x + (i * 14 + 10) * s, base - 24 * s);
    ctx.lineTo(x + (i * 14 + 10) * s, base - 16 * s);
    ctx.lineTo(x + (i + 1) * 14 * s, base - 16 * s);
  }
  ctx.lineTo(x + 70 * s, base - 16 * s);
  ctx.lineTo(x + 70 * s, base);
  ctx.closePath();
  ctx.fill();
  // Chimneys with collars.
  for (const [cx, ch] of [
    [12, 44],
    [28, 56],
    [58, 38],
  ]) {
    ctx.fillRect(x + cx * s, base - ch * s, 6 * s, ch * s);
    ctx.fillRect(x + (cx - 1) * s, base - ch * s, 8 * s, 2.5 * s);
    chimneys.push({ x: x + (cx + 3) * s, y: base - ch * s, s });
  }
  // A great gear on the hall's end wall.
  ctx.save();
  ctx.translate(x + 70 * s, base - 22 * s);
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const rr = i % 2 ? 9 * s : 11.5 * s;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Furnace glow at the doors and windows.
  glow(ctx, x + 36 * s, base - 4 * s, 36 * s, L.lamp, 0.35);
  for (let i = 0; i < 5; i++) windowAt(ctx, lights, x + (5 + i * 12.5) * s, base - 12 * s, 4 * s, 6 * s, '#ff9f4a', 8 * s);
}

function library(ctx, cx, base, s, color, edge, L, lights) {
  ctx.fillStyle = color;
  // Steps and the drum.
  ctx.fillRect(cx - 46 * s, base - 6 * s, 92 * s, 6 * s);
  ctx.fillRect(cx - 40 * s, base - 30 * s, 80 * s, 26 * s);
  // Portico pediment.
  ctx.beginPath();
  ctx.moveTo(cx - 22 * s, base - 30 * s);
  ctx.lineTo(cx, base - 42 * s);
  ctx.lineTo(cx + 22 * s, base - 30 * s);
  ctx.closePath();
  ctx.fill();
  // Dome and lantern.
  ctx.beginPath();
  ctx.ellipse(cx, base - 30 * s, 32 * s, 30 * s, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(cx - 5 * s, base - 70 * s, 10 * s, 12 * s);
  ctx.beginPath();
  ctx.moveTo(cx - 7 * s, base - 70 * s);
  ctx.lineTo(cx, base - 80 * s);
  ctx.lineTo(cx + 7 * s, base - 70 * s);
  ctx.fill();
  // Moonlit ribs on the dome.
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.9 * s;
  for (const k of [-0.62, -0.25, 0.25, 0.62]) {
    ctx.beginPath();
    ctx.ellipse(cx, base - 30 * s, Math.abs(k) * 32 * s, 30 * s, 0, k < 0 ? Math.PI : 1.5 * Math.PI, k < 0 ? 1.5 * Math.PI : 2 * Math.PI);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(cx, base - 30 * s, 32 * s, 30 * s, 0, 1.25 * Math.PI, 1.75 * Math.PI);
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();
  // A great warm glow, the lantern and the tall windows.
  glow(ctx, cx, base - 24 * s, 70 * s, L.lamp, 0.28);
  windowAt(ctx, lights, cx - 3 * s, base - 68 * s, 6 * s, 8 * s, '#ffe2a0', 12 * s);
  for (const dx of [-34, -25, -16, 10, 19, 28]) windowAt(ctx, lights, cx + dx * s, base - 26 * s, 5 * s, 13 * s, '#ffd27a', 11 * s);
  windowAt(ctx, lights, cx - 4 * s, base - 24 * s, 8 * s, 18 * s, '#ffe9b0', 16 * s);
}

function tower(ctx, x, base, s, color, edge, L, lights) {
  ctx.fillStyle = color;
  // Keep and tower with a tapering body.
  ctx.beginPath();
  ctx.moveTo(x - 12 * s, base);
  ctx.lineTo(x - 10 * s, base - 92 * s);
  ctx.lineTo(x + 10 * s, base - 92 * s);
  ctx.lineTo(x + 12 * s, base);
  ctx.closePath();
  ctx.fill();
  // Gallery and crenellations.
  ctx.fillRect(x - 15 * s, base - 96 * s, 30 * s, 6 * s);
  for (let i = 0; i < 5; i++) ctx.fillRect(x + (-15 + i * 6.5) * s, base - 100 * s, 4 * s, 5 * s);
  // Conical roof and a pennant.
  ctx.beginPath();
  ctx.moveTo(x - 13 * s, base - 99 * s);
  ctx.lineTo(x, base - 134 * s);
  ctx.lineTo(x + 13 * s, base - 99 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(x - 0.6 * s, base - 146 * s, 1.2 * s, 13 * s);
  ctx.beginPath();
  ctx.moveTo(x + 0.6 * s, base - 146 * s);
  ctx.quadraticCurveTo(x + 8 * s, base - 145 * s, x + 14 * s, base - 141 * s);
  ctx.quadraticCurveTo(x + 8 * s, base - 140 * s, x + 0.6 * s, base - 139 * s);
  ctx.fillStyle = '#a3342c';
  ctx.fill();
  // A low hall beside it.
  ctx.fillStyle = color;
  ctx.fillRect(x - 36 * s, base - 30 * s, 26 * s, 30 * s);
  ctx.beginPath();
  ctx.moveTo(x - 38 * s, base - 30 * s);
  ctx.lineTo(x - 23 * s, base - 44 * s);
  ctx.lineTo(x - 8 * s, base - 30 * s);
  ctx.fill();
  // Moonlight on the tower's left edge.
  const g = ctx.createLinearGradient(x - 12 * s, 0, x - 2 * s, 0);
  g.addColorStop(0, edge);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - 12 * s, base);
  ctx.lineTo(x - 10 * s, base - 92 * s);
  ctx.lineTo(x - 4 * s, base - 92 * s);
  ctx.lineTo(x - 5 * s, base);
  ctx.fill();
  windowAt(ctx, lights, x - 3 * s, base - 80 * s, 6 * s, 11 * s, L.lamp, 22 * s);
  windowAt(ctx, lights, x - 2.5 * s, base - 50 * s, 5 * s, 8 * s, L.lamp, 14 * s);
  windowAt(ctx, lights, x - 30 * s, base - 22 * s, 5 * s, 7 * s, L.lamp, 10 * s);
  windowAt(ctx, lights, x - 20 * s, base - 22 * s, 5 * s, 7 * s, L.lamp, 10 * s);
}

// The road: a tapering ribbon from the foreground up to the library, edged
// with lanterns.
function road(ctx, pts, L, lanterns) {
  const n = 60;
  const P = (t) => {
    // Cubic Bézier through the control points.
    const [a, b, c, d] = pts;
    const u = 1 - t;
    return [
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
    ];
  };
  const left = [];
  const right = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const [x, y] = P(t);
    const [x2, y2] = P(Math.min(1, t + 0.01));
    const ang = Math.atan2(y2 - y, x2 - x) + Math.PI / 2;
    const half = 22 * (1 - t) ** 1.6 + 1.2;
    left.push([x + Math.cos(ang) * half, y + Math.sin(ang) * half]);
    right.push([x - Math.cos(ang) * half, y - Math.sin(ang) * half]);
  }
  ctx.beginPath();
  left.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(...right[i]);
  ctx.closePath();
  const [sx, sy] = P(0);
  const [ex, ey] = P(1);
  const g = ctx.createLinearGradient(sx, sy, ex, ey);
  const lc = hex(L.lamp);
  g.addColorStop(0, rgba(mix(lc, [60, 40, 30], 0.55), 0.95));
  g.addColorStop(0.6, rgba(mix(lc, [90, 60, 50], 0.4), 0.75));
  g.addColorStop(1, rgba(lc, 0.55));
  ctx.fillStyle = g;
  ctx.fill();
  // Worn centre line.
  ctx.strokeStyle = rgba(lc, 0.25);
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const [x, y] = P(i / n);
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  for (const t of [0.12, 0.3, 0.48, 0.64, 0.78, 0.9]) {
    const i = Math.round(t * n);
    const side = i % 2 ? left : right;
    const [x, y] = side[i];
    const sz = 1 + (1 - t) * 2.6;
    lanterns.push({ x, y: y - sz * 3, r: sz });
  }
}

function lantern(ctx, l, L, a = 1) {
  ctx.fillStyle = '#120c10';
  ctx.fillRect(l.x - l.r * 0.25, l.y, l.r * 0.5, l.r * 3);
  glow(ctx, l.x, l.y, l.r * 9, L.lamp, 0.45 * a);
  ctx.fillStyle = rgba(hex('#fff0c0'), a);
  ctx.beginPath();
  ctx.arc(l.x, l.y, l.r * 0.85, 0, TAU);
  ctx.fill();
}

function xmasTree(ctx, x, base, hgt, bulbs) {
  // A big decorated fir in the foreground.
  pine(ctx, x, base, hgt, '#0d3324', 'rgba(200,220,245,0.55)');
  const r = rng(77);
  const cols = ['#ff5a4e', '#ffd25a', '#5ad1ff', '#7dff9a', '#ff8ad8'];
  for (let i = 0; i < 16; i++) {
    const t = 0.18 + r() * 0.72;
    const y = base - hgt + t * hgt * 0.86;
    const half = hgt * 0.34 * (0.25 + t * 0.7);
    bulbs.push({ x: x + (r() * 2 - 1) * half * 0.8, y, color: cols[i % cols.length], phase: r() * TAU });
  }
  // The star on top.
  const sy = base - hgt - 3;
  glow(ctx, x, sy, 16, '#ffd25a', 0.6);
  ctx.fillStyle = '#ffe48a';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? 2.4 : 5.6;
    ctx.lineTo(x + Math.cos(a) * rr, sy + Math.sin(a) * rr);
  }
  ctx.fill();
}

function paintStill(canvas, w, h, dpr, L, tableColor) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const out = { stars: makeStars(w, h), lights: [], chimneys: [], lanterns: [], bulbs: [] };
  const moon = { x: w * 0.76, y: h * 0.12, r: Math.min(26, w * 0.06) };
  out.moon = moon;
  paintSky(ctx, w, h, L);
  paintClouds(ctx, w, h, L, moon);
  for (const s of out.stars) if (!s.twinkle) drawStar(ctx, s, 0.55 + s.tint * 0.45);
  paintMoon(ctx, moon, L);

  const hills = L.hills.map(hex);
  const sky = hex(L.sky[L.sky.length - 1]);
  const snow = L.snow;
  // Range 1: the far mountains, with the Foundry.
  const r1 = ridge(w, 3, h * 0.47, h * 0.09, 70);
  fillRidge(ctx, r1, h, rgba(mix(hills[0], sky, 0.25)));
  if (snow) snowRidge(ctx, r1, h, 22, '#c4d2ea');
  rimRidge(ctx, r1, moon, L, 0.7);
  const fx = w * 0.06;
  const fBase = Math.max(yAt(r1, fx), yAt(r1, fx + 80)) + 4;
  ctx.fillStyle = rgba(mix(hills[0], sky, 0.25));
  ctx.fillRect(fx - 6, fBase - 6, 96, h);
  foundry(ctx, fx, fBase, Math.max(0.8, w / 480), rgba(mix(hills[0], [10, 8, 16], 0.55)), L, out.lights, out.chimneys);
  mistBand(ctx, w, h * 0.53, h * 0.1, L.mist, 0.35);

  // Range 2: rolling hills, with the Library.
  const r2 = ridge(w, 9, h * 0.6, h * 0.045, 120);
  fillRidge(ctx, r2, h, rgba(hills[1]));
  if (snow) snowRidge(ctx, r2, h, 12, '#93a6c6');
  rimRidge(ctx, r2, moon, L, 0.55);
  const lx = w * 0.5;
  library(ctx, lx, yAt(r2, lx) + 4, Math.max(0.75, w / 520), rgba(mix(hills[1], [8, 6, 14], 0.45)), rgba(hex(L.light), 0.28), L, out.lights);
  pineRow(ctx, r2, 41, -10, w + 10, 7, 19, 4.5, rgba(mix(hills[1], [5, 5, 10], 0.5)), snow && 'rgba(150,170,205,0.4)', (x) => Math.abs(x - lx) < 58);
  mistBand(ctx, w, h * 0.66, h * 0.1, L.mist, 0.3);

  // Range 3: the near hill, with the Vale tower.
  const r3 = ridge(w, 17, h * 0.72, h * 0.05, 90);
  fillRidge(ctx, r3, h, rgba(hills[2]));
  if (snow) snowRidge(ctx, r3, h, 14, '#7688aa');
  rimRidge(ctx, r3, moon, L, 0.5);
  const tx = w * 0.84;
  tower(ctx, tx, yAt(r3, tx) + 6, Math.max(0.78, w / 500), rgba(mix(hills[2], [4, 3, 8], 0.5)), rgba(hex(L.light), 0.35), L, out.lights);
  if (snow) xmasTree(ctx, w * 0.2, yAt(r3, w * 0.2) + 8, h * 0.2, out.bulbs);
  pineRow(ctx, r3, 57, -10, w + 10, 12, 34, 6, rgba(mix(hills[2], [3, 3, 6], 0.6)), snow && 'rgba(140,160,195,0.45)', (x) => Math.abs(x - tx) < 46 || (snow && Math.abs(x - w * 0.2) < 22));

  // The road, from the foreground up to the library doors.
  road(
    ctx,
    [
      [w * 0.42, h + 6],
      [w * 0.78, h * 0.84],
      [w * 0.2, h * 0.7],
      [lx + 2, yAt(r2, lx) + 4],
    ],
    L,
    out.lanterns,
  );
  for (const l of out.lanterns) lantern(ctx, l, L);
  mistBand(ctx, w, h * 0.8, h * 0.12, L.mist, 0.22);

  // Range 4: the foreground bank and big pines framing the picture.
  const r4 = ridge(w, 29, h * 0.9, h * 0.03, 60);
  fillRidge(ctx, r4, h, rgba(hills[3]));
  if (snow) snowRidge(ctx, r4, h, 26, '#5d6e8e');
  const fg = rgba(mix(hills[3], [2, 2, 4], 0.4));
  const fsnow = snow && 'rgba(120,140,175,0.45)';
  pine(ctx, -6, h * 0.98, h * 0.5, fg, fsnow);
  pine(ctx, w * 0.07, h * 1.0, h * 0.36, fg, fsnow);
  pine(ctx, w + 4, h * 0.99, h * 0.46, fg, fsnow);
  pine(ctx, w * 0.95, h * 1.02, h * 0.3, fg, fsnow);
  

  // Vignette and the fade into the table below.
  const v = ctx.createRadialGradient(w / 2, h * 0.42, Math.min(w, h) * 0.35, w / 2, h * 0.5, Math.max(w, h) * 0.85);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  const t = hex(tableColor);
  const f = ctx.createLinearGradient(0, h * 0.82, 0, h);
  f.addColorStop(0, rgba(t, 0));
  f.addColorStop(1, rgba(t, 1));
  ctx.fillStyle = f;
  ctx.fillRect(0, h * 0.82, w, h * 0.18 + 1);
  // A whisper of grain so the gradients don't band.
  const gr = rng(99);
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < (w * h) / 40; i++) {
    ctx.fillStyle = gr() < 0.5 ? '#000' : '#fff';
    ctx.fillRect(gr() * w, gr() * h, 1, 1);
  }
  ctx.globalAlpha = 1;
  return out;
}

// ---------- the moving parts ----------

function makeSnow(w, h) {
  const r = rng(61);
  return Array.from({ length: Math.round(w / 6) }, () => ({ x: r() * w, y: r() * h, z: 0.3 + r() * 0.7, ph: r() * TAU }));
}

function cssColor(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
}

// Mounts the painting into `host` (a positioned element). Returns a stop().
export function mountTitlePainting(host) {
  const still = document.createElement('canvas');
  const live = document.createElement('canvas');
  for (const c of [still, live]) {
    c.className = 'title-canvas';
    c.setAttribute('aria-hidden', 'true');
    host.append(c);
  }
  let scene = null;
  let snow = [];
  let L = lookOf();
  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;
  let last = 0;
  let waits = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const size = () => {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const nd = Math.min(2, window.devicePixelRatio || 1);
    const nw = Math.round(rect.width);
    const nh = Math.round(rect.height);
    const nl = lookOf();
    if (nw === w && nh === h && nd === dpr && nl === L && scene) return true;
    w = nw;
    h = nh;
    dpr = nd;
    L = nl;
    for (const c of [still, live]) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    scene = paintStill(still, w, h, dpr, L, cssColor('--table', '#1b1410'));
    snow = L.snow ? makeSnow(w, h) : [];
    return true;
  };

  const frame = (now) => {
    raf = 0;
    if (!host.isConnected) {
      if (++waits < 30) schedule(); // not on the page yet
      return;
    }
    if (!size()) return schedule();
    const t = now / 1000;
    const dt = Math.min(0.05, last ? t - last : 0);
    last = t;
    const ctx = live.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const still_ = reduce || document.body.classList.contains('no-effects');
    // Twinkling stars.
    for (const s of scene.stars) if (s.twinkle) drawStar(ctx, s, still_ ? 0.8 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase)));
    // Flickering windows: a breathing extra glow.
    ctx.globalCompositeOperation = 'lighter';
    scene.lights.forEach((l, i) => {
      const k = still_ ? 0.5 : 0.5 + 0.5 * Math.sin(t * (1.3 + (i % 5) * 0.37) + i) * Math.sin(t * 2.9 + i * 1.7);
      glow(ctx, l.x, l.y, l.r * 1.1, l.color, 0.12 + k * 0.12);
    });
    scene.lanterns.forEach((l, i) => glow(ctx, l.x, l.y, l.r * 6, L.lamp, 0.12 + (still_ ? 0 : 0.08 * Math.sin(t * 3 + i))));
    ctx.globalCompositeOperation = 'source-over';
    // Smoke from the foundry chimneys.
    if (!still_) {
      scene.chimneys.forEach((c, j) => {
        for (let k = 0; k < 5; k++) {
          const p = (t * 0.09 + k / 5 + j * 0.13) % 1;
          const x = c.x - p * 34 * c.s + Math.sin(p * 5 + j) * 3;
          const y = c.y - p * 46 * c.s;
          const r = (3 + p * 13) * c.s;
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          const a = Math.sin(p * Math.PI) * 0.22;
          g.addColorStop(0, `rgba(180,165,190,${a})`);
          g.addColorStop(1, 'rgba(180,165,190,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, TAU);
          ctx.fill();
        }
      });
    }
    // Tree lights and snow at Christmas.
    for (const b of scene.bulbs) {
      const k = still_ ? 1 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2 + b.phase));
      glow(ctx, b.x, b.y, 7, b.color, 0.5 * k);
      ctx.fillStyle = b.color;
      ctx.globalAlpha = 0.6 + 0.4 * k;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 1.7, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (snow.length && !still_) {
      ctx.fillStyle = '#f4f8ff';
      for (const f of snow) {
        f.y += dt * (14 + f.z * 26);
        f.x += dt * Math.sin(t * 0.8 + f.ph) * 8 * f.z;
        if (f.y > h + 4) {
          f.y = -4;
          f.x = Math.random() * w;
        }
        ctx.globalAlpha = 0.35 + f.z * 0.5;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 0.6 + f.z * 1.6, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (!still_) schedule();
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const onResize = () => {
    if (!host.isConnected) return window.removeEventListener('resize', onResize);
    schedule();
  };
  window.addEventListener('resize', onResize);
  const mo = new MutationObserver(() => (host.isConnected ? schedule() : mo.disconnect()));
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-season'] });
  schedule();
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', onResize);
    mo.disconnect();
  };
}

// Kitchen: cook a recipe one step at a time. Each step is a little hand
// skill (chop along the lines, stir, pour to the mark, crack eggs, flip at
// golden, sprinkle, spread, knead, stop the oven needle, place toppings,
// slice into equal pieces) scored 0..1. The dish's score is the average.
// Pure (no DOM): recipes, step settings and every scoring rule. The views in
// app.js turn touches into the inputs these functions take.

import { mulberry32 } from '../core/rng.js';

export const STAGE_W = 360;
export const STAGE_H = 440;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---------- Recipes ----------

export const RECIPES = [
  { id: 'pancakes', name: 'Pancakes', tier: 1, steps: [['crack', { eggs: 2 }], ['pour', { liquid: 'milk' }], ['stir', { tool: 'whisk' }], ['flip', { food: 'pancake' }], ['spread', { sauce: 'syrup', base: 'pancake' }]] },
  { id: 'soup', name: 'Garden Soup', tier: 1, steps: [['chop', { food: 'carrot' }], ['chop', { food: 'leek' }], ['pour', { liquid: 'stock' }], ['stir', { tool: 'spoon' }], ['sprinkle', { spice: 'herbs', base: 'soup' }]] },
  { id: 'salad', name: 'Summer Salad', tier: 1, steps: [['chop', { food: 'cucumber' }], ['chop', { food: 'tomato' }], ['place', { items: 'salad' }], ['sprinkle', { spice: 'pepper', base: 'salad' }]] },
  { id: 'omelette', name: 'Omelette', tier: 2, steps: [['crack', { eggs: 3 }], ['stir', { tool: 'whisk' }], ['chop', { food: 'pepper' }], ['flip', { food: 'omelette' }], ['sprinkle', { spice: 'salt', base: 'omelette' }]] },
  { id: 'pizza', name: 'Pizza', tier: 2, steps: [['knead', {}], ['spread', { sauce: 'tomato', base: 'pizza' }], ['place', { items: 'pizza' }], ['oven', {}], ['slice', { pieces: 6, base: 'pizza' }]] },
  { id: 'cookies', name: 'Cookies', tier: 2, steps: [['crack', { eggs: 1 }], ['pour', { liquid: 'sugar' }], ['knead', {}], ['place', { items: 'cookies' }], ['oven', {}]] },
  { id: 'stirfry', name: 'Stir-fry', tier: 3, steps: [['chop', { food: 'pepper' }], ['chop', { food: 'leek' }], ['chop', { food: 'carrot' }], ['oven', { what: 'wok' }], ['stir', { tool: 'spatula' }], ['pour', { liquid: 'soy' }]] },
  { id: 'curry', name: 'Curry', tier: 3, steps: [['chop', { food: 'onion' }], ['stir', { tool: 'spoon' }], ['sprinkle', { spice: 'curry', base: 'pot' }], ['pour', { liquid: 'coconut' }], ['stir', { tool: 'spoon' }]] },
  { id: 'cake', name: 'Birthday Cake', tier: 4, steps: [['crack', { eggs: 3 }], ['pour', { liquid: 'milk' }], ['stir', { tool: 'whisk' }], ['oven', {}], ['spread', { sauce: 'icing', base: 'cake' }], ['slice', { pieces: 8, base: 'cake' }]] },
  { id: 'tart', name: 'Fruit Tart', tier: 4, steps: [['knead', {}], ['oven', {}], ['spread', { sauce: 'cream', base: 'tart' }], ['place', { items: 'tart' }], ['slice', { pieces: 6, base: 'tart' }]] },
  { id: 'noodles', name: 'Noodle Bowl', tier: 5, steps: [['knead', {}], ['chop', { food: 'leek' }], ['pour', { liquid: 'stock' }], ['stir', { tool: 'chopsticks' }], ['crack', { eggs: 1 }], ['sprinkle', { spice: 'sesame', base: 'soup' }]] },
  { id: 'feast', name: 'Grand Feast', tier: 5, steps: [['chop', { food: 'onion' }], ['chop', { food: 'carrot' }], ['crack', { eggs: 2 }], ['stir', { tool: 'whisk' }], ['flip', { food: 'pancake' }], ['place', { items: 'pizza' }], ['oven', {}], ['slice', { pieces: 8, base: 'pizza' }]] },
];
export const RECIPE = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

// What each step asks, in a few words.
export const VERBS = {
  chop: 'Chop along the lines',
  stir: 'Stir round and round',
  pour: 'Hold to pour, let go at the line',
  crack: 'Tap when the egg is over the bowl',
  flip: 'Flick up to flip when it’s golden',
  sprinkle: 'Shake it over the dish, evenly',
  spread: 'Spread it all over, inside the edge',
  knead: 'Knead! Tap as fast as you can',
  oven: 'Tap to stop the needle in the green',
  place: 'Drag each piece onto its spot',
  slice: 'Swipe through the middle: equal pieces',
};

// ---------- Step settings ----------

// The settings for one step at a difficulty 1..10, made from a seed.
export function makeStep(type, opts, difficulty, seed) {
  const random = mulberry32(seed);
  const d = Math.max(1, Math.min(10, difficulty));
  const k = (d - 1) / 9; // 0 easy .. 1 hard
  const base = { type, ...opts, difficulty: d };
  if (type === 'chop') {
    const n = 3 + Math.round(k * 3) + Math.floor(random() * 2);
    const lo = 70;
    const hi = 290;
    const gap = (hi - lo) / (n + 1);
    const marks = Array.from({ length: n }, (_, i) => Math.round(lo + gap * (i + 1) + (random() - 0.5) * gap * 0.5));
    return { ...base, marks, tol: 16 - k * 7, limit: 4 + n * 1.3 };
  }
  if (type === 'stir') return { ...base, turns: 3 + Math.round(k * 3), limit: 7 - k };
  if (type === 'pour') return { ...base, target: 0.45 + random() * 0.35, speed: 0.16 + k * 0.12, accel: 0.05 + k * 0.1, limit: 9 };
  if (type === 'crack') return { ...base, eggs: opts.eggs || 2, speed: 0.55 + k * 0.6, limit: 4 + (opts.eggs || 2) * 3 };
  if (type === 'flip') return { ...base, sides: 2, cook: 3.4 - k * 1.2 + random() * 0.4, limit: 16 };
  if (type === 'sprinkle') return { ...base, max: 3, limit: 7 - k * 2 };
  if (type === 'spread') return { ...base, limit: 8 - k * 2.5 };
  if (type === 'knead') return { ...base, taps: 22 + Math.round(k * 16), limit: 6 };
  if (type === 'oven') return { ...base, centre: 0.55 + random() * 0.3, width: 0.12 - k * 0.06, speed: 0.55 + k * 0.7, limit: 8 };
  if (type === 'place') {
    const n = opts.items === 'cookies' ? 6 : opts.items === 'salad' ? 5 : 5 + Math.round(k * 2);
    return { ...base, spots: spotsFor(opts.items, n, random), tol: 34 - k * 12, limit: 6 + n * 2 };
  }
  if (type === 'slice') return { ...base, pieces: opts.pieces || 6, limit: 10 };
  throw new Error(`unknown step ${type}`);
}

// Where toppings go: on a round dish, or a tray of cookies in rows.
function spotsFor(items, n, random) {
  if (items === 'cookies') {
    return Array.from({ length: n }, (_, i) => ({ x: 90 + (i % 3) * 90, y: 150 + Math.floor(i / 3) * 100 }));
  }
  const spots = [];
  for (let tries = 0; spots.length < n && tries < 500; tries++) {
    const a = random() * Math.PI * 2;
    const r = 25 + random() * 80;
    const p = { x: Math.round(180 + Math.cos(a) * r), y: Math.round(190 + Math.sin(a) * r) };
    if (spots.every((q) => Math.hypot(q.x - p.x, q.y - p.y) > 50)) spots.push(p);
  }
  return spots;
}

// All the steps of a recipe at a difficulty.
export function makeRecipe(id, difficulty, seed = 1) {
  const r = RECIPE[id];
  return r.steps.map(([type, opts], i) => makeStep(type, opts, difficulty, seed * 31 + i * 7 + 1));
}
export const difficultyFor = (recipe, round = 0) => Math.min(10, recipe.tier * 2 - 1 + round);

// ---------- Scoring ----------

// Chop: cuts are the x positions where swipes crossed the food.
export function chopScore(step, cuts) {
  const free = [...cuts];
  let total = 0;
  for (const m of step.marks) {
    let best = -1;
    for (let i = 0; i < free.length; i++) if (best < 0 || Math.abs(free[i] - m) < Math.abs(free[best] - m)) best = i;
    if (best >= 0 && Math.abs(free[best] - m) < step.tol * 2.5) {
      total += clamp01(1 - Math.abs(free[best] - m) / (step.tol * 2.5));
      free.splice(best, 1);
    }
  }
  return clamp01(total / step.marks.length - free.length * 0.12);
}

// Stir: turns made from a trace of points around (cx, cy).
export function turnsFrom(points, cx, cy) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a0 = Math.atan2(points[i - 1].y - cy, points[i - 1].x - cx);
    const a1 = Math.atan2(points[i].y - cy, points[i].x - cx);
    let d = a1 - a0;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    total += d;
  }
  return Math.abs(total) / (Math.PI * 2);
}
// Steady circles score best: the spread of distances from the centre.
export function stirScore(step, points, cx, cy) {
  const turns = turnsFrom(points, cx, cy);
  if (!points.length) return 0;
  const ds = points.map((p) => Math.hypot(p.x - cx, p.y - cy));
  const mean = ds.reduce((a, b) => a + b, 0) / ds.length;
  const sd = Math.sqrt(ds.reduce((a, b) => a + (b - mean) ** 2, 0) / ds.length);
  const wobble = Math.min(0.3, mean ? sd / mean : 0.3);
  return clamp01(Math.min(1, turns / step.turns) * (1 - wobble * 0.6));
}

// Pour: how full after holding for `held` seconds (it speeds up as it goes).
export const pourLevel = (step, held) => step.speed * held + 0.5 * step.accel * held * held;
export const pourScore = (step, level) => (level > 1 ? 0 : clamp01(1 - Math.abs(level - step.target) / 0.18));

// Crack: the egg sways over the bowl; x is where it was on the tap.
export const EGG_SWING = 120;
export const eggX = (step, t, i) => 180 + Math.sin(t * Math.PI * 2 * step.speed * (1 + i * 0.12) + i * 1.7) * EGG_SWING;
export const crackScore = (x) => clamp01(1 - Math.abs(x - 180) / (EGG_SWING * 0.42));

// Flip: how cooked a side is after t seconds (1 is golden, 1.7 burnt).
export const doneness = (step, t) => t / step.cook;
export const flipScore = (d) => clamp01(1 - Math.abs(d - 1) / 0.45);

// Sprinkle and spread: a dish is a grid of cells inside a circle; counts
// hold how much landed in each, spill how much missed the dish.
export const DISH = { x: 180, y: 200, r: 130 };
export const CELL = 20;
export function dishCells() {
  const cells = [];
  for (let y = DISH.y - DISH.r; y < DISH.y + DISH.r; y += CELL) {
    for (let x = DISH.x - DISH.r; x < DISH.x + DISH.r; x += CELL) {
      if (Math.hypot(x + CELL / 2 - DISH.x, y + CELL / 2 - DISH.y) < DISH.r - 6) cells.push({ x, y, n: 0 });
    }
  }
  return cells;
}
export function coverageScore(step, cells, spill, landed) {
  const covered = cells.filter((c) => c.n > 0).length / cells.length;
  const heavy = step.max ? cells.filter((c) => c.n > step.max).length / cells.length : 0;
  const missed = landed + spill ? spill / (landed + spill) : 0;
  return clamp01(covered * 1.08 - heavy * 0.8 - missed * 0.8);
}
// Where one dab lands: the cell it's in, or a spill.
export function dab(cells, x, y, amount = 1) {
  if (Math.hypot(x - DISH.x, y - DISH.y) > DISH.r) return false;
  const c = cells.find((q) => x >= q.x && x < q.x + CELL && y >= q.y && y < q.y + CELL);
  if (c) c.n += amount;
  return true;
}

// Knead.
export const kneadScore = (step, taps) => clamp01(taps / step.taps);

// Oven: the needle swings 0..1..0; stop it in the green.
export const needleAt = (step, t) => {
  const v = (t * step.speed) % 2;
  return v < 1 ? v : 2 - v;
};
export const ovenScore = (step, v) => clamp01(1 - Math.max(0, Math.abs(v - step.centre) - step.width / 2) / 0.18);

// Place: each drop scores by how close it is to the nearest free spot.
export function placeScore(step, drops) {
  const free = [...step.spots];
  let total = 0;
  for (const d of drops) {
    let best = 0;
    for (let i = 1; i < free.length; i++) if (Math.hypot(free[i].x - d.x, free[i].y - d.y) < Math.hypot(free[best].x - d.x, free[best].y - d.y)) best = i;
    if (!free.length) break;
    total += clamp01(1 - Math.hypot(free[best].x - d.x, free[best].y - d.y) / (step.tol * 2));
    free.splice(best, 1);
  }
  return clamp01(total / step.spots.length);
}

// Slice: each cut is a line { x1, y1, x2, y2 }. Lines through the middle
// make two pieces each; equal angles between cuts and cuts through the
// centre score best.
export const cutsFor = (pieces) => pieces / 2;
export function sliceScore(step, lines) {
  const n = cutsFor(step.pieces);
  if (!lines.length) return 0;
  const angles = lines.map((l) => ((Math.atan2(l.y2 - l.y1, l.x2 - l.x1) % Math.PI) + Math.PI) % Math.PI).sort((a, b) => a - b);
  const ideal = Math.PI / n;
  let err = 0;
  for (let i = 0; i < angles.length; i++) {
    const next = i + 1 < angles.length ? angles[i + 1] : angles[0] + Math.PI;
    err += Math.abs(next - angles[i] - ideal);
  }
  if (angles.length === 1) err = Math.abs(Math.PI - ideal);
  const off =
    lines.reduce((sum, l) => {
      const len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1) || 1;
      return sum + Math.abs((l.x2 - l.x1) * (l.y1 - DISH.y) - (l.x1 - DISH.x) * (l.y2 - l.y1)) / len;
    }, 0) / lines.length;
  const missing = Math.max(0, n - lines.length) / n;
  return clamp01(1 - err / Math.PI - (off / DISH.r) * 1.2 - missing);
}

// ---------- The dish ----------

export const MEDALS = [
  { id: 'gold', name: 'Gold', min: 90 },
  { id: 'silver', name: 'Silver', min: 75 },
  { id: 'bronze', name: 'Bronze', min: 55 },
];
export const medalFor = (total) => MEDALS.find((m) => total >= m.min) || null;
export const total = (scores) => Math.round((100 * scores.reduce((a, b) => a + b, 0)) / Math.max(1, scores.length));
export const ratingFor = (score) => (score >= 0.92 ? 'Perfect!' : score >= 0.75 ? 'Great' : score >= 0.5 ? 'Good' : score > 0.2 ? 'Okay' : 'Oops');

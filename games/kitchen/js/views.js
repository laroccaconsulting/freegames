// Kitchen's step views: drawing and touch for each kind of step, on a
// 360 × 440 canvas. Each view turns touches into the inputs that the pure
// scoring rules in kitchen.js take. A view is
//   { tick(dt), draw(ctx, time), down(p), move(p), up(p), done, score, progress }
// where done flips to true once the step is finished (or its time is up).

import * as K from './kitchen.js';

const { DISH } = K;
const TAU = Math.PI * 2;

// ---------- Art ----------

const FOOD = {
  carrot: { body: '#f08a24', dark: '#c4661a', tip: 'leaves' },
  leek: { body: '#e9f3d6', dark: '#9bc46a', tip: 'green' },
  cucumber: { body: '#4c9a3a', dark: '#2f6e25', tip: 'dots' },
  tomato: { body: '#e23d2f', dark: '#a72a20', tip: 'none' },
  pepper: { body: '#d8333a', dark: '#9d1f25', tip: 'stem' },
  onion: { body: '#e9c9a0', dark: '#b8915d', tip: 'rings' },
};
const LIQUID = { milk: '#f7f4ec', stock: '#d9a441', soy: '#5a2f17', coconut: '#fbf6e8', sugar: '#ffffff' };
const SAUCE = { syrup: '#b86a1e', tomato: '#d2352a', icing: '#ffd1e6', cream: '#fff6dc' };
const SPICE = { herbs: '#3f8f3a', pepper: '#2b2622', salt: '#ffffff', curry: '#e0a32a', sesame: '#f3e2b8' };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function board(ctx) {
  ctx.fillStyle = '#c99a62';
  roundRect(ctx, 20, 130, 320, 200, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,55,20,0.25)';
  ctx.lineWidth = 2;
  for (let y = 150; y < 320; y += 22) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.bezierCurveTo(120, y + 6, 220, y - 6, 320, y + 2);
    ctx.stroke();
  }
}

// The long food on the board, cut into pieces at `cuts` (sorted x).
function longFood(ctx, kind, cuts, time) {
  const f = FOOD[kind];
  const xs = [50, ...cuts, 310];
  for (let i = 0; i < xs.length - 1; i++) {
    const shift = (i - (xs.length - 2) / 2) * 6; // pieces slide apart
    const x0 = xs[i] + shift + (i ? 2 : 0);
    const x1 = xs[i + 1] + shift - (i < xs.length - 2 ? 2 : 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, 150, Math.max(0, x1 - x0), 160);
    ctx.clip();
    ctx.translate(shift, 0);
    foodShape(ctx, kind, f, time);
    ctx.restore();
  }
}
function foodShape(ctx, kind, f, time) {
  const y = 230;
  ctx.fillStyle = f.body;
  ctx.beginPath();
  if (kind === 'carrot') {
    ctx.moveTo(60, y - 26);
    ctx.quadraticCurveTo(200, y - 22, 312, y - 4);
    ctx.quadraticCurveTo(318, y, 312, y + 4);
    ctx.quadraticCurveTo(200, y + 22, 60, y + 26);
    ctx.quadraticCurveTo(46, y, 60, y - 26);
  } else if (kind === 'onion' || kind === 'tomato') {
    for (let k = 0; k < 4; k++) {
      ctx.moveTo(95 + k * 60 + 28, y);
      ctx.ellipse(95 + k * 60, y, 30, 28, 0, 0, TAU);
    }
  } else {
    ctx.roundRect(52, y - 24, 258, 48, 24);
  }
  ctx.fill();
  ctx.strokeStyle = f.dark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Details.
  ctx.fillStyle = f.dark;
  ctx.strokeStyle = f.dark;
  if (kind === 'carrot') {
    ctx.lineWidth = 1.5;
    for (const x of [110, 170, 230, 280]) {
      ctx.beginPath();
      ctx.moveTo(x, y - 12);
      ctx.lineTo(x + 8, y - 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#3f9a3a';
    for (const a of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.ellipse(46 + Math.cos(Math.PI + a) * 18, y + Math.sin(Math.PI + a) * 18 + Math.sin(time * 2 + a) * 1.5, 16, 5, a, 0, TAU);
      ctx.fill();
    }
  } else if (kind === 'leek') {
    const g = ctx.createLinearGradient(52, 0, 310, 0);
    g.addColorStop(0, f.body);
    g.addColorStop(0.55, f.body);
    g.addColorStop(1, '#5f9c3a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(54, y - 22, 254, 44, 22);
    ctx.fill();
  } else if (kind === 'cucumber') {
    ctx.fillStyle = '#9fd17d';
    for (let x = 80; x < 300; x += 26) {
      ctx.beginPath();
      ctx.arc(x, y - 10 + ((x / 26) % 2) * 16, 2.4, 0, TAU);
      ctx.fill();
    }
  } else if (kind === 'pepper') {
    ctx.fillStyle = '#3f8f3a';
    ctx.fillRect(300, y - 6, 18, 12);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(80, y - 12);
    ctx.lineTo(280, y - 12);
    ctx.stroke();
  } else if (kind === 'onion') {
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.ellipse(95 + k * 60, y, 18, 20, 0, 0, TAU);
      ctx.stroke();
    }
  } else if (kind === 'tomato') {
    ctx.fillStyle = '#3f8f3a';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(95 + k * 60, y - 24, 5, 0, TAU);
      ctx.fill();
    }
  }
}

function pot(ctx, liquid, swirl = 0, fill = 1) {
  ctx.fillStyle = '#6f7780';
  ctx.beginPath();
  ctx.ellipse(180, 228, 150, 150, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#9aa3ad';
  ctx.beginPath();
  ctx.ellipse(180, 220, 140, 140, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = liquid;
  ctx.beginPath();
  ctx.ellipse(180, 220, 122 * fill, 122 * fill, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 4;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.arc(180, 220, 30 + k * 28, swirl + k, swirl + k + 1.4);
    ctx.stroke();
  }
  // Handles.
  ctx.fillStyle = '#4b5158';
  ctx.fillRect(14, 210, 22, 20);
  ctx.fillRect(324, 210, 22, 20);
}

function plate(ctx) {
  ctx.fillStyle = '#f7f7f4';
  ctx.beginPath();
  ctx.arc(DISH.x, DISH.y, DISH.r + 22, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#d8d8d2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(DISH.x, DISH.y, DISH.r + 8, 0, TAU);
  ctx.stroke();
}

// The base a sauce, spice or topping goes on.
export function base(ctx, kind) {
  const { x, y, r } = DISH;
  if (kind === 'soup' || kind === 'pot') {
    pot(ctx, kind === 'pot' ? '#c98a2e' : '#d9a441', 0, 1.06);
    return;
  }
  if (kind === 'salad') {
    ctx.fillStyle = '#e8eef2';
    ctx.beginPath();
    ctx.arc(x, y, r + 18, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#7cc25a';
    for (let k = 0; k < 26; k++) {
      const a = k * 2.4;
      const d = (k * 37) % r;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * d * 0.9, y + Math.sin(a) * d * 0.9, 26, 14, a, 0, TAU);
      ctx.fill();
    }
    return;
  }
  plate(ctx);
  if (kind === 'pizza' || kind === 'tart') {
    ctx.fillStyle = kind === 'pizza' ? '#e8b66a' : '#d79a4a';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = kind === 'pizza' ? '#f3d49a' : '#e9bb74';
    ctx.beginPath();
    ctx.arc(x, y, r - 12, 0, TAU);
    ctx.fill();
  } else if (kind === 'cake') {
    ctx.fillStyle = '#c98a4b';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#e0a868';
    ctx.beginPath();
    ctx.arc(x, y, r - 8, 0, TAU);
    ctx.fill();
  } else if (kind === 'pancake' || kind === 'omelette') {
    ctx.fillStyle = kind === 'pancake' ? '#d99a4e' : '#f4d35e';
    ctx.beginPath();
    if (kind === 'omelette') ctx.ellipse(x, y, r, r * 0.62, -0.2, 0, TAU);
    else ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,20,0.25)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}

// A finished dish, for the results card.
export function dish(ctx, id) {
  const kinds = { pancakes: 'pancake', soup: 'soup', salad: 'salad', omelette: 'omelette', pizza: 'pizza', cookies: 'cookies', stirfry: 'pot', curry: 'pot', cake: 'cake', tart: 'tart', noodles: 'soup', feast: 'pizza' };
  const k = kinds[id];
  if (k === 'cookies') {
    ctx.fillStyle = '#8d949b';
    roundRect(ctx, 30, 100, 300, 220, 16);
    ctx.fill();
    for (let i = 0; i < 6; i++) cookie(ctx, 90 + (i % 3) * 90, 160 + Math.floor(i / 3) * 100, 32);
    return;
  }
  base(ctx, k);
  const { x, y } = DISH;
  if (id === 'pancakes') {
    ctx.fillStyle = SAUCE.syrup;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(x - 10, y - 8, 70, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(x - 18, y - 30, 30, 22);
  } else if (id === 'pizza' || id === 'feast') {
    ctx.fillStyle = SAUCE.tomato;
    ctx.beginPath();
    ctx.arc(x, y, 112, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 9; i++) topping(ctx, i % 2 ? 'pepperoni' : 'mushroom', x + Math.cos(i * 0.7) * (30 + (i * 13) % 70), y + Math.sin(i * 0.7) * (30 + (i * 13) % 70));
  } else if (id === 'cake') {
    ctx.fillStyle = SAUCE.icing;
    ctx.beginPath();
    ctx.arc(x, y, 118, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = ['#ff5a7a', '#5ab0ff', '#ffd23f'][i % 3];
      ctx.fillRect(x + Math.cos(i * 0.785) * 70 - 4, y + Math.sin(i * 0.785) * 70 - 14, 8, 28);
    }
  } else if (id === 'tart') {
    ctx.fillStyle = SAUCE.cream;
    ctx.beginPath();
    ctx.arc(x, y, 112, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 10; i++) topping(ctx, ['strawberry', 'kiwi', 'blueberry'][i % 3], x + Math.cos(i * 0.63) * (20 + (i * 17) % 80), y + Math.sin(i * 0.63) * (20 + (i * 17) % 80));
  } else if (id === 'salad') {
    for (let i = 0; i < 8; i++) topping(ctx, ['tomato', 'cucumber', 'olive', 'cheese'][i % 4], x + Math.cos(i * 0.8) * (20 + (i * 19) % 80), y + Math.sin(i * 0.8) * (20 + (i * 19) % 80));
  } else if (id === 'omelette') {
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? '#d8333a' : '#3f8f3a';
      ctx.fillRect(x - 70 + i * 22, y - 10 + (i % 3) * 8, 10, 8);
    }
  } else {
    // Soups, curry, stir-fry, noodles: bits floating in the pot.
    if (id === 'noodles') {
      ctx.strokeStyle = '#f6e7b0';
      ctx.lineWidth = 6;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(x, y, 30 + i * 12, i, i + 2.4);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = ['#f08a24', '#3f9a3a', '#e9f3d6', '#d8333a'][i % 4];
      ctx.beginPath();
      ctx.arc(x + Math.cos(i * 1.3) * ((i * 23) % 100), y + Math.sin(i * 1.3) * ((i * 23) % 100), 9, 0, TAU);
      ctx.fill();
    }
  }
}

function cookie(ctx, x, y, r, baked = true) {
  ctx.fillStyle = baked ? '#c9873f' : '#e8c48c';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#4a2a14';
  for (const [dx, dy] of [[-10, -6], [8, -10], [4, 8], [-6, 12], [12, 4]]) {
    ctx.beginPath();
    ctx.arc(x + dx * (r / 32), y + dy * (r / 32), 3.5, 0, TAU);
    ctx.fill();
  }
}

function topping(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'pepperoni') {
    ctx.fillStyle = '#b5261e';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#7d1812';
    for (const [dx, dy] of [[-5, -4], [5, 3], [-2, 7]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 2, 0, TAU);
      ctx.fill();
    }
  } else if (kind === 'mushroom') {
    ctx.fillStyle = '#efe4d2';
    ctx.beginPath();
    ctx.arc(0, -3, 13, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-4, -3, 8, 12);
  } else if (kind === 'olive') {
    ctx.fillStyle = '#2b2a26';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#d8d0b0';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, TAU);
    ctx.fill();
  } else if (kind === 'basil' || kind === 'kiwi') {
    ctx.fillStyle = kind === 'basil' ? '#2f8a3a' : '#7cbf3a';
    ctx.beginPath();
    if (kind === 'basil') ctx.ellipse(0, 0, 14, 7, 0.6, 0, TAU);
    else ctx.arc(0, 0, 14, 0, TAU);
    ctx.fill();
    if (kind === 'kiwi') {
      ctx.fillStyle = '#f2f7d8';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#222';
      for (let k = 0; k < 8; k++) ctx.fillRect(Math.cos(k * 0.785) * 8 - 1, Math.sin(k * 0.785) * 8 - 1, 2, 2);
    }
  } else if (kind === 'strawberry' || kind === 'tomato') {
    ctx.fillStyle = kind === 'tomato' ? '#e23d2f' : '#e8334a';
    ctx.beginPath();
    if (kind === 'tomato') ctx.arc(0, 0, 13, 0, TAU);
    else {
      ctx.moveTo(0, 14);
      ctx.bezierCurveTo(-16, 2, -12, -12, 0, -9);
      ctx.bezierCurveTo(12, -12, 16, 2, 0, 14);
    }
    ctx.fill();
    ctx.fillStyle = kind === 'tomato' ? 'rgba(255,255,255,0.4)' : '#3f9a3a';
    ctx.beginPath();
    ctx.arc(kind === 'tomato' ? -4 : 0, kind === 'tomato' ? -4 : -10, 3.5, 0, TAU);
    ctx.fill();
  } else if (kind === 'blueberry') {
    ctx.fillStyle = '#3a4fa8';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, TAU);
    ctx.fill();
  } else if (kind === 'cucumber') {
    ctx.fillStyle = '#2f6e25';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c8e6a8';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, TAU);
    ctx.fill();
  } else if (kind === 'cheese') {
    ctx.fillStyle = '#ffe07a';
    ctx.fillRect(-10, -10, 20, 20);
  } else if (kind === 'dough') {
    cookie(ctx, 0, 0, 26, false);
  }
  ctx.restore();
}

const ITEMS = { pizza: ['pepperoni', 'mushroom', 'olive', 'basil'], salad: ['tomato', 'cucumber', 'olive', 'cheese'], tart: ['strawberry', 'kiwi', 'blueberry'], cookies: ['dough'] };

// ---------- Views ----------

export function makeView(step) {
  const v = { step, t: 0, done: false, score: 0, progress: 0, finish(score) {
    if (this.done) return;
    this.done = true;
    this.score = score;
  } };
  const maker = VIEWS[step.type];
  Object.assign(v, maker(step, v));
  const tick = v.tick || (() => {});
  v.tick = (dt) => {
    if (v.done) return;
    v.t += dt;
    tick(dt);
    if (!v.done && v.t >= step.limit) v.finish(v.current ? v.current() : 0);
  };
  return v;
}

const VIEWS = {
  chop(step, v) {
    const cuts = [];
    let swipe = null;
    let knife = null;
    return {
      current: () => K.chopScore(step, cuts),
      down(p) {
        swipe = { x0: p.x, y0: p.y };
        knife = p;
      },
      move(p) {
        knife = p;
      },
      up(p) {
        if (!swipe) return;
        const { x0, y0 } = swipe;
        swipe = null;
        knife = null;
        // Did the swipe cross the food's middle line going down (or up)?
        const ylo = Math.min(y0, p.y);
        const yhi = Math.max(y0, p.y);
        if (yhi - ylo < 50 || ylo > 230 || yhi < 230) return;
        const x = x0 + ((p.x - x0) * (230 - y0)) / (p.y - y0);
        if (x < 50 || x > 310) return;
        cuts.push(Math.round(x));
        cuts.sort((a, b) => a - b);
        v.progress = Math.min(1, cuts.length / step.marks.length);
        v.chop = true;
        if (cuts.length >= step.marks.length) v.finish(K.chopScore(step, cuts));
      },
      draw(ctx, time) {
        board(ctx);
        longFood(ctx, step.food, cuts, time);
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(30,20,10,0.65)';
        ctx.lineWidth = 2;
        for (const m of step.marks) {
          ctx.beginPath();
          ctx.moveTo(m, 175);
          ctx.lineTo(m, 285);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        if (knife) knifeAt(ctx, knife.x, knife.y);
      },
    };
  },
  stir(step, v) {
    const points = [];
    let tool = null;
    return {
      current: () => K.stirScore(step, points, 180, 220),
      down(p) {
        tool = p;
        points.push(p);
      },
      move(p) {
        if (!tool) return;
        tool = p;
        points.push(p);
        const turns = K.turnsFrom(points, 180, 220);
        v.progress = Math.min(1, turns / step.turns);
        if (turns >= step.turns) v.finish(K.stirScore(step, points, 180, 220));
      },
      up() {
        tool = null;
      },
      draw(ctx) {
        const liquid = step.tool === 'whisk' ? '#f3d98b' : step.tool === 'spatula' ? '#c4703a' : step.tool === 'chopsticks' ? '#d9a441' : '#c98a2e';
        pot(ctx, liquid, -v.progress * TAU * step.turns);
        ring(ctx, 180, 220, 150, v.progress);
        if (tool) {
          ctx.save();
          ctx.translate(tool.x, tool.y);
          ctx.rotate(0.5);
          ctx.fillStyle = step.tool === 'whisk' ? '#c8ced6' : '#a2753f';
          ctx.fillRect(-5, -110, 10, 100);
          if (step.tool === 'whisk') {
            ctx.strokeStyle = '#c8ced6';
            ctx.lineWidth = 3;
            for (const w of [-12, 0, 12]) {
              ctx.beginPath();
              ctx.ellipse(0, -2, Math.abs(w) + 4, 18, 0, 0, TAU);
              ctx.stroke();
            }
          } else {
            ctx.beginPath();
            ctx.ellipse(0, 0, 14, 20, 0, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        }
      },
    };
  },
  pour(step, v) {
    let held = 0;
    let holding = false;
    let level = 0;
    return {
      current: () => (held ? K.pourScore(step, level) : 0),
      down() {
        if (!v.done) holding = true;
      },
      up() {
        if (!holding) return;
        holding = false;
        level += 0.01;
        v.finish(K.pourScore(step, level));
      },
      move() {},
      tick(dt) {
        if (holding) {
          held += dt;
          level = K.pourLevel(step, held);
          v.progress = Math.min(1, level);
          if (level > 1.05) {
            holding = false;
            v.finish(0);
            v.spill = true;
          }
        }
      },
      draw(ctx, time) {
        const color = LIQUID[step.liquid] || '#f7f4ec';
        // Jug.
        const jx = 200;
        const jy = 150;
        const jw = 110;
        const jh = 230;
        ctx.fillStyle = 'rgba(220,235,245,0.55)';
        roundRect(ctx, jx, jy, jw, jh, 12);
        ctx.fill();
        ctx.fillStyle = color;
        const lh = jh * Math.min(1, level);
        ctx.fillRect(jx + 4, jy + jh - lh, jw - 8, Math.max(0, lh - 4));
        ctx.strokeStyle = '#7a8a99';
        ctx.lineWidth = 3;
        roundRect(ctx, jx, jy, jw, jh, 12);
        ctx.stroke();
        for (let k = 1; k < 10; k++) {
          ctx.beginPath();
          ctx.moveTo(jx, jy + jh - (jh * k) / 10);
          ctx.lineTo(jx + (k % 5 ? 14 : 24), jy + jh - (jh * k) / 10);
          ctx.stroke();
        }
        // The line to stop at.
        const ty = jy + jh - jh * step.target;
        ctx.strokeStyle = '#e8336f';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(jx - 16, ty);
        ctx.lineTo(jx + jw + 16, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        // Carton, tipping while you hold.
        ctx.save();
        ctx.translate(120, 120);
        ctx.rotate(holding ? 1.1 : 0.2);
        ctx.fillStyle = step.liquid === 'soy' ? '#3a2416' : step.liquid === 'sugar' ? '#e9e2d0' : '#4f8fd6';
        roundRect(ctx, -30, -70, 60, 100, 8);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-22, -40, 44, 30);
        ctx.restore();
        if (holding) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 6 + Math.sin(time * 30);
          ctx.beginPath();
          ctx.moveTo(176, 140);
          ctx.quadraticCurveTo(240, 140, 250, jy + jh - lh);
          ctx.stroke();
        }
      },
    };
  },
  crack(step, v) {
    let egg = 0;
    const scores = [];
    let start = 0;
    let falling = null; // { x, t }
    return {
      current: () => scores.reduce((a, b) => a + b, 0) / step.eggs,
      down() {
        if (falling || egg >= step.eggs) return;
        const x = K.eggX(step, v.t - start, egg);
        scores.push(K.crackScore(x));
        v.last = scores[scores.length - 1];
        falling = { x, t: 0 };
        v.crack = true;
      },
      move() {},
      up() {},
      tick(dt) {
        if (!falling) return;
        falling.t += dt;
        if (falling.t > 0.45) {
          falling = null;
          egg++;
          start = v.t;
          v.progress = egg / step.eggs;
          if (egg >= step.eggs) v.finish(scores.reduce((a, b) => a + b, 0) / step.eggs);
        }
      },
      draw(ctx) {
        // Bowl with the eggs so far.
        ctx.fillStyle = '#e9eef3';
        ctx.beginPath();
        ctx.ellipse(180, 330, 120, 40, 0, 0, Math.PI);
        ctx.lineTo(300, 330);
        ctx.fill();
        ctx.fillStyle = '#cfd8e2';
        ctx.beginPath();
        ctx.ellipse(180, 330, 120, 26, 0, 0, TAU);
        ctx.fill();
        for (let k = 0; k < scores.length - (falling ? 1 : 0); k++) {
          ctx.fillStyle = '#fffdf6';
          ctx.beginPath();
          ctx.ellipse(150 + k * 26, 332, 26, 12, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#ffc21a';
          ctx.beginPath();
          ctx.arc(150 + k * 26, 332, 8, 0, TAU);
          ctx.fill();
        }
        // The zone above the bowl.
        ctx.strokeStyle = 'rgba(62,207,110,0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        for (const x of [180 - K.EGG_SWING * 0.3, 180 + K.EGG_SWING * 0.3]) {
          ctx.beginPath();
          ctx.moveTo(x, 110);
          ctx.lineTo(x, 300);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        if (egg < step.eggs) {
          const x = falling ? falling.x : K.eggX(step, v.t - start, egg);
          const y = falling ? 160 + falling.t * 360 : 160;
          ctx.fillStyle = '#f6ead6';
          ctx.strokeStyle = '#c9b48f';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(x, y, 26, 34, 0, 0, TAU);
          ctx.fill();
          ctx.stroke();
          if (falling) {
            ctx.beginPath();
            ctx.moveTo(x - 26, y);
            ctx.lineTo(x - 10, y - 8);
            ctx.lineTo(x, y + 4);
            ctx.lineTo(x + 12, y - 8);
            ctx.lineTo(x + 26, y);
            ctx.stroke();
          }
        }
      },
    };
  },
  flip(step, v) {
    let side = 0;
    let since = 0;
    const scores = [];
    let swipe = null;
    let air = 0;
    return {
      current: () => scores.reduce((a, b) => a + b, 0) / step.sides,
      down(p) {
        swipe = { y: p.y, t: v.t };
      },
      move(p) {
        if (!swipe || air > 0 || side >= step.sides) return;
        if (swipe.y - p.y > 50 && v.t - swipe.t < 0.6) {
          scores.push(K.flipScore(K.doneness(step, since)));
          v.last = scores[scores.length - 1];
          side++;
          since = 0;
          air = 0.6;
          swipe = null;
          v.flip = true;
          v.progress = side / step.sides;
        }
      },
      up() {
        swipe = null;
      },
      tick(dt) {
        if (air > 0) {
          air -= dt;
          if (air <= 0 && side >= step.sides) v.finish(scores.reduce((a, b) => a + b, 0) / step.sides);
          return;
        }
        since += dt;
      },
      draw(ctx, time) {
        // Pan.
        ctx.fillStyle = '#2f3338';
        ctx.fillRect(296, 214, 64, 18);
        ctx.beginPath();
        ctx.arc(170, 224, 130, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#454b52';
        ctx.beginPath();
        ctx.arc(170, 224, 118, 0, TAU);
        ctx.fill();
        const d = side >= step.sides ? 1 : K.doneness(step, since);
        const lift = air > 0 ? Math.sin(((0.6 - air) / 0.6) * Math.PI) * 120 : 0;
        const squash = air > 0 ? Math.abs(Math.cos(((0.6 - air) / 0.6) * Math.PI)) : 1;
        ctx.save();
        ctx.translate(170, 224 - lift);
        ctx.scale(1, Math.max(0.08, squash));
        ctx.fillStyle = cookColour(step.food, Math.min(d, 2));
        ctx.beginPath();
        if (step.food === 'omelette') ctx.ellipse(0, 0, 100, 64, 0, 0, TAU);
        else ctx.arc(0, 0, 90, 0, TAU);
        ctx.fill();
        // Bubbles come up as it cooks.
        if (!air && d > 0.5 && d < 1.3) {
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          for (let k = 0; k < 9; k++) {
            const a = k * 2.1 + time * 0.2;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * (20 + k * 7), Math.sin(a) * (16 + k * 5), 3 + ((time * 3 + k) % 3), 0, TAU);
            ctx.fill();
          }
        }
        if (d > 1.5 && !air) {
          ctx.fillStyle = 'rgba(60,60,60,0.5)';
          ctx.fillRect(-4, -90 - ((time * 40) % 40), 8, 20);
        }
        ctx.restore();
        // Doneness gauge.
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        roundRect(ctx, 40, 390, 280, 16, 8);
        ctx.fill();
        const g = ctx.createLinearGradient(40, 0, 320, 0);
        g.addColorStop(0, cookColour(step.food, 0));
        g.addColorStop(0.5, cookColour(step.food, 1));
        g.addColorStop(1, cookColour(step.food, 2));
        ctx.fillStyle = g;
        roundRect(ctx, 40, 390, 280, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#222';
        ctx.fillRect(40 + Math.min(1, d / 2) * 280 - 2, 384, 4, 28);
      },
    };
  },
  sprinkle(step, v) {
    const cells = K.dishCells();
    const dots = [];
    let spill = 0;
    let landed = 0;
    let shaker = null;
    let clock = 0;
    const score = () => K.coverageScore(step, cells, spill, landed);
    return {
      current: score,
      down(p) {
        shaker = p;
      },
      move(p) {
        if (shaker) shaker = p;
      },
      up() {
        shaker = null;
      },
      tick(dt) {
        if (!shaker) return;
        clock += dt;
        while (clock > 0.03) {
          clock -= 0.03;
          const a = Math.random() * TAU;
          const r = Math.random() * 26;
          const x = shaker.x + Math.cos(a) * r;
          const y = shaker.y + 40 + Math.sin(a) * r;
          if (K.dab(cells, x, y)) landed++;
          else spill++;
          dots.push({ x, y });
        }
        v.progress = cells.filter((c) => c.n > 0).length / cells.length;
        if (v.progress >= 0.97) v.finish(score());
      },
      draw(ctx) {
        base(ctx, step.base);
        ctx.fillStyle = SPICE[step.spice] || '#333';
        for (const d of dots) ctx.fillRect(d.x - 1.5, d.y - 1.5, 3, 3);
        // Too much in one place shows as a dark patch.
        ctx.fillStyle = 'rgba(80,30,0,0.25)';
        for (const c of cells) if (c.n > step.max * 4) ctx.fillRect(c.x, c.y, K.CELL, K.CELL);
        if (shaker) {
          ctx.save();
          ctx.translate(shaker.x, shaker.y);
          ctx.rotate(Math.sin(v.t * 30) * 0.2 + Math.PI);
          ctx.fillStyle = step.spice === 'pepper' ? '#3a3633' : '#e9ecef';
          roundRect(ctx, -16, -30, 32, 50, 10);
          ctx.fill();
          ctx.fillStyle = '#9aa3ad';
          ctx.fillRect(-16, 12, 32, 10);
          ctx.restore();
        }
      },
    };
  },
  spread(step, v) {
    const cells = K.dishCells();
    const strokes = [];
    let spill = 0;
    let landed = 0;
    let last = null;
    const score = () => K.coverageScore(step, cells, spill, landed);
    const paint = (p) => {
      for (const c of cells) if (Math.hypot(c.x + K.CELL / 2 - p.x, c.y + K.CELL / 2 - p.y) < 24) c.n++;
      if (Math.hypot(p.x - DISH.x, p.y - DISH.y) > DISH.r + 6) spill++;
      else landed++;
    };
    return {
      current: score,
      down(p) {
        last = p;
        strokes.push([p]);
        paint(p);
      },
      move(p) {
        if (!last) return;
        const d = Math.hypot(p.x - last.x, p.y - last.y);
        for (let k = 8; k <= d; k += 8) paint({ x: last.x + ((p.x - last.x) * k) / d, y: last.y + ((p.y - last.y) * k) / d });
        if (d >= 8) last = p;
        strokes[strokes.length - 1].push(p);
        v.progress = cells.filter((c) => c.n > 0).length / cells.length;
        if (v.progress >= 0.97) v.finish(score());
      },
      up() {
        last = null;
      },
      draw(ctx) {
        base(ctx, step.base);
        ctx.strokeStyle = SAUCE[step.sauce] || '#d2352a';
        ctx.lineWidth = 46;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const s of strokes) {
          ctx.beginPath();
          s.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
          if (s.length === 1) ctx.lineTo(s[0].x + 0.1, s[0].y);
          ctx.stroke();
        }
      },
    };
  },
  knead(step, v) {
    let taps = 0;
    let squash = 0;
    return {
      current: () => K.kneadScore(step, taps),
      down() {
        taps++;
        squash = 1;
        v.knead = true;
        v.progress = Math.min(1, taps / step.taps);
        if (taps >= step.taps) v.finish(1);
      },
      move() {},
      up() {},
      tick(dt) {
        squash = Math.max(0, squash - dt * 6);
      },
      draw(ctx) {
        ctx.fillStyle = '#c99a62';
        roundRect(ctx, 20, 150, 320, 200, 22);
        ctx.fill();
        ctx.fillStyle = '#f3e3c3';
        ctx.beginPath();
        ctx.ellipse(180, 250, 90 + squash * 30 + v.progress * 20, 62 - squash * 20, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(150,110,60,0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(180 - 20, 250, 26, 0.3, 2.4);
        ctx.stroke();
        // Counter.
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.font = '800 30px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${taps} / ${step.taps}`, 180, 120);
      },
    };
  },
  oven(step, v) {
    let stopped = null;
    let wait = 0;
    return {
      current: () => (stopped == null ? 0 : K.ovenScore(step, stopped)),
      down() {
        if (stopped != null) return;
        stopped = K.needleAt(step, v.t);
        v.last = K.ovenScore(step, stopped);
        v.progress = 1;
        v.ding = true;
        wait = 0.5;
      },
      move() {},
      up() {},
      tick(dt) {
        if (stopped == null) return;
        wait -= dt;
        if (wait <= 0) v.finish(K.ovenScore(step, stopped));
      },
      draw(ctx) {
        const what = step.what === 'wok' ? 'Heat' : 'Oven';
        ctx.fillStyle = '#3a3f46';
        roundRect(ctx, 30, 90, 300, 300, 26);
        ctx.fill();
        ctx.fillStyle = '#ffb347';
        ctx.globalAlpha = 0.25 + (stopped ?? K.needleAt(step, v.t)) * 0.5;
        roundRect(ctx, 70, 250, 220, 110, 14);
        ctx.fill();
        ctx.globalAlpha = 1;
        // Dial.
        const cx = 180;
        const cy = 220;
        const r = 100;
        ctx.lineWidth = 18;
        ctx.strokeStyle = '#5b626b';
        ctx.beginPath();
        ctx.arc(cx, cy, r, Math.PI, TAU);
        ctx.stroke();
        ctx.strokeStyle = '#3ecf6e';
        ctx.beginPath();
        ctx.arc(cx, cy, r, Math.PI + (step.centre - step.width / 2) * Math.PI, Math.PI + (step.centre + step.width / 2) * Math.PI);
        ctx.stroke();
        const n = stopped ?? K.needleAt(step, v.t);
        const a = Math.PI + n * Math.PI;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6));
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(cx, cy, 9, 0, TAU);
        ctx.fill();
        ctx.font = '700 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(what, cx, 130);
      },
    };
  },
  place(step, v) {
    const kinds = ITEMS[step.items];
    const tray = step.spots.map((_, i) => ({ kind: kinds[i % kinds.length], x: 40 + (i % 7) * 46, y: 400 - Math.floor(i / 7) * 40, placed: false }));
    const drops = [];
    let held = null;
    return {
      current: () => K.placeScore(step, drops),
      down(p) {
        const item = tray.filter((t) => !t.placed).find((t) => Math.hypot(t.x - p.x, t.y - p.y) < 30);
        if (item) held = { item, x: p.x, y: p.y };
      },
      move(p) {
        if (held) Object.assign(held, { x: p.x, y: p.y });
      },
      up(p) {
        if (!held) return;
        const it = held.item;
        held = null;
        if (p.y > 360) return; // back on the tray
        it.placed = true;
        it.x = p.x;
        it.y = p.y;
        drops.push({ x: p.x, y: p.y });
        v.place = true;
        v.progress = drops.length / step.spots.length;
        if (drops.length >= step.spots.length) v.finish(K.placeScore(step, drops));
      },
      draw(ctx) {
        if (step.items === 'cookies') {
          ctx.fillStyle = '#8d949b';
          roundRect(ctx, 30, 90, 300, 260, 16);
          ctx.fill();
        } else base(ctx, step.items === 'tart' ? 'tart' : step.items === 'salad' ? 'salad' : 'pizza');
        if (step.items === 'pizza') {
          ctx.fillStyle = SAUCE.tomato;
          ctx.beginPath();
          ctx.arc(DISH.x, DISH.y, 112, 0, TAU);
          ctx.fill();
        } else if (step.items === 'tart') {
          ctx.fillStyle = SAUCE.cream;
          ctx.beginPath();
          ctx.arc(DISH.x, DISH.y, 112, 0, TAU);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        for (const s of step.spots) {
          ctx.beginPath();
          ctx.arc(s.x, s.y, 16, 0, TAU);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(0,0,0,0.08)';
        roundRect(ctx, 10, 370, 340, 60, 14);
        ctx.fill();
        for (const t of tray) if (t !== held?.item) topping(ctx, t.kind, t.x, t.y);
        if (held) topping(ctx, held.item.kind, held.x, held.y);
      },
    };
  },
  slice(step, v) {
    const lines = [];
    let swipe = null;
    const need = K.cutsFor(step.pieces);
    return {
      current: () => K.sliceScore(step, lines),
      down(p) {
        swipe = { x1: p.x, y1: p.y, x2: p.x, y2: p.y };
      },
      move(p) {
        if (swipe) Object.assign(swipe, { x2: p.x, y2: p.y });
      },
      up() {
        if (!swipe) return;
        const l = swipe;
        swipe = null;
        if (Math.hypot(l.x2 - l.x1, l.y2 - l.y1) < 120) return;
        lines.push(l);
        v.chop = true;
        v.progress = lines.length / need;
        if (lines.length >= need) v.finish(K.sliceScore(step, lines));
      },
      draw(ctx) {
        base(ctx, step.base);
        if (step.base === 'pizza') {
          ctx.fillStyle = SAUCE.tomato;
          ctx.beginPath();
          ctx.arc(DISH.x, DISH.y, 112, 0, TAU);
          ctx.fill();
          for (let i = 0; i < 9; i++) topping(ctx, i % 2 ? 'pepperoni' : 'olive', DISH.x + Math.cos(i * 0.7) * (30 + (i * 13) % 70), DISH.y + Math.sin(i * 0.7) * (30 + (i * 13) % 70));
        } else if (step.base === 'cake') {
          ctx.fillStyle = SAUCE.icing;
          ctx.beginPath();
          ctx.arc(DISH.x, DISH.y, 118, 0, TAU);
          ctx.fill();
        } else {
          ctx.fillStyle = SAUCE.cream;
          ctx.beginPath();
          ctx.arc(DISH.x, DISH.y, 112, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.arc(DISH.x, DISH.y, 3, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        for (const l of [...lines, ...(swipe ? [swipe] : [])]) {
          // Extend each cut across the whole dish.
          const dx = l.x2 - l.x1;
          const dy = l.y2 - l.y1;
          const len = Math.hypot(dx, dy) || 1;
          ctx.globalAlpha = l === swipe ? 0.5 : 1;
          ctx.beginPath();
          ctx.moveTo(l.x1 - (dx / len) * 300, l.y1 - (dy / len) * 300);
          ctx.lineTo(l.x1 + (dx / len) * 300, l.y1 + (dy / len) * 300);
          ctx.save();
          ctx.clip(circlePath());
          ctx.stroke();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      },
    };
  },
};

function circlePath() {
  const p = new Path2D();
  p.arc(DISH.x, DISH.y, DISH.r, 0, TAU);
  return p;
}

function cookColour(food, d) {
  // pale batter → golden → burnt
  const stops = food === 'omelette' ? [[250, 233, 150], [245, 200, 70], [120, 80, 30]] : [[245, 228, 190], [214, 150, 70], [70, 40, 20]];
  const [a, b] = d <= 1 ? [stops[0], stops[1]] : [stops[1], stops[2]];
  const f = d <= 1 ? d : Math.min(1, d - 1);
  return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * f)).join(',')})`;
}

function ring(ctx, x, y, r, p) {
  ctx.strokeStyle = 'rgba(62,207,110,0.85)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, r + 8, -Math.PI / 2, -Math.PI / 2 + p * TAU);
  ctx.stroke();
}

function knifeAt(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#dfe5ea';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(10, -70);
  ctx.lineTo(26, -70);
  ctx.lineTo(18, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.fillRect(9, -110, 18, 42);
  ctx.restore();
}

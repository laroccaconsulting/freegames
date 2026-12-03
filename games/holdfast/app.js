import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { icon } from './core/icons.js';
import { Particles } from './core/fx.js';
import { mulberry32 } from './core/rng.js';
import { dailySeed, dateKey } from './core/golf.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import ACHIEVEMENTS from './achievements.js';
import {
  COLS,
  ROWS,
  MAPS,
  TOWERS,
  TOWER_KINDS,
  RAIDERS,
  roadOf,
  isRoad,
  newGame,
  towerAt,
  stats,
  upgradeCost,
  sellValue,
  canBuild,
  build,
  upgrade,
  sell,
  startWave,
  step,
  waveActive,
  wavesDone,
  progressOf,
  starsFor,
} from './js/holdfast.js';

// A Long Game fight (core/challenge.js): hold out for a few waves.
const host = challengeHost();

const store = makeStore('holdfast');
const ach = makeAchievements('holdfast', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, effects: true, speed: 1, autoWave: false });
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const fxOn = () => settings.get('effects') && !reduced.matches;

applyTheme(themeId());
watchSystemTheme(() => themeId());
setSoundEnabled(settings.get('sound'));
offerHallows(store, themeId(), (id) => pickTheme(id));
onLookChange(() => applyTheme(themeId()));
settings.onChange((key, value) => {
  if (key === 'theme' || key === 'themeAt') {
    applyTheme(themeId());
    palette = null;
    renderBar();
  }
  if (key === 'sound') setSoundEnabled(value);
});

const sfx = {
  build() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.08, freq: 300, gain: 0.15 });
  },
  upgrade() {
    const ac = audio();
    if (ac) [440, 660].forEach((f, i) => tone(ac, { freq: f, duration: 0.08, gain: 0.05, when: i * 0.07, type: 'triangle' }));
  },
  sell() {
    const ac = audio();
    if (ac) [660, 520].forEach((f, i) => tone(ac, { freq: f, duration: 0.06, gain: 0.05, when: i * 0.06, type: 'sine' }));
  },
  shot: {
    arrow(ac) {
      noiseBurst(ac, { duration: 0.03, freq: 3200, gain: 0.03 });
    },
    cannon(ac) {
      noiseBurst(ac, { duration: 0.18, freq: 140, gain: 0.18 });
    },
    frost(ac) {
      tone(ac, { freq: 1400, duration: 0.07, gain: 0.02, type: 'sine' });
    },
    spark(ac) {
      noiseBurst(ac, { duration: 0.1, freq: 5000, gain: 0.05 });
    },
  },
  leak() {
    const ac = audio();
    if (ac) tone(ac, { freq: 160, duration: 0.25, gain: 0.08, type: 'sawtooth' });
  },
  lose() {
    const ac = audio();
    if (ac) [294, 247, 196].forEach((f, i) => tone(ac, { freq: f, duration: 0.25, gain: 0.06, when: i * 0.2, type: 'triangle' }));
  },
  wave() {
    const ac = audio();
    if (ac) [330, 330, 440].forEach((f, i) => tone(ac, { freq: f, duration: 0.12, gain: 0.05, when: i * 0.14, type: 'square' }));
  },
};
let shotBudget = 0; // keeps a busy map from drowning in sound

// ---------- The game ----------

let mode = store.get('mode', 'campaign'); // campaign | endless | daily
let mapIndex = store.get('map', 0);
let s = null;
let pick = null; // tower kind chosen in the bar
let selected = null; // a placed tower's id
let fx = []; // shots and blasts in flight: { kind, t, life, ... }
let flash = null; // { x, y, t } a cell that can't be built on
let paused = false;
let ended = false;
const particles = new Particles();
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
let scale = 1;
const T = 40; // world px per cell
const W = COLS * T;
const H = ROWS * T;

const dailyMap = () => Math.floor(mulberry32(dailySeed('holdfast', dateKey()))() * MAPS.length);
const unlocked = () => store.get('unlocked', 1);

function start(fresh = true) {
  ended = false;
  pick = null;
  selected = null;
  fx = [];
  particles.clear();
  if (host) {
    const sp = host.spec;
    s = newGame(sp.map, { seed: sp.seed, from: sp.from, waves: sp.waves, gold: sp.gold, lives: sp.lives });
  } else if (!fresh && restore()) {
    /* carried on */
  } else if (mode === 'daily') {
    s = newGame(dailyMap(), { seed: dailySeed('holdfast', dateKey()), endless: true });
  } else {
    s = newGame(mapIndex, { seed: 1 + mapIndex, endless: mode === 'endless' });
  }
  $('overlay').hidden = true;
  renderBar();
  hud();
  save();
}

// Saved between waves, so a game can be picked up later.
function save() {
  if (host || !s || waveActive(s)) return;
  if (s.over) return store.set('game', null);
  const { map, events, raiders, queue, ...rest } = s;
  store.set('game', { ...rest, waves: Number.isFinite(s.waves) ? s.waves : null, mode, day: mode === 'daily' ? dateKey() : null });
}
function restore() {
  const g = store.get('game', null);
  if (!g || g.mode !== mode || (g.mode === 'daily' && g.day !== dateKey()) || !MAPS[g.mapIndex]) return false;
  if (g.mode !== 'daily' && g.mapIndex !== mapIndex) return false;
  s = { ...g, map: MAPS[g.mapIndex], waves: g.waves ?? Infinity, events: [], raiders: [], queue: [] };
  delete s.mode;
  delete s.day;
  return true;
}

function end() {
  ended = true;
  selected = null;
  pick = null;
  renderBar();
  store.set('game', null);
  if (host) return host.finish({ won: s.won, lives: s.lives, p: progressOf(s) });
  const reached = wavesDone(s);
  if (s.won) {
    sounds.win();
    const stars = starsFor(s);
    const all = store.get('stars', {});
    all[s.mapIndex] = Math.max(all[s.mapIndex] || 0, stars);
    store.set('stars', all);
    if (s.mapIndex + 1 >= unlocked()) store.set('unlocked', Math.min(MAPS.length, s.mapIndex + 2));
    ach.unlock('first-map');
    if (s.lives === s.maxLives) ach.unlock('flawless');
    if (MAPS.every((_, i) => all[i])) ach.unlock('all-maps');
    overlay(`${MAPS[s.mapIndex].name} held!`, `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} · ${s.lives} lives left · tap to play again`);
    if (fxOn()) for (let i = 0; i < 3; i++) particles.burst(W / 2, H / 2, ['#ffd54a', '#ffffff', '#7fd0f0'][i], 'spark', { count: 30, speed: 260 });
  } else {
    sfx.lose();
    if (mode === 'endless' || mode === 'daily') {
      const key = mode === 'daily' ? `daily:${dateKey()}` : `endless:${s.mapIndex}`;
      const best = store.get(key, 0);
      if (reached > best) store.set(key, reached);
      if (mode === 'daily') ach.unlock('daily');
      overlay(`The gate fell`, `You held ${reached} wave${reached === 1 ? '' : 's'}${reached > best && best ? ' · a new best' : ''} · tap to play again`);
    } else overlay('The gate fell', `Wave ${s.wave} of ${s.waves} · tap to try again`);
  }
}

// ---------- The bar ----------

const towerIcon = (kind, size = 26) => {
  const c = el('canvas', { width: size * 2, height: size * 2, 'aria-hidden': 'true' });
  const g = c.getContext('2d');
  g.scale((size * 2) / T, (size * 2) / T);
  drawTower(g, { kind, level: 0, aim: -Math.PI / 4, x: 0, y: 0 }, 0);
  return c;
};

function renderBar() {
  const main = $('bar-main');
  main.replaceChildren();
  const t = selected != null && s.towers.find((q) => q.id === selected);
  if (t && !ended) {
    const st = stats(t.kind, t.level);
    const cost = upgradeCost(t);
    const extra = st.slow ? ' · chills' : st.splash ? ' · blast' : st.chain ? ` · ${st.chain} jumps` : '';
    main.append(
      el('div', { class: 'info' }, el('b', {}, `${TOWERS[t.kind].name} ${'I'.repeat(t.level + 1)}`), el('span', {}, `${st.dmg} dmg · ${st.rate}/s${extra}`)),
      el('button', { class: 'btn', id: 'up-btn', disabled: cost == null || s.gold < cost ? '' : null, onclick: () => doUpgrade(t) }, cost == null ? 'Max' : `Up ${cost}`),
      el('button', { class: 'btn', id: 'sell-btn', onclick: () => doSell(t) }, `Sell ${sellValue(t)}`),
    );
  } else {
    for (const kind of TOWER_KINDS) {
      const def = TOWERS[kind];
      main.append(
        el(
          'button',
          {
            class: 'buy',
            'aria-pressed': String(pick === kind),
            'aria-label': `${def.name}, ${def.cost} gold`,
            disabled: ended || s.gold < def.cost ? '' : null,
            onclick: () => {
              pick = pick === kind ? null : kind;
              selected = null;
              renderBar();
            },
          },
          towerIcon(kind),
          el('span', {}, def.name),
          el('small', {}, def.cost),
        ),
      );
    }
  }
  waveButton();
}
let lastBarGold = -1;
function refreshAfford() {
  // Cheap: only rebuild the bar when gold crosses what something costs.
  if (s.gold === lastBarGold) return;
  const costs = [...TOWER_KINDS.map((k) => TOWERS[k].cost), ...s.towers.map((t) => upgradeCost(t) ?? Infinity)];
  const crossed = costs.some((c) => (lastBarGold >= c) !== (s.gold >= c));
  lastBarGold = s.gold;
  if (crossed) renderBar();
}

function waveButton() {
  const btn = $('wave-btn');
  const lastWave = s.wave >= s.from - 1 + s.waves;
  if (ended) {
    btn.textContent = host ? 'Done' : 'Again';
    btn.disabled = Boolean(host);
  } else if (s.queue.length || lastWave) {
    btn.textContent = s.queue.length ? 'Coming…' : 'Last wave';
    btn.disabled = true;
  } else {
    btn.disabled = false;
    btn.textContent = s.raiders.length ? `Early +${5 + s.wave}` : `Wave ${s.wave + 1} ▶`;
  }
}

function doUpgrade(t) {
  if (!upgrade(s, t.id)) return;
  sfx.upgrade();
  if (t.level === 2 && !host) ach.unlock('max-tower');
  if (fxOn()) particles.burst((t.x + 0.5) * T, (t.y + 0.5) * T, '#ffd54a', 'spark', { count: 14, speed: 120 });
  renderBar();
  hud();
}
function doSell(t) {
  if (!sell(s, t.id)) return;
  sfx.sell();
  selected = null;
  renderBar();
  hud();
  save();
}

$('wave-btn').addEventListener('click', () => {
  if (ended) return host ? null : start();
  if (startWave(s)) {
    sfx.wave();
    hud();
    waveButton();
  }
});

// ---------- Input ----------

canvas.addEventListener('pointerdown', (e) => {
  if (ended) return host ? null : start();
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / scale / T);
  const y = Math.floor((e.clientY - r.top) / scale / T);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
  const t = towerAt(s, x, y);
  if (t) {
    selected = selected === t.id ? null : t.id;
    pick = null;
    renderBar();
    return;
  }
  if (selected != null) {
    selected = null;
    renderBar();
    return;
  }
  if (!pick) {
    if (!isRoad(s.map, x, y)) toast('Pick a tower below, then tap the grass to build it.', { duration: 1800 });
    return;
  }
  if (!canBuild(s, pick, x, y)) {
    flash = { x, y, t: 0.4 };
    if (s.gold < TOWERS[pick].cost) toast(`Not enough gold for a ${TOWERS[pick].name}.`, { duration: 1400 });
    return;
  }
  build(s, pick, x, y);
  sfx.build();
  if (fxOn()) particles.burst((x + 0.5) * T, (y + 0.5) * T, pal().road, 'spark', { count: 10, speed: 90 });
  if (s.gold < TOWERS[pick].cost) pick = null;
  renderBar();
  hud();
  save();
});

document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  const n = Number(e.key);
  if (n >= 1 && n <= 4) {
    pick = TOWER_KINDS[n - 1];
    selected = null;
    renderBar();
  } else if (e.key === ' ' || e.key === 'Enter') {
    if (e.target.closest?.('button')) return;
    e.preventDefault();
    $('wave-btn').click();
  } else if (e.key === 'Escape') {
    pick = null;
    selected = null;
    renderBar();
  } else if (e.key === 'u' && selected != null) doUpgrade(s.towers.find((t) => t.id === selected));
  else if (e.key === 's' && selected != null) doSell(s.towers.find((t) => t.id === selected));
});

// ---------- Loop ----------

let last = 0;
function frame(time) {
  const real = Math.min(0.05, (time - last) / 1000 || 0);
  last = time;
  paused = Boolean(document.querySelector('dialog[open]')) || document.hidden;
  if (!paused && !ended) {
    const speed = settings.get('speed');
    const n = speed * 2;
    for (let i = 0; i < n; i++) {
      step(s, real / 2);
      handle();
      if (s.over) break;
    }
    if (s.over && !ended) end();
    else if (!ended && !waveActive(s) && settings.get('autoWave') && s.wave > 0 && s.wave < s.from - 1 + s.waves && !autoTimer) {
      autoTimer = setTimeout(() => {
        autoTimer = null;
        if (!ended && !waveActive(s) && !paused && settings.get('autoWave')) $('wave-btn').click();
      }, 2500);
    }
  }
  shotBudget = Math.min(4, shotBudget + real * 12);
  for (const f of fx) f.t += paused ? 0 : real;
  fx = fx.filter((f) => f.t < f.life);
  if (flash) {
    flash.t -= real;
    if (flash.t <= 0) flash = null;
  }
  particles.step(real);
  draw(time / 1000);
  requestAnimationFrame(frame);
}
let autoTimer = null;

function handle() {
  for (const e of s.events) {
    if (e.type === 'shot') {
      fx.push({ ...e, t: 0, life: e.kind === 'arrow' ? 0.14 : e.kind === 'spark' ? 0.18 : 0.3 });
      if (shotBudget >= 1) {
        shotBudget--;
        const ac = audio();
        if (ac) sfx.shot[e.kind](ac);
      }
    } else if (e.type === 'kill') {
      if (fxOn()) {
        particles.burst(e.x * T, e.y * T, raiderColour(e.kind), 'spark', { count: e.kind === 'ogre' ? 40 : 8, speed: e.kind === 'ogre' ? 220 : 110 });
        if (e.kind === 'ogre') particles.text(e.x * T, e.y * T - 10, `+${e.gold}`, '#ffd54a', 20);
      }
      if (!host) {
        kills++;
        if (e.kind === 'ogre') ach.unlock('ogre');
      }
    } else if (e.type === 'leak') {
      sfx.leak();
      particles.flash = 0.12;
    } else if (e.type === 'cleared') {
      toast(`Wave ${e.n} held · +${e.gold} gold`, { duration: 1500 });
      if (!host && kills) {
        ach.add('kills-1000', kills);
        kills = 0;
      }
      if (!host && mode !== 'campaign' && e.n >= 25) ach.unlock('endless-25');
      if (host) host.progress(progressOf(s));
      queueMicrotask(save);
      waveButton();
    } else if (e.type === 'early') toast(`Early call · +${e.gold} gold`, { duration: 1200 });
  }
  if (s.events.length) {
    hud();
    refreshAfford();
    if (s.events.some((e) => e.type === 'kill' || e.type === 'leak' || e.type === 'wave')) waveButton();
  }
  s.events.length = 0;
}
let kills = 0;

// ---------- Drawing ----------

let palette = null;
const css = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();
const pal = () =>
  (palette ||= {
    grass: css('--grass'),
    grass2: css('--grass-2'),
    road: css('--road'),
    roadEdge: css('--road-edge'),
    stone: css('--stone'),
    stoneHi: css('--stone-hi'),
    wood: css('--wood'),
    arrow: css('--t-arrow'),
    cannon: css('--t-cannon'),
    frost: css('--t-frost'),
    spark: css('--t-spark'),
    keep: css('--keep'),
    accent: css('--accent'),
  });
const RAIDER_LOOK = {
  grunt: { r: 0.22, c: '#7a8f3a' },
  runner: { r: 0.17, c: '#e0803a' },
  swarm: { r: 0.13, c: '#9a5ac8' },
  brute: { r: 0.32, c: '#7d7268' },
  knight: { r: 0.25, c: '#b8c0c8' },
  ogre: { r: 0.42, c: '#4f7a4a' },
};
const raiderColour = (kind) => RAIDER_LOOK[kind].c;

function resize() {
  const stage = $('stage');
  const cs = getComputedStyle(stage);
  const width = stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const height = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  scale = Math.max(0.3, Math.min(width / W, height / H));
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * scale * dpr);
  canvas.height = Math.round(H * scale * dpr);
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}

// Grass tufts and flowers, the same for a map every time.
const decorCache = new Map();
function decorOf(map) {
  if (decorCache.has(map)) return decorCache.get(map);
  const random = mulberry32(map.name.length * 977 + map.road.length);
  const out = [];
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (isRoad(map, x, y) || random() < 0.55) continue;
      out.push({ x: (x + 0.2 + random() * 0.6) * T, y: (y + 0.2 + random() * 0.6) * T, kind: random() < 0.3 ? 'flower' : 'tuft', hue: random() });
    }
  decorCache.set(map, out);
  return out;
}

function drawTower(g, t, time) {
  const p = pal();
  const cx = (t.x + 0.5) * T;
  const cy = (t.y + 0.5) * T;
  // Stone base.
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.beginPath();
  g.roundRect(cx - 15, cy - 13, 32, 30, 7);
  g.fill();
  g.fillStyle = p.stone;
  g.beginPath();
  g.roundRect(cx - 16, cy - 16, 32, 30, 7);
  g.fill();
  g.fillStyle = p.stoneHi;
  g.beginPath();
  g.roundRect(cx - 13, cy - 13, 26, 22, 5);
  g.fill();
  g.save();
  g.translate(cx, cy - 2);
  if (t.kind === 'arrow') {
    g.fillStyle = p.wood;
    g.beginPath();
    g.arc(0, 0, 9, 0, Math.PI * 2);
    g.fill();
    g.rotate(t.aim);
    g.strokeStyle = p.arrow;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(2, 0, 9, -1.2, 1.2);
    g.stroke();
    g.strokeStyle = '#f4efe2';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-6, 0);
    g.lineTo(12, 0);
    g.stroke();
  } else if (t.kind === 'cannon') {
    g.rotate(t.aim);
    g.fillStyle = p.cannon;
    g.fillRect(0, -4.5, 15, 9);
    g.beginPath();
    g.arc(0, 0, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.beginPath();
    g.arc(-3, -3, 3, 0, Math.PI * 2);
    g.fill();
  } else if (t.kind === 'frost') {
    const bob = Math.sin(time * 2 + t.x) * 1.5;
    g.fillStyle = p.frost;
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -12 + bob);
    g.lineTo(8, 0 + bob);
    g.lineTo(0, 10 + bob);
    g.lineTo(-8, 0 + bob);
    g.closePath();
    g.fill();
    g.stroke();
  } else if (t.kind === 'spark') {
    g.fillStyle = p.cannon;
    g.fillRect(-3, -2, 6, 12);
    const glow = 0.6 + Math.sin(time * 6 + t.y) * 0.25;
    g.fillStyle = p.spark;
    g.globalAlpha = glow * 0.5;
    g.beginPath();
    g.arc(0, -5, 11, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    g.beginPath();
    g.arc(0, -5, 6.5, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // Level pips.
  for (let i = 0; i < t.level; i++) {
    g.fillStyle = '#ffd54a';
    g.strokeStyle = 'rgba(0,0,0,0.4)';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx - 5 + i * 10, cy + 10, 3.2, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
}

function drawRaider(r) {
  const look = RAIDER_LOOK[r.kind];
  const x = r.x * T;
  const y = r.y * T;
  const rad = look.r * T;
  const bob = Math.sin(r.d * 9) * 1.2;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + rad * 0.85, rad * 0.9, rad * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = r.hit > 0 ? '#ffffff' : look.c;
  ctx.beginPath();
  ctx.arc(x, y + bob, rad, 0, Math.PI * 2);
  ctx.fill();
  if (r.kind === 'knight' || r.kind === 'brute' || r.kind === 'ogre') {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = r.kind === 'knight' ? 2.5 : 1.5;
    ctx.stroke();
  }
  if (r.kind === 'ogre') {
    ctx.fillStyle = '#f2e6c8';
    ctx.beginPath();
    ctx.moveTo(x - rad * 0.5, y + bob + rad * 0.25);
    ctx.lineTo(x - rad * 0.35, y + bob - 0.05 * rad);
    ctx.lineTo(x - rad * 0.2, y + bob + rad * 0.25);
    ctx.moveTo(x + rad * 0.2, y + bob + rad * 0.25);
    ctx.lineTo(x + rad * 0.35, y + bob - 0.05 * rad);
    ctx.lineTo(x + rad * 0.5, y + bob + rad * 0.25);
    ctx.fill();
  }
  // Eyes.
  ctx.fillStyle = '#ffffff';
  const e = Math.max(1.6, rad * 0.22);
  ctx.beginPath();
  ctx.arc(x - rad * 0.32, y + bob - rad * 0.2, e, 0, Math.PI * 2);
  ctx.arc(x + rad * 0.32, y + bob - rad * 0.2, e, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.arc(x - rad * 0.32, y + bob - rad * 0.15, e * 0.55, 0, Math.PI * 2);
  ctx.arc(x + rad * 0.32, y + bob - rad * 0.15, e * 0.55, 0, Math.PI * 2);
  ctx.fill();
  if (r.slow < 1) {
    ctx.strokeStyle = pal().frost;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y + bob, rad + 2.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (r.hp < r.max) {
    const w = Math.max(16, rad * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - w / 2, y - rad - 8, w, 4);
    ctx.fillStyle = r.hp / r.max > 0.5 ? '#5ad16a' : r.hp / r.max > 0.25 ? '#f2c230' : '#e8434f';
    ctx.fillRect(x - w / 2, y - rad - 8, (w * Math.max(0, r.hp)) / r.max, 4);
  }
}

function drawKeep(x, y) {
  const p = pal();
  ctx.fillStyle = p.stone;
  ctx.fillRect(x - 15, y - 12, 30, 24);
  for (let i = 0; i < 3; i++) ctx.fillRect(x - 15 + i * 11, y - 18, 8, 7);
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath();
  ctx.moveTo(x - 6, y + 12);
  ctx.lineTo(x - 6, y + 2);
  ctx.arc(x, y + 2, 6, Math.PI, 0);
  ctx.lineTo(x + 6, y + 12);
  ctx.fill();
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 18);
  ctx.lineTo(x, y - 32);
  ctx.stroke();
  ctx.fillStyle = p.keep;
  ctx.beginPath();
  ctx.moveTo(x, y - 32);
  ctx.lineTo(x + 13, y - 28);
  ctx.lineTo(x, y - 24);
  ctx.fill();
}

function draw(time) {
  const p = pal();
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      ctx.fillStyle = (x + y) % 2 ? p.grass : p.grass2;
      ctx.fillRect(x * T, y * T, T, T);
    }
  for (const d of decorOf(s.map)) {
    if (d.kind === 'flower') {
      ctx.fillStyle = ['#ffffff', '#ffd54a', '#ff8fb0'][Math.floor(d.hue * 3)];
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(d.x - 3, d.y);
      ctx.lineTo(d.x - 4, d.y - 5);
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x, d.y - 6);
      ctx.moveTo(d.x + 3, d.y);
      ctx.lineTo(d.x + 4, d.y - 5);
      ctx.stroke();
    }
  }
  // The road.
  const { pts } = roadOf(s.map);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  const line = () => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * T, y * T) : ctx.moveTo(x * T, y * T)));
  };
  line();
  ctx.strokeStyle = p.roadEdge;
  ctx.lineWidth = T * 0.86;
  ctx.stroke();
  line();
  ctx.strokeStyle = p.road;
  ctx.lineWidth = T * 0.7;
  ctx.stroke();
  // Little stones on the road, drifting toward the keep.
  ctx.setLineDash([2, 14]);
  ctx.lineDashOffset = -time * 8;
  line();
  ctx.strokeStyle = 'rgba(0,0,0,0.13)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  const end = pts[pts.length - 1];
  const ex = Math.max(0.5, Math.min(COLS - 0.5, end[0])) * T;
  const ey = Math.max(0.5, Math.min(ROWS - 0.5, end[1])) * T;
  drawKeep(ex, ey);
  // Where you could build.
  if (pick && !ended) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (!isRoad(s.map, x, y) && !towerAt(s, x, y)) ctx.strokeRect(x * T + 3.5, y * T + 3.5, T - 7, T - 7);
  }
  if (flash) {
    ctx.fillStyle = `rgba(232,67,79,${flash.t})`;
    ctx.fillRect(flash.x * T, flash.y * T, T, T);
  }
  for (const t of s.towers) drawTower(ctx, t, time);
  const sel = selected != null && s.towers.find((q) => q.id === selected);
  if (sel) {
    const st = stats(sel.kind, sel.level);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc((sel.x + 0.5) * T, (sel.y + 0.5) * T, st.range * T, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (const r of [...s.raiders].sort((a, b) => a.y - b.y)) drawRaider(r);
  // Shots.
  for (const f of fx) {
    const k = f.t / f.life;
    const [fx0, fy0] = [f.from[0] * T, f.from[1] * T - 2];
    const [tx, ty] = [f.to[0] * T, f.to[1] * T];
    if (f.kind === 'arrow') {
      const a = Math.min(1, k * 1.6);
      ctx.strokeStyle = '#f4efe2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx0 + (tx - fx0) * Math.max(0, a - 0.35), fy0 + (ty - fy0) * Math.max(0, a - 0.35));
      ctx.lineTo(fx0 + (tx - fx0) * a, fy0 + (ty - fy0) * a);
      ctx.stroke();
    } else if (f.kind === 'cannon' || f.kind === 'frost') {
      if (k < 0.35) {
        const a = k / 0.35;
        ctx.fillStyle = f.kind === 'cannon' ? p.cannon : p.frost;
        ctx.beginPath();
        ctx.arc(fx0 + (tx - fx0) * a, fy0 + (ty - fy0) * a - Math.sin(a * Math.PI) * 14, f.kind === 'cannon' ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const a = (k - 0.35) / 0.65;
        ctx.globalAlpha = 1 - a;
        ctx.fillStyle = f.kind === 'cannon' ? '#ffb14a' : p.frost;
        ctx.beginPath();
        ctx.arc(tx, ty, f.r * T * (0.5 + a * 0.5), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else if (f.kind === 'spark') {
      ctx.strokeStyle = p.spark;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath();
      let [px, py] = [fx0, fy0 - 5];
      ctx.moveTo(px, py);
      for (const [cx, cy] of f.chain) {
        const nx = cx * T;
        const ny = cy * T;
        for (let i = 1; i <= 4; i++) {
          const j = i === 4 ? 0 : (Math.sin(time * 50 + i * 7 + nx) * 5);
          ctx.lineTo(px + ((nx - px) * i) / 4 + j, py + ((ny - py) * i) / 4 - j);
        }
        [px, py] = [nx, ny];
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  particles.draw(ctx, { width: W, height: H, flashColor: '#e8434f' });
}

// ---------- Screen ----------

function hud() {
  $('lives').textContent = s.lives;
  $('gold').textContent = s.gold;
  const name = s.map.name;
  const wave = Number.isFinite(s.waves) ? `wave ${Math.max(s.wave, s.from - 1) - s.from + 1}/${s.waves}` : `wave ${s.wave}`;
  $('sub').textContent = `${mode === 'daily' && !host ? 'Daily · ' : ''}${name} · ${wave}`;
}
function overlay(title, sub) {
  $('overlay').hidden = false;
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = sub;
}

function openModes() {
  let pickMode = mode;
  let pickMap = mapIndex;
  const stars = store.get('stars', {});
  const list = el('div', { class: 'map-list' });
  const drawList = () => {
    list.replaceChildren();
    if (pickMode === 'daily') {
      const best = store.get(`daily:${dateKey()}`, 0);
      list.append(el('p', { class: 'muted' }, `Today: ${MAPS[dailyMap()].name}, endless. Everyone gets the same waves. ${best ? `Your best today: ${best} waves.` : ''}`));
      return;
    }
    MAPS.forEach((m, i) => {
      const locked = pickMode === 'campaign' && i >= unlocked();
      const note = pickMode === 'endless' ? `best ${store.get(`endless:${i}`, 0)} waves` : locked ? 'win the map before' : `${m.waves} waves · ${'★'.repeat(stars[i] || 0)}${'☆'.repeat(3 - (stars[i] || 0))}`;
      list.append(
        el(
          'button',
          { class: 'map-pick', 'aria-pressed': String(pickMap === i), disabled: locked ? '' : null, onclick: () => ((pickMap = i), drawList()) },
          el('span', {}, `${i + 1}. ${m.name}`),
          el('small', {}, note),
        ),
      );
    });
  };
  drawList();
  openDialog({
    title: 'Play',
    body: el(
      'div',
      {},
      el(
        'div',
        { class: 'field' },
        el('span', { class: 'field-label' }, 'Mode'),
        segmented('mode', [['campaign', 'Maps'], ['endless', 'Endless'], ['daily', 'Daily']], pickMode, (v) => {
          pickMode = v;
          drawList();
        }),
      ),
      list,
    ),
    actions: [{ label: 'Close', value: null }, { label: 'Start', value: 'go', primary: true }],
  }).then((v) => {
    if (!v) return;
    if (pickMode === 'campaign' && pickMap >= unlocked()) pickMap = 0;
    mode = pickMode;
    mapIndex = pickMap;
    store.set('mode', mode);
    store.set('map', mapIndex);
    start();
  });
}

function openMenu() {
  const towers = el(
    'ul',
    {},
    el('li', {}, el('b', {}, 'Archer: '), 'quick shots at one raider.'),
    el('li', {}, el('b', {}, 'Cannon: '), 'slow, but the blast hits everything near.'),
    el('li', {}, el('b', {}, 'Frost: '), 'chills a group so it walks slower.'),
    el('li', {}, el('b', {}, 'Spark: '), 'jumps from raider to raider and goes straight through armour.'),
  );
  openDialog({
    title: 'Hold Fast',
    body: el(
      'div',
      {},
      el('p', {}, 'Raiders walk the road toward your keep. Pick a tower below and tap the grass beside the road to build it. Tap a tower to upgrade it (three levels) or sell it back for most of what it cost.'),
      towers,
      el('p', {}, 'Each raider that reaches the keep costs a life (brutes two, ogres five). Send the next wave when you are ready; calling it early pays a bonus. Knights wear armour, so many small hits do little.'),
      el('p', { class: 'muted' }, 'Keys: 1–4 pick a tower, U upgrade, S sell, space for the next wave.'),
      toggle('Send waves by themselves', settings.get('autoWave'), (v) => settings.set('autoWave', v), 'The next wave comes a moment after the road is clear'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Effects', settings.get('effects'), (v) => settings.set('effects', v), 'Sparks and blasts'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null, primary: true }],
  });
}
const speedLabel = () => `Speed ${settings.get('speed')}×`;
$('speed-btn').addEventListener('click', () => {
  // A fight runs at double speed or more: its time limit expects that.
  const next = { 1: 2, 2: 3, 3: host ? 2 : 1 }[settings.get('speed')];
  settings.set('speed', next);
  $('speed-btn').querySelector('span').textContent = speedLabel();
});
$('speed-btn').querySelector('span').textContent = speedLabel();
$('menu-btn').addEventListener('click', openMenu);
$('modes-btn').addEventListener('click', openModes);
for (const [id, name] of [['menu-btn', 'settings'], ['modes-btn', 'flag'], ['speed-btn', 'flame']]) $(id).prepend(icon(name, { size: 22 }));

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

if (mode === 'campaign' && mapIndex >= unlocked()) mapIndex = 0;
start(false);
if (host) {
  if (settings.get('speed') < 2) settings.set('speed', 2);
  $('speed-btn').querySelector('span').textContent = speedLabel();
  host.hide('menu-btn', 'modes-btn');
  host.ready();
} else if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openMenu();
}
resize();
addEventListener('resize', resize);
requestAnimationFrame(frame);

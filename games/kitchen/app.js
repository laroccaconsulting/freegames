import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { icon } from './core/icons.js';
import { Particles } from './core/fx.js';
import { makeAchievements } from './core/achievements.js';
import { challengeHost } from './core/challenge.js';
import { randomSeed } from './core/rng.js';
import { dailySeed, dateKey } from './core/golf.js';
import ACHIEVEMENTS from './achievements.js';
import { RECIPES, RECIPE, VERBS, STAGE_W, STAGE_H, makeRecipe, difficultyFor, total, medalFor, ratingFor } from './js/kitchen.js';
import { makeView, dish } from './js/views.js';

// A Long Game fight (core/challenge.js): cook one recipe to a score.
const host = challengeHost();

const store = makeStore('kitchen');
const ach = makeAchievements('kitchen', ACHIEVEMENTS);
const settings = makeSettings(store, { theme: null, sound: true, effects: true });
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
const $ = (id) => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

applyTheme(themeId());
watchSystemTheme(() => themeId());
setSoundEnabled(settings.get('sound'));
offerHallows(store, themeId(), (id) => pickTheme(id));
onLookChange(() => applyTheme(themeId()));
settings.onChange((key, value) => {
  if (key === 'theme' || key === 'themeAt') applyTheme(themeId());
  if (key === 'sound') setSoundEnabled(value);
});

const sfx = {
  chop() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.06, freq: 2400, gain: 0.18 });
  },
  crack() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.08, freq: 1200, gain: 0.2 });
  },
  flip() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.25, freq: 600, gain: 0.08 });
  },
  pop() {
    const ac = audio();
    if (ac) tone(ac, { freq: 660, duration: 0.05, gain: 0.05, type: 'triangle' });
  },
  ding() {
    const ac = audio();
    if (ac) [1568, 2093].forEach((f, i) => tone(ac, { freq: f, duration: 0.3, gain: 0.05, when: i * 0.02 }));
  },
  rate(score) {
    const ac = audio();
    if (!ac) return;
    const notes = score >= 0.92 ? [659.25, 783.99, 1046.5] : score >= 0.5 ? [523.25, 659.25] : [311.13, 261.63];
    notes.forEach((f, i) => tone(ac, { freq: f, duration: 0.14, gain: 0.06, when: i * 0.08, type: 'triangle' }));
  },
  done: () => sounds.win(),
};

// ---------- Progress ----------
// records: recipe id → { best, medal }. A tier opens once two recipes of the
// tier below have a medal.

const records = () => store.get('records', {});
const MEDAL_RANK = { bronze: 1, silver: 2, gold: 3 };
function tierOpen(tier) {
  if (tier <= 1) return true;
  const rec = records();
  return RECIPES.filter((r) => r.tier === tier - 1 && rec[r.id]?.medal).length >= 2;
}

// ---------- Game ----------

let screen = 'book'; // book | intro | step | between | done
let cook = null; // { recipe, steps, scores, i, daily }
let view = null;
let between = 0;
const particles = new Particles();
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
let scale = 1;

function start(id, { daily = false, difficulty, seed } = {}) {
  const recipe = RECIPE[id];
  const d = difficulty ?? difficultyFor(recipe);
  cook = { recipe, steps: makeRecipe(id, d, seed ?? randomSeed()), scores: [], i: 0, daily, difficulty: d };
  screen = 'intro';
  $('book').hidden = true;
  $('result').hidden = true;
  showIntro();
  $('say').textContent = '';
  hud();
}

function showIntro() {
  const r = cook.recipe;
  overlay(
    cook.daily ? `Daily special: ${r.name}` : r.name,
    cook.steps.map((st, i) => `${i + 1}. ${VERBS[st.type].split(':')[0]}`).join(' · '),
    'Tap to start cooking',
  );
}

function beginStep() {
  view = makeView(cook.steps[cook.i]);
  screen = 'step';
  hideOverlay();
  $('say').textContent = VERBS[view.step.type];
  hud();
}

function stepDone() {
  const score = view.score;
  cook.scores.push(score);
  const label = view.spill ? 'Spilled!' : ratingFor(score);
  sfx.rate(score);
  if (effects()) {
    particles.text(STAGE_W / 2, 120, label, score >= 0.75 ? '#2e9e57' : score >= 0.5 ? '#c07a12' : '#c0392b', 34);
    if (score >= 0.92) particles.burst(STAGE_W / 2, 150, null, 'stars', { count: 18, speed: 260, palette: ['#ffd23f', '#ff8a3d', '#3ecf6e'] });
  }
  if (score >= 0.92 && !host) ach.unlock('perfect-step');
  screen = 'between';
  between = 1.1;
  hud();
}

function finishDish() {
  const t = total(cook.scores);
  const medal = medalFor(t);
  screen = 'done';
  sfx.done();
  if (host) {
    const need = host.spec.need;
    host.finish({ won: t >= need, medal: medal?.id || null, p: Math.min(0.9, t / need) });
    overlay(t >= need ? 'Order up!' : 'Not quite', `${t} points (needed ${need})`, '');
    return;
  }
  ach.unlock('first-dish');
  ach.add('dishes-50');
  if (medal?.id === 'gold') ach.unlock('gold');
  if (t >= 97) ach.unlock('score-97');
  const rec = records();
  const old = rec[cook.recipe.id];
  const better = !old || t > old.best;
  if (!cook.daily) {
    rec[cook.recipe.id] = { best: Math.max(t, old?.best || 0), medal: !old?.medal || (medal && MEDAL_RANK[medal.id] > MEDAL_RANK[old.medal]) ? medal?.id || old?.medal || null : old.medal };
    store.set('records', rec);
    ach.at('all-recipes', Object.keys(rec).length);
    ach.at('golds-12', Object.values(rec).filter((r) => r.medal === 'gold').length);
  } else {
    const key = `daily:${dateKey()}`;
    store.set(key, Math.max(store.get(key, 0), t));
    ach.unlock('daily');
  }
  showResult(t, medal, better && !cook.daily && old);
}

function showResult(t, medal, improved) {
  const box = $('result');
  const pic = el('canvas', { class: 'dish-pic', width: 360 * 2, height: 400 * 2 });
  const pc = pic.getContext('2d');
  pc.scale(2, 2);
  pc.translate(0, -20);
  dish(pc, cook.recipe.id);
  const rows = cook.steps.map((st, i) =>
    el('li', {}, el('span', {}, VERBS[st.type].split(/[,:!]/)[0]), el('b', { class: `r-${ratingFor(cook.scores[i]).replace('!', '').toLowerCase()}` }, `${ratingFor(cook.scores[i])} ${Math.round(cook.scores[i] * 100)}`)),
  );
  const next = RECIPES[RECIPES.indexOf(cook.recipe) + 1];
  box.replaceChildren(
    el('div', { class: 'result-card' },
      el('h2', {}, cook.daily ? `Daily special: ${cook.recipe.name}` : cook.recipe.name),
      pic,
      el('div', { class: `award ${medal?.id || 'none'}` }, medal ? `${medal.name} medal` : 'No medal yet', el('b', {}, `${t}`), el('small', {}, improved ? 'New best!' : medal ? '' : 'Score 55 for bronze')),
      el('ol', { class: 'steps' }, ...rows),
      el('div', { class: 'result-actions' },
        el('button', { class: 'btn', onclick: () => start(cook.recipe.id, { daily: cook.daily, seed: cook.daily ? dailySeed('kitchen', dateKey()) : undefined, difficulty: cook.daily ? 6 : undefined }) }, 'Cook again'),
        next && !cook.daily && tierOpen(next.tier) ? el('button', { class: 'btn btn-primary', onclick: () => start(next.id) }, `Next: ${next.name}`) : el('button', { class: 'btn btn-primary', onclick: openBook }, 'Recipes'),
      ),
    ),
  );
  box.hidden = false;
  hideOverlay();
}

function openBook() {
  screen = 'book';
  view = null;
  hideOverlay();
  $('result').hidden = true;
  const rec = records();
  const tiers = [...new Set(RECIPES.map((r) => r.tier))];
  const today = store.get(`daily:${dateKey()}`, null);
  const daily = RECIPES[dailySeed('kitchen', dateKey()) % RECIPES.length];
  $('book').replaceChildren(
    el('button', { class: 'recipe daily', onclick: () => start(daily.id, { daily: true, seed: dailySeed('kitchen', dateKey()), difficulty: 6 }) }, el('b', {}, `Daily special: ${daily.name}`), el('small', {}, today == null ? 'Same dish for everyone today' : `Your best today: ${today}`)),
    ...tiers.map((tier) => {
      const open = tierOpen(tier);
      return el(
        'section',
        { class: 'tier' },
        el('h3', {}, ['Starters', 'Home cooking', 'Busy kitchen', 'Baker', 'Head chef'][tier - 1] || `Tier ${tier}`),
        !open && el('p', { class: 'muted small' }, 'Earn medals on two dishes above to open these.'),
        el(
          'div',
          { class: 'recipes' },
          ...RECIPES.filter((r) => r.tier === tier).map((r) =>
            el(
              'button',
              { class: `recipe${open ? '' : ' locked'}`, disabled: !open || null, onclick: () => start(r.id) },
              el('b', {}, r.name),
              el('small', {}, rec[r.id] ? `${rec[r.id].medal ? `${rec[r.id].medal[0].toUpperCase()}${rec[r.id].medal.slice(1)} · ` : ''}best ${rec[r.id].best}` : `${r.steps.length} steps`),
            ),
          ),
        ),
      );
    }),
  );
  $('book').hidden = false;
  $('say').textContent = 'Pick a dish';
  hud();
}

const effects = () => settings.get('effects') && !reduced.matches;

// ---------- Input ----------

const toStage = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
};
canvas.addEventListener('pointerdown', (e) => {
  if (screen === 'intro') return beginStep();
  if (screen !== 'step' || view.done) return;
  canvas.setPointerCapture?.(e.pointerId);
  view.down(toStage(e));
});
canvas.addEventListener('pointermove', (e) => screen === 'step' && !view.done && view.move(toStage(e)));
canvas.addEventListener('pointerup', (e) => screen === 'step' && !view.done && view.up(toStage(e)));
canvas.addEventListener('pointercancel', (e) => screen === 'step' && !view.done && view.up(toStage(e)));
$('overlay').addEventListener('click', () => screen === 'intro' && beginStep());
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if ((e.key === 'Enter' || e.key === ' ') && screen === 'intro') {
    e.preventDefault();
    beginStep();
  } else if (e.key === ' ' && screen === 'step' && ['pour', 'crack', 'knead', 'oven'].includes(view.step.type)) {
    e.preventDefault();
    if (!e.repeat) view.down({ x: 180, y: 200 });
  }
});
document.addEventListener('keyup', (e) => {
  if (e.key === ' ' && screen === 'step' && view.step.type === 'pour') view.up({ x: 180, y: 200 });
});

// ---------- Loop ----------

let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (screen === 'step' && view) {
    view.tick(dt);
    for (const [flag, play] of [['chop', sfx.chop], ['crack', sfx.crack], ['flip', sfx.flip], ['place', sfx.pop], ['knead', sfx.pop], ['ding', sfx.ding]]) {
      if (view[flag]) {
        view[flag] = false;
        play();
      }
    }
    if (view.done) stepDone();
    $('timer').style.width = `${Math.max(0, 100 * (1 - view.t / view.step.limit))}%`;
  } else if (screen === 'between') {
    between -= dt;
    if (between <= 0) {
      cook.i++;
      if (cook.i >= cook.steps.length) finishDish();
      else beginStep();
    }
  }
  particles.step(dt);
  draw(t / 1000);
  requestAnimationFrame(frame);
}

function resize() {
  const stage = $('stage');
  const width = stage.clientWidth - 16;
  const height = stage.clientHeight - 56;
  scale = Math.max(0.3, Math.min(width / STAGE_W, height / STAGE_H));
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(STAGE_W * scale * dpr);
  canvas.height = Math.round(STAGE_H * scale * dpr);
  canvas.style.width = `${STAGE_W * scale}px`;
  canvas.style.height = `${STAGE_H * scale}px`;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
}

function draw(time) {
  ctx.clearRect(0, 0, STAGE_W, STAGE_H);
  if (view && (screen === 'step' || screen === 'between')) view.draw(ctx, time);
  else if (cook && screen === 'intro') dish(ctx, cook.recipe.id);
  particles.draw(ctx, { width: STAGE_W, height: STAGE_H });
}

// ---------- Screen ----------

function hud() {
  const inDish = cook && screen !== 'book';
  $('sub').textContent = inDish ? `${cook.recipe.name} · step ${Math.min(cook.i + 1, cook.steps.length)} of ${cook.steps.length}` : 'Recipe book';
  $('score').textContent = inDish && cook.scores.length ? total(cook.scores) : '–';
  $('dots').replaceChildren(...(inDish ? cook.steps.map((_, i) => el('i', { class: i < cook.scores.length ? (cook.scores[i] >= 0.75 ? 'good' : cook.scores[i] >= 0.5 ? 'ok' : 'bad') : i === cook.i ? 'now' : '' })) : []));
  $('timer-wrap').hidden = screen !== 'step';
  if (host && inDish) host.progress(Math.min(0.9, cook.scores.length / cook.steps.length));
}
function overlay(title, sub = '', hint = '') {
  $('overlay').hidden = false;
  $('overlay-title').textContent = title;
  $('overlay-sub').textContent = sub;
  $('overlay-hint').textContent = hint;
}
function hideOverlay() {
  $('overlay').hidden = true;
}

function openMenu() {
  openDialog({
    title: 'Kitchen',
    body: el(
      'div',
      {},
      el('p', {}, 'Cook each dish one step at a time: chop along the dotted lines, stir in circles, pour to the pink line, crack eggs over the bowl, flip when golden, spread and sprinkle evenly, knead fast, stop the oven needle in the green, place toppings on their spots and slice into equal pieces.'),
      el('p', {}, 'Every step scores up to 100; the dish scores the average. 55 earns bronze, 75 silver, 90 gold. Medals on two dishes open the next page of the recipe book.'),
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Effects', settings.get('effects'), (v) => settings.set('effects', v), 'Stars and ratings'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
    ),
    actions: [{ label: 'Close', value: null, primary: true }],
  });
}
$('menu-btn').addEventListener('click', openMenu);
$('book-btn').addEventListener('click', () => {
  if (screen === 'step' || screen === 'between') {
    openDialog({ title: 'Leave this dish?', body: el('p', {}, 'The steps so far will be thrown out.'), actions: [{ label: 'Keep cooking', value: null }, { label: 'Leave', value: 'go', primary: true }] }).then((v) => v && openBook());
  } else openBook();
});
for (const [id, name] of [['menu-btn', 'settings'], ['book-btn', 'grid']]) $(id).prepend(icon(name, { size: 22 }));

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

resize();
addEventListener('resize', resize);
if (host) {
  const spec = host.spec;
  host.hide('menu-btn', 'book-btn');
  start(spec.recipe, { difficulty: spec.difficulty, seed: spec.seed });
  host.ready();
} else {
  openBook();
  if (!store.get('welcomed')) {
    store.set('welcomed', true);
    openMenu();
  }
}
requestAnimationFrame(frame);

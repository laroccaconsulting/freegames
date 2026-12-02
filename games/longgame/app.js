// The Long Game: the screens. Rules live in js/run.js (pure, tested); each
// fight is played by a real game in a frame (core/challenge.js), and its
// result comes back as a message.
//
// Every screen in a run fills the same three bands (docs/longgame-style.md):
// the HUD, the scene, and the dock (a one-line prompt and the actions).
// A screen function returns { scene, prompt, actions, after }.
import { makeStore } from './core/storage.js';
import { makeSettings } from './core/settings.js';
import { themeFor, onLookChange } from './core/hallows.js';
import { applyTheme, watchSystemTheme, offerHallows, openDialog, segmented, toggle, el, toast, formatTime } from './core/ui.js';
import { sounds, setSoundEnabled, audio, tone, noiseBurst } from './core/sound.js';
import { addHubLink } from './core/hub.js';
import { registerServiceWorker } from './core/pwa.js';
import { dateKey, dailyNumber, dailySeed, parseHash, buildHash, shareText } from './core/golf.js';
import { randomSeed } from './core/rng.js';
import { encodeSpec } from './core/challenge.js';
import { makeAchievements } from './core/achievements.js';
import ACHIEVEMENTS from './achievements.js';
import * as R from './js/run.js';
import { KINDS, LEVELS, ATTRS, CARTRIDGES, MAX_LEVEL } from './js/catalog.js';
import { RELIC, RELICS } from './js/relics.js';
import { WORLDS, WORLD, TRAITS, EVENTS } from './js/worlds.js';
import { STARTING_DECKS, DECK, RELIC_UNLOCKS, renownFor, lockedRelics, nextUnlock, deckUnlocked } from './js/meta.js';
import { NODE_ART, NODE_NAMES, RELIC_ART, RELIC_FALLBACK } from './js/art.js';
import { portrait } from './js/portraits.js';
import { mountTitlePainting } from './js/title-paint.js';

const LAUNCH_DAY = '2026-11-30';
const store = makeStore('longgame');
const settings = makeSettings(store, { theme: null, sound: true, gentle: false });
const ach = makeAchievements('longgame', ACHIEVEMENTS);
const themeId = () => themeFor(settings.get('theme'), settings.get('themeAt'), 'auto');
const pickTheme = (id) => {
  settings.set('themeAt', Date.now());
  settings.set('theme', id);
};
const $ = (id) => document.getElementById(id);
const announce = (text) => ($('announce').textContent = text);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise((r) => setTimeout(r, reduced.matches ? 0 : ms));

applyTheme(themeId());
watchSystemTheme(() => themeId());
setSoundEnabled(settings.get('sound'));
offerHallows(store, themeId(), (id) => pickTheme(id));
onLookChange(() => applyTheme(themeId()));
settings.onChange((key) => {
  if (key === 'theme' || key === 'themeAt') applyTheme(themeId());
  if (key === 'sound') setSoundEnabled(settings.get('sound'));
});

const sfx = {
  hit(n) {
    const ac = audio();
    if (!ac) return;
    noiseBurst(ac, { duration: 0.12 + Math.min(n, 600) / 3000, freq: 220, q: 0.6, gain: 0.4 });
    tone(ac, { freq: 110, duration: 0.25, gain: 0.08, type: 'triangle' });
  },
  chip(i) {
    const ac = audio();
    if (ac) tone(ac, { freq: 523.25 * 2 ** (i / 12), duration: 0.07, gain: 0.04 });
  },
  hurt() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.3, freq: 140, q: 0.5, gain: 0.5 });
  },
  coin() {
    const ac = audio();
    if (ac) [1318.5, 1760].forEach((f, i) => tone(ac, { freq: f, duration: 0.09, gain: 0.04, when: i * 0.06 }));
  },
  card() {
    const ac = audio();
    if (ac) noiseBurst(ac, { duration: 0.05, freq: 2600, q: 1.4, gain: 0.12 });
  },
  win: () => sounds.win(),
};

// ---------- State ----------

let run = loadRun();
let view = run ? 'run' : 'title';
let selected = null; // uid of the card picked in a fight
let result = null; // last round's result, shown until Continue
let frame = null; // the open challenge
let pickMode = null; // choosing from the deck: 'upgrade' | 'remove' | 'train' | 'event-remove' | 'event-copy'
let showKey = false; // the map's key

function loadRun() {
  const saved = store.get('run');
  return saved && saved.v === R.VERSION ? saved : null;
}
const save = () => {
  if (run) {
    store.set('run', run);
    noteSeen();
  } else store.remove('run');
};
const records = () => ({ runs: 0, wins: 0, heat: 0, best: 0, daily: {}, renown: 0, bosses: {}, fortune: 0, ...store.get('records', {}) });

// The Codex: what you've met so far, across every run.
const codex = () => ({ kinds: {}, relics: {}, enemies: {}, ...store.get('codex', {}) });
function noteSeen() {
  const c = codex();
  let changed = false;
  const mark = (table, id, value = 1) => {
    if (id && !table[id]) {
      table[id] = value;
      changed = true;
    }
  };
  for (const id of run.relics) mark(c.relics, id);
  for (const card of run.deck) mark(c.kinds, card.kind, { played: 0, won: 0 });
  if (run.fight) mark(c.enemies, run.fight.enemy.id);
  if (changed) store.set('codex', c);
}
function notePlayed(kind, won) {
  const c = codex();
  const k = (c.kinds[kind] ||= { played: 0, won: 0 });
  k.played++;
  if (won) k.won++;
  store.set('codex', c);
}

// First-time tips: one short pointer per screen, then never again.
function tip(id, text) {
  const seen = store.get('tips', {});
  if (seen[id]) return;
  // Pinned to the top of the scene, so it never covers what it points at.
  const box = el('p', { class: 'tip', role: 'note', onclick: () => box.remove() }, text);
  $('scene').prepend(box);
  store.set('tips', { ...seen, [id]: true });
}

// ---------- Small pieces ----------

const svg = (d, cls = 'art') => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  node.setAttribute('viewBox', '0 0 24 24');
  node.setAttribute('class', cls);
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = `<path d="${d}"/>`;
  return node;
};
const gameIcon = (game, cls = 'game-icon') => el('img', { class: cls, src: `../${game}/icons/icon.svg`, alt: '' });
const coinIcon = () => el('span', { html: '<svg viewBox="0 0 24 24" class="coin" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5" class="coin-inner"/></svg>' });
const button = (label, onclick, { kind = '', sub = null, disabled = false } = {}) => el('button', { class: `gbtn ${kind}`, onclick, disabled }, label, sub && el('small', {}, sub));
const plaque = (title, ...children) => el('section', { class: 'plaque' }, title && el('div', { class: 'ribbon' }, title), ...children);

function relicBadge(id, { big = false } = {}) {
  const r = RELIC[id];
  if (!r) return null;
  const inner = r.game ? gameIcon(r.game) : svg(RELIC_ART[id] || RELIC_FALLBACK);
  return el('button', { class: `relic ${r.rarity}${big ? ' big' : ''}`, 'aria-label': r.name, onclick: () => toast(`${r.name}: ${r.desc}`, { duration: 3200 }) }, inner);
}

// A relic as a choice (or a line in a list).
function relicOption(id, { onclick = null, price = null, taken = false, disabled = false } = {}) {
  const r = RELIC[id];
  return el(
    onclick ? 'button' : 'div',
    { class: `option${taken ? ' taken' : ''}`, onclick, disabled: disabled || null },
    relicBadge(id, { big: true }),
    el('div', {}, el('b', {}, r.name, el('span', { class: `rarity ${r.rarity}` }, r.rarity.toUpperCase())), el('p', {}, r.desc)),
    price != null && el('span', { class: 'price' }, coinIcon(), price),
  );
}

function attrTags(attrs) {
  return el('span', { class: 'attrs' }, ...attrs.map((a) => el('i', { class: `attr ${a}` }, ATTRS[a].name)));
}

// A game card: frame in its attribute's colour, the game's icon as the art.
function gameCard(card, { spec = null, tag = null, tagBad = false, onclick = null, cls = '' } = {}) {
  const info = KINDS[card.kind];
  const attr = info.attrs[0];
  return el(
    onclick ? 'button' : 'div',
    { class: `gcard attr-${attr} ${cls}`, onclick, 'aria-label': `${info.name}, level ${card.level}` },
    el('div', { class: 'gc-attr' }, ATTRS[attr].name.toUpperCase()),
    el('div', { class: 'gc-art' }, gameIcon(info.game, '')),
    el('div', { class: 'gc-name' }, info.name),
    el('div', { class: 'gc-pips' }, '◆'.repeat(card.level) + '◇'.repeat(MAX_LEVEL - card.level)),
    el('div', { class: 'gc-text' }, spec ? info.def.describe(spec) : info.gameName),
    spec && el('div', { class: 'gc-time' }, `⧗ ${formatTime(spec.limit)}`),
    el('div', { class: 'gc-mult' }, `×${LEVELS[card.level].mult}`),
    tag && el('div', { class: `gc-tag${tagBad ? ' bad' : ''}` }, tag),
  );
}

function deckGrid(cards, onpick = null, can = () => true) {
  return el('div', { class: 'deck-grid' }, ...cards.map((c) => gameCard(c, { onclick: onpick && can(c) ? () => onpick(c) : null, cls: onpick && !can(c) ? 'dim' : '' })));
}

// ---------- The frame: HUD, scene, dock ----------

function hud() {
  const inRun = view === 'run' && run;
  $('stats').hidden = !inRun;
  $('relic-bar').hidden = !inRun || !run.relics.length;
  if (!inRun) {
    $('title').textContent = 'The Long Game';
    $('subtitle').textContent = '';
    return;
  }
  const acts = R.actsOf(run);
  const act = run.length === 'rush' ? `Boss ${R.actOf(run)} of ${acts} · ` : acts > 1 ? `Act ${['I', 'II', 'III'][R.actOf(run) - 1]} · ` : '';
  const where = run.floor >= R.floorsOf(run) ? 'The Boss' : run.floor >= 0 ? `Floor ${run.floor + 1}` : 'The Road';
  $('title').textContent = `${act}${where}`;
  $('subtitle').textContent = `${run.daily ? `Daily #${dailyNumber(run.daily, LAUNCH_DAY)} · ` : ''}${R.worldOf(run).name}${run.heat ? ` · heat ${run.heat}` : ''}`;
  $('hp-fill').style.width = `${(100 * run.hp) / run.maxHp}%`;
  $('hp-text').textContent = `${run.hp} / ${run.maxHp}`;
  $('hp').classList.toggle('low', run.hp <= run.maxHp * 0.3);
  $('coins').textContent = run.coins;
  $('deck-count').textContent = run.deck.length;
  $('relic-bar').replaceChildren(...run.relics.map((id) => relicBadge(id)));
}

function render() {
  hud();
  let s;
  if (view === 'title' || !run) s = titleScreen();
  else if (pickMode) s = pickScreen();
  else if (result) s = resultScreen();
  else
    s = {
      boon: boonScreen,
      map: mapScreen,
      fight: fightScreen,
      reward: rewardScreen,
      shop: shopScreen,
      camp: campScreen,
      event: eventScreen,
      interlude: interludeScreen,
      over: endScreen,
      won: endScreen,
    }[run.screen]();
  const scene = $('scene');
  scene.replaceChildren(s.scene);
  scene.scrollTop = 0;
  $('prompt').replaceChildren(...[].concat(s.prompt || []));
  const actions = (s.actions || []).filter(Boolean);
  $('actions').replaceChildren(...actions);
  $('dock').classList.toggle('empty', !s.prompt && !actions.length);
  document.body.dataset.screen = view === 'title' || !run ? 'title' : run.screen;
  s.after?.();
}

// ---------- Title ----------

function titleScreen() {
  const rec = records();
  const today = dateKey();
  const daily = rec.daily[today];
  const heatMax = Math.min(R.MAX_HEAT, rec.heat);
  let heat = Math.min(store.get('heat', 0), heatMax);
  let deck = DECK[store.get('deck')] && deckUnlocked(DECK[store.get('deck')], rec) ? store.get('deck') : 'wanderer';
  const decks = STARTING_DECKS.filter((d) => deckUnlocked(d, rec));
  const nu = nextUnlock(rec.renown);

  const pills = (items, current, onpick) => {
    const box = el('div', { class: 'pills' });
    const draw = (cur) =>
      box.replaceChildren(
        ...items.map(([id, label]) =>
          el('button', {
            class: `pill${id === cur ? ' on' : ''}`,
            onclick: () => {
              onpick(id);
              draw(id);
            },
          }, label),
        ),
      );
    draw(current);
    return box;
  };
  const deckNote = el('p', { class: 'chooser-note' }, DECK[deck].desc);
  const heatText = (v) => (v ? R.HEAT.slice(1, v + 1).join(' ') : 'No heat: the road as it is.');
  const heatNote = el('p', { class: 'chooser-note' }, heatText(heat));
  // Where the road starts: any world, or a chosen one.
  let world = WORLD[store.get('world')] ? store.get('world') : '';
  const worldText = (v) => (v ? WORLD[v].blurb : 'A different world each time.');
  const worldNote = el('p', { class: 'chooser-note' }, worldText(world));

  // Five cards from the deck of every game, fanned under the title.
  const FAN = ['mines.field', 'mate.mate', 'snake.pit', 'words.ladder', 'sort.potions'].filter((k) => KINDS[k]);
  const fan = el(
    'div',
    { class: 'title-fan', 'aria-hidden': 'true' },
    ...FAN.map((k, i) =>
      el(
        'div',
        { class: `fan-card attr-${KINDS[k].attrs[0]}`, style: `--i: ${i - (FAN.length - 1) / 2}; animation-delay: ${0.25 + i * 0.09}s, ${-i * 0.7}s` },
        gameIcon(KINDS[k].game, ''),
        el('b', {}, KINDS[k].name),
      ),
    ),
  );
  const sky = el('div', { class: 'title-sky' });
  mountTitlePainting(sky);
  const begin3 = () => confirmNew(() => begin({ seed: randomSeed(), heat, length: 'journey', deck, world }));
  const scene = el(
    'div',
    { class: 'title-screen' },
    el(
      'div',
      { class: 'title-hero' },
      sky,
      el(
        'div',
        { class: 'title-logo' },
        el('span', { class: 'title-the' }, 'The'),
        el('h1', {}, 'Long Game'),
        el('p', { class: 'title-tag' }, el('i'), 'A tale told in many games', el('i')),
      ),
      fan,
    ),
    el(
      'div',
      { class: 'title-panel' },
      run && button('Continue', () => ((view = 'run'), render()), { sub: `${R.worldOf(run).name} · ${run.floor >= 0 ? `floor ${run.floor + 1}` : 'just setting out'}` }),
      button(run ? 'New Journey' : 'Begin the Journey', begin3, { kind: run ? 'alt' : 'hero', sub: 'Three acts · three bosses' }),
      el(
        'div',
        { class: 'menu-pair' },
        button('Short Run', () => confirmNew(() => begin({ seed: randomSeed(), heat, length: 'short', deck, world })), { kind: 'alt', sub: 'One act' }),
        button('Boss Rush', () => confirmNew(() => begin({ seed: randomSeed(), heat, length: 'rush', deck, world })), { kind: 'alt', sub: 'Three bosses, back to back' }),
      ),
      button(daily ? 'Daily Done' : `Daily #${dailyNumber(today, LAUNCH_DAY)}`, () => confirmNew(() => begin({ seed: dailySeed('longgame', today), daily: today })), {
        kind: 'alt',
        sub: daily ? (daily.won ? 'Won today' : `Reached floor ${daily.floor}`) : 'Same road for all',
        disabled: Boolean(daily),
      }),
      el(
        'div',
        { class: 'chooser worlds' },
        el('div', { class: 'chooser-label' }, el('span', {}, 'WHERE TO')),
        pills([['', 'Anywhere'], ...WORLDS.map((w) => [w.id, w.short])], world, (v) => {
          world = v;
          store.set('world', v);
          worldNote.textContent = worldText(v);
        }),
        worldNote,
      ),
      decks.length > 1 &&
        el(
          'div',
          { class: 'chooser' },
          el('div', { class: 'chooser-label' }, el('span', {}, 'STARTING DECK')),
          pills(decks.map((d) => [d.id, d.name.replace('The ', '')]), deck, (v) => {
            deck = v;
            store.set('deck', v);
            deckNote.textContent = DECK[v].desc;
          }),
          deckNote,
        ),
      heatMax > 0 &&
        el(
          'div',
          { class: 'chooser' },
          el('div', { class: 'chooser-label' }, el('span', {}, 'HEAT')),
          pills(Array.from({ length: heatMax + 1 }, (_, i) => [i, i ? `Heat ${i}` : 'None']), heat, (v) => {
            heat = v;
            store.set('heat', v);
            heatNote.textContent = heatText(v);
          }),
          heatNote,
        ),
      el(
        'div',
        { class: 'renown' },
        el('div', { class: 'chooser-label' }, el('span', {}, `✦ RENOWN ${rec.renown}`), el('span', {}, nu ? `${RELIC[nu.relic].name.toUpperCase()} AT ${nu.renown}` : 'ALL RELICS UNLOCKED')),
        nu && el('div', { class: 'renown-bar' }, el('i', { style: `width: ${Math.min(100, (100 * rec.renown) / nu.renown)}%` })),
      ),
      el('div', { class: 'links' }, button('Rules', openHelp, { kind: 'ghost small' }), button('Codex', openCodex, { kind: 'ghost small' }), button('Records', openRecords, { kind: 'ghost small' })),
      el('p', { class: 'footnote' }, `${CARTRIDGES.length} games so far, and every new game in the arcade joins the deck.`),
    ),
  );
  return { scene };
}

function confirmNew(go) {
  if (!run) return go();
  openDialog({
    title: 'Start over?',
    body: el('p', {}, 'Your current run will end here.'),
    actions: [
      { label: 'Keep it', value: null },
      { label: 'New run', value: 'go', primary: true },
    ],
  }).then((v) => v && go());
}

function begin(opts) {
  if (run) finishRun(); // an abandoned run still counts as played
  run = R.newRun({ ...opts, locked: lockedRelics(records().renown) });
  run.decksAtStart = STARTING_DECKS.filter((d) => deckUnlocked(d, records())).map((d) => d.id);
  run.gentle = settings.get('gentle');
  view = 'run';
  save();
  const rec = records();
  store.set('records', { ...rec, runs: rec.runs + 1 });
  ach.add('runs-10');
  render();
  actIntro();
}

function actIntro() {
  const w = R.worldOf(run);
  openDialog({
    title: run.length === 'rush' ? `Boss ${R.actOf(run)} of ${R.actsOf(run)}: ${w.name}` : R.actsOf(run) > 1 ? `Act ${['I', 'II', 'III'][R.actOf(run) - 1]}: ${w.name}` : w.name,
    className: 'story',
    body: el('div', {}, ...(run.length === 'rush' ? [w.intro[w.intro.length - 1], `${w.boss.name} is waiting. ${w.boss.rule || ''} First, a treasure and a camp.`] : w.intro).map((p) => el('p', {}, p))),
    actions: [{ label: R.actOf(run) === 1 ? 'Set out' : 'Go on', value: true, primary: true }],
  });
}

// ---------- The start: a relic for the road ----------

function boonScreen() {
  const scene = el(
    'div',
    {},
    plaque(
      'Pack for the Road',
      el('p', { class: 'story' }, 'Before you go, the innkeeper sets three trinkets on the table. “Take one. You’ll want it.”'),
      ...run.boon.relics.map((id) =>
        relicOption(id, {
          onclick: () => {
            R.takeBoon(run, id);
            sfx.coin();
            save();
            render();
          },
        }),
      ),
    ),
    el('p', { class: 'footnote' }, `Your deck: ${run.deck.map((c) => KINDS[c.kind].name).join(', ')}.`),
  );
  return { scene, prompt: 'Take one relic to begin your build', after: () => tip('boon', 'Relics last all run. They bend the rules in your favour.') };
}

// ---------- The map ----------

const MAP_W = 360;
const ROW_H = 76;

// The boss at the top of the map, its three games, and how ready you are:
// its key for each phase, and how many copies of that game you carry.
function bossAhead() {
  const B = R.worldOf(run).boss;
  return el(
    'section',
    { class: 'ahead', 'aria-label': `${B.name} waits at the top` },
    el('div', { class: 'ahead-head' }, el('span', {}, 'Waiting at the top'), el('b', {}, B.name)),
    el(
      'div',
      { class: 'ahead-phases' },
      ...B.phases.map((p) => {
        const keyId = `key:${B.id}.${p.id}`;
        const held = run.relics.includes(keyId);
        const copies = run.deck.filter((c) => c.kind === p.kind).length;
        const drill = R.drilled(run, p.kind);
        const tell = () =>
          toast(
            `${p.name}: ${KINDS[p.kind].name}. ${held ? `You hold its key, ${RELIC[keyId].name}.` : `Its key, ${RELIC[keyId].name}, can turn up in this act's shops, elites and treasure.`} ${drill ? `Drilled: +${R.DRILL * drill} mult here.` : 'Every extra copy of this game in your deck adds +0.25 mult here.'}`,
            { duration: 5200 },
          );
        return el(
          'button',
          { class: `ahead-phase${held ? ' keyed' : ''}`, onclick: tell },
          gameIcon(KINDS[p.kind].game),
          el('b', {}, KINDS[p.kind].name),
          el('small', {}, held ? 'Key held' : 'No key', ' · ', copies ? `${copies} in deck` : 'not in deck'),
        );
      }),
    ),
  );
}

function mapScreen() {
  const floors = run.map.floors;
  const height = (R.floorsOf(run) + 1) * ROW_H + 70;
  const pos = (n) => (n.type === 'boss' ? [MAP_W / 2, 46] : [((n.c + 0.5) / R.COLS) * MAP_W, height - 44 - n.f * ROW_H]);
  const next = new Set(R.choices(run));
  const visited = new Set(run.path);
  const lines = [];
  for (const n of floors.flat()) {
    const [x1, y1] = pos(n);
    for (const id of n.next) {
      const [x2, y2] = pos(R.nodeById(run, id));
      const walked = visited.has(n.id) && visited.has(id);
      lines.push(`<path d="M${x1} ${y1} Q${(x1 + x2) / 2 + (x2 === x1 ? 8 : 0)} ${(y1 + y2) / 2} ${x2} ${y2}" fill="none" class="edge${walked ? ' walked' : ''}"/>`);
    }
  }
  const compass = `<g class="compass" transform="translate(${MAP_W - 40} ${height - 46})"><circle r="16"/><path d="M0-22v44M-22 0h44M0-16l4 12-4 4-4-4z"/></g>`;
  const map = el('div', { class: 'map', style: `height: ${height}px`, html: `<svg viewBox="0 0 ${MAP_W} ${height}" preserveAspectRatio="none">${compass}${lines.join('')}</svg>` });
  let here = null;
  for (const n of [...floors.flat(), run.map.boss]) {
    const [x, y] = pos(n);
    const state = next.has(n.id) ? 'open' : n.id === run.pos ? 'here' : visited.has(n.id) ? 'done' : 'closed';
    map.append(
      el('button', {
        class: `node ${n.type} ${state}`,
        style: `left: ${(x / MAP_W) * 100}%; top: ${y}px`,
        'aria-label': `${NODE_NAMES[n.type]}${n.type !== 'boss' ? `, floor ${n.f + 1}` : ''}${state === 'open' ? ', go here' : ''}`,
        disabled: state !== 'open',
        onclick: () => go(n.id),
      }, svg(NODE_ART[n.type])),
    );
    if (n.id === run.pos) here = [x, y];
  }
  // A pawn marks where you are (at the start, below the first floor).
  const [px, py] = here || [MAP_W / 2, height - 6];
  map.append(el('div', { class: 'pawn', style: `left: ${(px / MAP_W) * 100}%; top: ${py - 14}px`, html: '<svg viewBox="0 0 26 36"><path d="M13 2a6 6 0 0 1 3.5 10.9C19 15 20 18 20 21h-3l3 10H6l3-10H6c0-3 1-6 3.5-8.1A6 6 0 0 1 13 2z"/></svg>' }));
  const key = showKey && el('div', { class: 'legend' }, ...['fight', 'elite', 'event', 'shop', 'camp', 'treasure'].map((t) => el('span', {}, el('span', { class: `node ${t}` }, svg(NODE_ART[t])), NODE_NAMES[t])));
  return {
    scene: el('div', {}, bossAhead(), map, key),
    prompt: run.pos ? 'Choose where to go next' : 'Choose your path, starting at the bottom',
    actions: [button(showKey ? 'Hide the key' : 'Map key', () => ((showKey = !showKey), render()), { kind: 'ghost small' })],
    after: () => {
      // Scroll the scene (not the page) so the next choices are in view.
      requestAnimationFrame(() => {
        const node = document.querySelector('.node.open') || document.querySelector('.node.here');
        const scene = $('scene');
        if (node) scene.scrollTop = node.offsetTop + node.offsetParent.offsetTop - scene.clientHeight / 2;
      });
      if (store.get('tips', {}).map) tip('boss-ahead', `${R.worldOf(run).boss.name} waits at the top of the map with the same three games every time. Find its keys in shops, elites and treasure, and carry copies of its games: each extra copy hits harder there.`);
      tip('map', 'Glowing seals are where you can go. Red seals are elites: hard, but they carry relics.');
    },
  };
}

function go(id) {
  if (!R.enter(run, id)) return;
  sfx.card();
  selected = null;
  result = null;
  save();
  render();
  if (run.screen === 'fight' && run.fight.enemy.tier === 'boss') bossIntro();
}

function bossIntro() {
  const B = R.worldOf(run).boss;
  openDialog({
    title: B.name,
    className: 'story',
    body: el('div', {}, el('p', {}, B.line), el('p', {}, `${B.phases.length} phases, each a different game. ${B.rule || 'What you do in one phase builds the next.'} After the last, it begins again, one rank harder.`)),
    actions: [{ label: 'Face it', value: true, primary: true }],
  });
}

// ---------- Fights ----------

const CROWN = '<svg viewBox="0 0 36 24" class="crown"><path d="M3 21L1 5l9 7 8-10 8 10 9-7-2 16z"/></svg>';
const SWORD = 'M5 19l9-9M14 10l1-5 4-1-1 4-5 1M4 16l4 4';

function foeView(f, { hpFrom = null } = {}) {
  const e = f.enemy;
  const world = R.worldOf(run).id;
  const hp = el('i', { style: `width: ${(100 * (hpFrom ?? e.hp)) / e.maxHp}%` });
  const hpText = el('span', {}, `${hpFrom ?? e.hp} / ${e.maxHp}`);
  const node = el(
    'div',
    { class: `foe ${e.tier}` },
    el(
      'div',
      { class: 'foe-card' },
      e.tier === 'boss' ? el('span', { html: CROWN }) : null,
      el('div', { html: portrait(e.id, world, e.tier) }),
      el('div', { class: 'attack', title: 'Its attack: what a lost round costs you (half if you win it)' }, svg(SWORD), el('b', {}, e.atk)),
    ),
    el(
      'div',
      { class: 'foe-info' },
      el('span', { class: 'foe-tier' }, e.tier === 'boss' ? 'BOSS' : e.tier === 'elite' ? 'ELITE' : `ROUND ${f.round}`),
      el('h2', { class: 'foe-name' }, e.name),
      el('div', { class: 'foe-hp' }, hp, hpText),
      el('p', { class: 'foe-line' }, e.line),
      e.traits.length + e.weak.length + e.resist.length > 0 &&
        el(
          'div',
          { class: 'seals' },
          ...e.traits.map((t) => el('button', { class: 'seal', onclick: () => toast(`${TRAITS[t].name}: ${TRAITS[t].desc}`, { duration: 3500 }) }, el('i'), TRAITS[t].name.toUpperCase())),
          ...e.weak.map((a) => el('button', { class: 'seal weak', onclick: () => toast(`${ATTRS[a].name} cards hit it ×1.5`, { duration: 2500 }) }, el('i'), `WEAK: ${ATTRS[a].name.toUpperCase()}`)),
          ...e.resist.map((a) => el('button', { class: 'seal resist', onclick: () => toast(`${ATTRS[a].name} cards hit it only ×0.5`, { duration: 2500 }) }, el('i'), `RESISTS: ${ATTRS[a].name.toUpperCase()}`)),
        ),
    ),
  );
  node.hpBar = hp;
  node.hpText = hpText;
  return node;
}

function fightScreen() {
  const f = run.fight;
  const foe = foeView(f);
  if (f.pending) {
    return {
      scene: el('div', {}, foe),
      prompt: 'Your last challenge was interrupted. It’s the same one again.',
      actions: [button(`Play ${KINDS[f.pending.kind].name}`, () => launch(f.pending))],
    };
  }
  if (f.enemy.tier === 'boss') {
    const phase = R.bossPhase(run);
    const pv = R.preview(run, 0);
    const pend = R.prepare(run, 0);
    f.pending = null;
    return {
      scene: el(
        'div',
        {},
        foe,
        el(
          'div',
          { class: 'phase' },
          el('p', { class: 'phase-name' }, `Phase ${f.phase + 1} of ${R.worldOf(run).boss.phases.length}: ${phase.name}${f.cycle ? ` (again, rank +${f.cycle})` : ''}`),
          el('p', {}, phase.story),
          pend.spec.bonus && el('p', { class: 'good' }, `+${pend.spec.bonus}s carried over from the last phase`),
          pend.spec.extraColors && el('p', { class: 'bad' }, `+${pend.spec.extraColors} colour${pend.spec.extraColors > 1 ? 's' : ''} for wasted moves`),
          phase.kind === 'four.duel' && f.carry.prev && el('p', { class: pend.spec.first === 'you' ? 'good' : 'bad' }, pend.spec.first === 'you' ? 'You move first.' : 'The Gear moves first.'),
          el('div', { class: 'hand one' }, gameCard(pv.card, { spec: pend.spec, tag: pv.card.borrowed ? 'BORROWED' : null, tagBad: true, cls: 'chosen' })),
        ),
      ),
      prompt: [el('b', {}, phase.name), ` · ${KINDS[phase.kind].blurb}`],
      actions: [button('Play', () => launch(R.prepare(run, 0)))],
    };
  }
  const hand = el('div', { class: 'hand' });
  f.hand.forEach((uid, k) => {
    const pv = R.preview(run, uid);
    const pend = R.prepare(run, uid);
    f.pending = null;
    const c = gameCard(pv.card, {
      spec: pend.spec,
      tag: pv.weak ? 'WEAK SPOT ×1.5' : pv.resist ? 'RESISTED ×0.5' : null,
      tagBad: pv.resist,
      cls: `${selected === uid ? 'chosen' : ''} ${!selected ? 'deal' : ''}`,
      onclick: () => {
        selected = selected === uid ? null : uid;
        sfx.card();
        render();
      },
    });
    c.style.animationDelay = `${k * 90}ms`;
    hand.append(c);
  });
  const card = selected && run.deck.find((c) => c.uid === selected);
  return {
    scene: el('div', {}, foe, hand),
    prompt: card ? [el('b', {}, KINDS[card.kind].name), ` · ${KINDS[card.kind].blurb}`] : 'Pick a card to play against it',
    actions: [
      f.redraws > 0 &&
        button('Redraw', () => {
          R.redraw(run);
          selected = null;
          save();
          render();
        }, { kind: 'alt', sub: 'Loaded Die' }),
      button(card ? 'Play' : 'Pick a card', () => launch(R.prepare(run, selected)), { disabled: !card }),
    ],
    after: () => tip('fight', 'Each card is a game. Win it, and fast, for stars: stars and the card’s mult become damage.'),
  };
}

// The round's tally: chips × mult = damage, counted up like a till.
function resultScreen() {
  const r = result;
  const f = run.fight;
  const foe = foeView(f, { hpFrom: r.before });
  const g = r.grade;
  const head = el('p', { class: `tally-head${g.won ? '' : ' lost'}` }, g.won ? `${'★'.repeat(g.stars)}${'☆'.repeat(3 - g.stars)}  VICTORY` : g.iron ? 'IRON WILL: NOT GOOD ENOUGH' : 'THE ROUND IS LOST');
  // Chips on the left, mult on the right, in the order they count up.
  const line = (l) => el('div', { class: `l ${l.kind}` }, el('span', {}, l.label), el('b', {}, l.kind === 'chips' ? `+${l.n}` : l.kind === 'mult' ? `+${Number(l.n.toFixed(2))}` : `×${Number(l.n.toFixed(2))}`));
  const order = [...r.lines.filter((l) => l.kind === 'chips'), ...r.lines.filter((l) => l.kind !== 'chips')];
  const nodes = order.map(line);
  const lines = el('div', { class: 'tally-lines' }, el('div', {}, ...nodes.filter((_, i) => order[i].kind === 'chips')), el('div', {}, ...nodes.filter((_, i) => order[i].kind !== 'chips')));
  lines.steps = nodes;
  lines.order = order;
  const chips = el('div', { class: 'box chips' }, el('small', {}, 'CHIPS'), el('span', {}, '0'));
  const mult = el('div', { class: 'box mult' }, el('small', {}, 'MULT'), el('span', {}, '0'));
  const total = el('div', { class: 'box total' }, el('small', {}, 'DAMAGE'), el('span', {}, '…'));
  const after = el(
    'div',
    { class: 'tally-after' },
    r.killed && el('p', { class: 'good' }, `${f.enemy.name} falls!`),
    r.coins > 0 && el('p', {}, `+${r.coins} coins from the overkill`),
    r.wind && el('p', {}, 'Second Wind: the blow misses you.'),
    r.taken > 0 && el('p', { class: 'bad' }, `${f.enemy.name} strikes back: −${r.taken} health`),
    r.healed > 0 && el('p', { class: 'good' }, `Bloodstone: +${r.healed} health`),
  );
  after.style.visibility = 'hidden';
  const tally = el('div', { class: 'tally' }, head, lines, el('div', { class: 'tally-sum' }, chips, el('span', { class: 'op' }, '×'), mult, el('span', { class: 'op' }, r.x !== 1 ? `×${Number(r.x.toFixed(2))}` : '='), total), after);
  const next = run.screen;
  const cont = button(next === 'won' ? 'Victory!' : next === 'over' ? 'The end' : next === 'interlude' ? 'Onward' : r.killed ? 'Claim the spoils' : 'Next round', () => {
    result = null;
    selected = null;
    if (next === 'won' || next === 'over') finishRun();
    render();
  });
  cont.disabled = true;
  return {
    scene: el('div', {}, foe, tally),
    prompt: r.killed ? 'The fight is won' : r.dead ? 'Your strength fails you' : `${f.enemy.name} still stands`,
    actions: [cont],
    after: () => countUp({ r, foe, chips, mult, total, lines, after, cont }),
  };
}

async function countUp({ r, foe, chips, mult, total, lines, after, cont }) {
  const set = (box, v) => (box.lastChild.textContent = v);
  let c = 0;
  let m = 0;
  const steps = lines.steps;
  steps.forEach((n) => (n.style.visibility = 'hidden'));
  for (let i = 0; i < lines.order.length; i++) {
    const l = lines.order[i];
    steps[i].style.visibility = 'visible';
    if (l.kind === 'chips') set(chips, (c += l.n));
    else if (l.kind === 'mult') set(mult, Number((m += l.n).toFixed(2)));
    sfx.chip(i * 2);
    await wait(170);
  }
  set(chips, r.chips);
  set(mult, Number(r.mult.toFixed(2)));
  await wait(250);
  set(total, r.damage);
  sfx.hit(r.damage);
  foe.classList.add('hit');
  foe.append(el('div', { class: 'dmg-float' }, r.damage));
  const e = run.fight.enemy;
  foe.hpBar.style.width = `${(100 * e.hp) / e.maxHp}%`;
  foe.hpText.textContent = `${e.hp} / ${e.maxHp}`;
  await wait(700);
  after.style.visibility = 'visible';
  if (r.taken > 0) {
    sfx.hurt();
    for (const [id, cls] of [['hp', 'hurt'], ['table', 'shake']]) {
      $(id).classList.remove(cls);
      void $(id).offsetWidth;
      $(id).classList.add(cls);
    }
  }
  hud();
  if (r.killed && run.screen === 'won') sfx.win();
  cont.disabled = false;
}

// ---------- The challenge frame ----------

function launch(pend, { onDone = null, title = null } = {}) {
  if (!pend || frame) return;
  save();
  const spec = { ...pend.spec };
  const info = KINDS[pend.kind];
  const limit = spec.limit;
  const bar = el('i');
  const clock = el('b', { class: 'clock' }, formatTime(limit));
  let giveUp = false;
  const quit = el('button', {
    class: 'gbtn ghost small',
    onclick: () => {
      if (!giveUp) {
        giveUp = true;
        quit.textContent = 'Sure?';
        setTimeout(() => {
          giveUp = false;
          quit.textContent = 'Give up';
        }, 2500);
        return;
      }
      end({ won: false, gaveUp: true });
    },
  }, 'Give up');
  const iframe = el('iframe', { title: info.name, src: `../${info.game}/#lg=${encodeSpec(spec)}`, allow: 'autoplay' });
  const strip = el('div', { class: 'strip' }, el('div', { class: 'strip-title' }, el('b', {}, title || info.name), el('small', {}, run.fight ? `against ${run.fight.enemy.name}` : 'a test of skill')), clock, quit, el('div', { class: 'timebar' }, bar));
  const box = el('div', { class: 'frame' }, strip, el('div', { class: 'frame-body' }, iframe, el('p', { class: 'frame-loading' }, 'Setting the table…')));
  document.body.append(box);
  document.body.classList.add('framed');
  let started = 0;
  let used = 0;
  let last = 0;
  let p = 0;
  let raf = 0;
  const tick = (t) => {
    if (started) {
      if (document.visibilityState === 'visible') used += t - last;
      last = t;
      const left = Math.max(0, limit * 1000 - used);
      clock.textContent = formatTime(Math.ceil(left / 1000));
      bar.style.width = `${(100 * left) / (limit * 1000)}%`;
      box.classList.toggle('hurry', left < 10_000);
      if (left <= 0) return end({ won: false, timeout: true });
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  const onMessage = (e) => {
    if (e.origin !== location.origin || e.source !== iframe.contentWindow || e.data?.source !== 'longgame') return;
    if (e.data.type === 'ready' && !started) {
      started = performance.now();
      last = started;
      box.classList.add('live');
    } else if (e.data.type === 'progress') p = e.data.p;
    else if (e.data.type === 'done') end(e.data.outcome, 900);
  };
  addEventListener('message', onMessage);
  frame = { box };
  function end(outcome, delay = 0) {
    if (!frame) return;
    removeEventListener('message', onMessage);
    cancelAnimationFrame(raf);
    const out = { p, ...outcome, timeMs: used };
    if (outcome.timeout) box.classList.add('timeout');
    setTimeout(() => {
      box.remove();
      document.body.classList.remove('framed');
      frame = null;
      (onDone || finishRound)(out);
    }, outcome.timeout ? 900 : delay);
  }
}

function finishRound(outcome) {
  const before = run.fight?.enemy.hp;
  const r = R.resolve(run, outcome);
  if (!r) return;
  result = { ...r, before };
  notePlayed(r.kind, r.grade.won);
  if (r.grade.won) ach.unlock('first-round');
  if (r.damage >= 400) ach.unlock('big-hit');
  if ((run.stats.games || []).length >= 5) ach.unlock('polymath');
  if (r.killed) {
    ach.unlock('first-fight');
    const e = run.fight?.enemy;
    if (e?.tier === 'elite') ach.unlock('elite');
    if (e?.tier === 'boss') {
      const rec = records();
      store.set('records', { ...rec, bosses: { ...rec.bosses, [e.id]: (rec.bosses[e.id] || 0) + 1 } });
      ach.unlock({ cartographer: 'boss', archivist: 'archivist', 'great-gear': 'great-gear', 'frost-warden': 'frost-warden', 'last-cabinet': 'last-cabinet' }[e.id]);
      if (!run.fight.hit) ach.unlock('untouched');
    }
  }
  save();
  announce(`${r.grade.won ? 'Won' : 'Lost'} the round. ${r.damage} damage.${r.taken ? ` You take ${r.taken}.` : ''}`);
  render();
}

// ---------- Rewards, shops, camps ----------

function rewardScreen() {
  const r = run.reward;
  const done = (r.tookCard || !r.cards.length) && (r.tookRelic || !r.relics.length);
  const scene = el(
    'div',
    {},
    plaque(
      r.relicPick ? 'Treasure' : 'Spoils of Battle',
      el('p', { class: 'story' }, r.relicPick ? 'A chest under a cairn of stones. Inside, two things worth keeping, and room in your pack for one.' : 'The way is clear. You go through what was left behind.'),
      el('p', { class: 'good' }, `+${r.coins} coins`),
      r.relics.length > 0 && el('h3', {}, r.relicPick ? 'TAKE ONE' : 'A RELIC'),
      ...r.relics.map((id) =>
        relicOption(id, {
          onclick: r.tookRelic
            ? null
            : () => {
                R.takeRelic(run, id);
                if (run.relics.length >= 8) ach.unlock('collector');
                sfx.coin();
                save();
                render();
              },
          taken: r.tookRelic && run.relics.includes(id),
        }),
      ),
      r.cards.length > 0 && el('h3', {}, r.tookCard ? 'ADDED TO YOUR DECK' : 'ADD A CARD'),
      r.cards.length > 0 && el('div', { class: 'deck-grid' }, ...r.cards.map((c, i) => gameCard(c, { cls: r.tookCard ? 'dim' : 'deal', onclick: r.tookCard ? null : () => (R.takeCard(run, i), sfx.card(), save(), render()) }))),
    ),
  );
  return {
    scene,
    prompt: done ? 'Nothing more to take' : r.cards.length && !r.tookCard ? 'Pick a card for your deck, or move on' : 'Take what you want, or move on',
    actions: [button(done ? 'On to the map' : 'Move on', () => (R.leave(run), save(), render()), { kind: done ? '' : 'alt' })],
    after: () => tip('reward', 'A bigger deck gives more choice, but each card turns up less often. Skipping is fine.'),
  };
}

function shopScreen() {
  const s = run.shop;
  const buy = (ok) => {
    if (ok) sfx.coin();
    else sounds.invalid?.();
    save();
    render();
  };
  const price = (n) => el('span', { class: 'price' }, coinIcon(), n);
  const service = (label, desc, cost, can, onclick, done) => el('button', { class: 'option', onclick, disabled: !can || done || null }, el('div', {}, el('b', {}, label), el('p', {}, done ? 'Done' : desc)), !done && price(cost));
  const scene = el(
    'div',
    {},
    plaque(
      'The Peddler',
      el('p', { class: 'story' }, 'A cart under a lantern, piled with odds and ends. “Everything works,” says the peddler. “Mostly.”'),
      el('h3', {}, 'CARDS'),
      el(
        'div',
        { class: 'deck-grid' },
        ...s.cards.map((c, i) => el('div', {}, gameCard(c, { cls: c.sold ? 'dim' : '', onclick: c.sold || run.coins < c.price ? null : () => buy(R.buyCard(run, i)) }), el('p', { class: 'price', style: 'justify-content: center; margin: 14px 0 0' }, ...(c.sold ? ['SOLD'] : [coinIcon(), c.price])))),
      ),
      el('h3', {}, 'RELICS'),
      ...s.relics.map((o, i) => relicOption(o.id, { onclick: () => buy(R.buyRelic(run, i)), price: o.sold ? null : o.price, taken: o.sold, disabled: o.sold || run.coins < o.price })),
      el('h3', {}, 'SERVICES'),
      service(`Heal ${s.heal.amount}`, 'A hot meal and a bandage', s.heal.price, run.coins >= s.heal.price && run.hp < run.maxHp, () => buy(R.buyHeal(run)), false),
      service('Upgrade a card', 'More mult; plays a rank harder', s.upgrade.price, run.coins >= s.upgrade.price, () => ((pickMode = 'upgrade'), render()), s.upgrade.used),
      service('Remove a card', 'A leaner deck', s.remove.price, run.coins >= s.remove.price && run.deck.length > R.HAND, () => ((pickMode = 'remove'), render()), s.remove.used),
    ),
  );
  return { scene, prompt: `Tap anything you can afford to buy it`, actions: [button('Leave the shop', () => (R.leave(run), save(), render()), { kind: 'alt' })] };
}

function pickScreen() {
  const mode = pickMode;
  const prompts = { upgrade: 'Choose a card to upgrade', remove: 'Choose a card to remove', train: 'Choose a card to train', 'event-remove': 'Choose a card to give up', 'event-copy': 'Choose a card to copy' };
  const can = (c) => (mode === 'upgrade' || mode === 'train' ? c.level < MAX_LEVEL : true);
  const done = (c) => {
    if (mode === 'upgrade') R.buyUpgrade(run, c.uid);
    else if (mode === 'remove') R.buyRemove(run, c.uid);
    else if (mode === 'train') R.train(run, c.uid);
    else R.pickCard(run, c.uid);
    pickMode = null;
    sfx.coin();
    save();
    render();
  };
  return {
    scene: el('div', {}, deckGrid(run.deck, done, can)),
    prompt: prompts[mode] + (mode === 'upgrade' || mode === 'train' ? ': more mult, one rank harder' : ''),
    actions: [!mode.startsWith('event') && button('Back', () => ((pickMode = null), render()), { kind: 'alt' })],
  };
}

function campScreen() {
  const done = run.camp.done;
  const scene = el(
    'div',
    {},
    plaque(
      'Camp',
      el('div', { html: FIRE }),
      el('p', { class: 'story' }, done === 'rest' ? 'You sleep by the fire, and wake stronger.' : done === 'train' ? 'You practise until the fire burns low.' : 'A dry hollow and a small fire. There is time for one thing before morning.'),
      !done && el('button', { class: 'option', disabled: run.hp >= run.maxHp || null, onclick: () => (R.rest(run), sfx.coin(), save(), render()) }, el('div', {}, el('b', {}, 'Rest'), el('p', {}, `Heal ${Math.min(R.restAmount(run), run.maxHp - run.hp)} health`))),
      !done && el('button', { class: 'option', disabled: !run.deck.some((c) => c.level < MAX_LEVEL) || null, onclick: () => ((pickMode = 'train'), render()) }, el('div', {}, el('b', {}, 'Train'), el('p', {}, 'Upgrade one card: more mult, one rank harder'))),
    ),
  );
  return { scene, prompt: done ? 'Morning comes' : 'Rest or train, then move on', actions: [button(done ? 'Break camp' : 'Move on', () => (R.leave(run), save(), render()), { kind: done ? '' : 'alt' })] };
}

// ---------- Events ----------

function eventScreen() {
  const e = run.event;
  if (e.pick) {
    pickMode = `event-${e.pick}`;
    return pickScreen();
  }
  const def = EVENTS[e.id];
  const body = [el('p', { class: 'story' }, def.text)];
  let prompt;
  let actions = [];
  if (e.chosen == null) {
    body.push(
      ...def.choices.map((c, i) =>
        el(
          'button',
          {
            class: 'option',
            disabled: !R.canChoose(run, i) || null,
            onclick: () => {
              R.choose(run, i);
              save();
              if (run.event.check) launchCheck();
              else render();
            },
          },
          el('div', {}, el('b', {}, c.label), c.note && el('p', {}, c.note)),
        ),
      ),
    );
    prompt = 'What will you do?';
  } else if (e.check && !e.outcome) {
    body.push(el('div', { class: 'hand one' }, gameCard({ kind: e.check.kind, level: 1 }, { spec: e.check.spec, cls: 'chosen' })));
    prompt = 'A test of skill';
    actions = [button('Play', launchCheck)];
  } else {
    if (e.outcome) body.push(el('h3', {}, e.outcome.won ? 'SUCCESS' : 'FAILURE'));
    body.push(...(e.got || []).map((g) => el('p', { class: /^Lost|^-/.test(g) ? 'bad' : 'good' }, g)));
    if (!(e.got || []).length) body.push(el('p', { class: 'flavour' }, 'You go on your way.'));
    prompt = 'The road goes on';
    actions = [button('Continue', () => (R.leave(run), save(), render()))];
  }
  return { scene: el('div', {}, plaque(def.title, ...body)), prompt, actions };
}

function launchCheck() {
  const c = run.event.check;
  launch(c, {
    title: EVENTS[run.event.id].title,
    onDone: (outcome) => {
      R.resolveCheck(run, outcome);
      if (run.relics.length >= 8) ach.unlock('collector');
      save();
      render();
    },
  });
}

// ---------- Between acts ----------

function interludeScreen() {
  const it = run.interlude;
  const w = R.worldOf(run);
  const next = R.worldOf({ ...run, act: R.actOf(run) + 1 });
  const go = (id) => {
    R.nextAct(run, id);
    if (id && run.relics.length >= 8) ach.unlock('collector');
    save();
    render();
    actIntro();
  };
  const scene = el(
    'div',
    {},
    plaque(
      `${w.boss.name} Falls`,
      el('p', { class: 'story' }, w.victory),
      el('p', { class: 'good' }, `You rest and recover fully (+5 max health) · +${it.coins} coins`),
      it.relics.length > 0 && el('h3', {}, 'A RARE RELIC FOR THE ROAD'),
      ...it.relics.map((id) => relicOption(id, { onclick: () => go(id) })),
    ),
  );
  return { scene, prompt: 'Take a relic, then go on', actions: [button(`On to ${next.name.replace('The ', '')}${it.relics.length ? ' (no relic)' : ''}`, () => go(null), { kind: 'alt' })] };
}

// ---------- The end ----------

function finishRun() {
  if (!run || run.finished) return;
  run.finished = true;
  const s = R.summary(run);
  const rec = records();
  const earned = renownFor(s);
  const next = { ...rec, best: Math.max(rec.best, s.floor), renown: rec.renown + earned, fortune: rec.fortune + (s.fortune || 0) };
  run.renown = { earned, relics: RELIC_UNLOCKS.filter((u) => rec.renown < u.renown && next.renown >= u.renown).map((u) => u.relic), decks: run.decksAtStart ? STARTING_DECKS.filter((d) => d.unlock && !run.decksAtStart.includes(d.id) && deckUnlocked(d, next)).map((d) => d.id) : [] };
  if (s.won) {
    next.wins = rec.wins + 1;
    next.heat = Math.max(rec.heat, Math.min(R.MAX_HEAT, run.heat + 1));
    if (run.length === 'journey') ach.unlock('journey');
    if (run.length === 'rush') ach.unlock('rush');
    if (run.heat >= 1) ach.unlock('heat-1');
    if (run.heat >= 3) ach.unlock('heat-3');
    if (run.heat >= 5) ach.unlock('heat-5');
  }
  if (run.daily) {
    next.daily = { ...rec.daily, [run.daily]: { won: s.won, floor: s.floor } };
    if (run.screen === 'won' || run.screen === 'over') ach.unlock('daily');
  }
  store.set('records', next);
  save();
}

function shareLine() {
  const s = R.summary(run);
  const name = run.daily ? `Daily #${dailyNumber(run.daily, LAUNCH_DAY)}` : 'a seeded run';
  const text = `The Long Game · ${name}${run.length === 'rush' ? ' · boss rush' : s.acts > 1 ? ' · journey' : ''}${run.heat ? ` · heat ${run.heat}` : ''}\n${s.won ? `👑 Beat ${R.worldOf(run).boss.name}${run.length === 'rush' ? ' and won the boss rush' : s.acts > 1 ? ' and won the journey' : ''}` : `🌫️ Fell in ${R.worldOf(run).name}, floor ${run.floor + 1}`}\n⚔️ ${s.rounds} rounds · ⭐ ${s.stars} · best hit ${s.best}`;
  const url = location.origin + location.pathname + buildHash(run.daily ? { d: run.daily } : { s: run.seed, h: run.heat || '', j: run.length === 'journey' ? 1 : run.length === 'rush' ? 'r' : '', w: run.worlds?.[0] || '' });
  return { text, url };
}

function endScreen() {
  if (!run.finished) finishRun();
  const s = R.summary(run);
  const rec = records();
  const tile = (n, label) => el('div', { class: 'tile' }, el('b', {}, n), el('small', {}, label));
  const scene = el(
    'div',
    {},
    plaque(
      s.won ? 'Victory' : 'The Fog Closes In',
      el('p', { class: 'story' }, s.won ? `${R.worldOf(run).victory}${s.acts > 1 ? ' You played the long game, and you won it.' : ''}` : `You fell ${s.acts > 1 ? `in act ${s.act}, ` : ''}on floor ${run.floor + 1} of ${R.worldOf(run).name}. The tale ends here, for now.`),
      el('div', { class: 'tiles' }, tile(s.rounds, 'ROUNDS'), tile(s.stars, 'STARS'), tile(s.best, 'BEST HIT'), tile(s.relics, 'RELICS')),
      run.renown && el('p', { class: 'good' }, `+${run.renown.earned} renown (${rec.renown} in all)`),
      s.won && run.heat < R.MAX_HEAT && rec.heat > run.heat && el('p', { class: 'good' }, `Heat ${run.heat + 1} unlocked: ${R.HEAT[run.heat + 1]}`),
      ...(run.renown?.relics || []).map((id) => el('p', { class: 'good' }, `Unlocked: ${RELIC[id].name}. It can now turn up on the road.`)),
      ...(run.renown?.decks || []).map((id) => el('p', { class: 'good' }, `New starting deck: ${DECK[id].name}. ${DECK[id].desc}`)),
    ),
  );
  return {
    scene,
    prompt: s.won ? 'The long game is won' : 'Every run earns renown',
    actions: [
      button('Share', async () => {
        const { text, url } = shareLine();
        if ((await shareText(text, url)) === 'copied') toast('Copied. Paste it anywhere');
      }, { kind: 'alt' }),
      button('Back to the start', () => {
        run = null;
        view = 'title';
        save();
        render();
      }),
    ],
  };
}

// ---------- Dialogs ----------

function openDeck() {
  if (!run) return;
  openDialog({ title: `Your Deck · ${run.deck.length}`, body: el('div', {}, deckGrid(run.deck), run.relics.length > 0 && el('h3', {}, 'Relics'), ...run.relics.map((id) => relicOption(id))) });
}

function openCodex() {
  const c = codex();
  const rec = records();
  const locked = new Map(RELIC_UNLOCKS.filter((u) => rec.renown < u.renown).map((u) => [u.relic, u.renown]));
  const games = el(
    'div',
    { class: 'codex-list' },
    ...Object.values(KINDS).map((k) => {
      const seen = c.kinds[k.id];
      return el('div', { class: `codex-item${seen ? '' : ' unseen'}` }, gameIcon(k.game), el('div', {}, el('b', {}, k.name), el('small', {}, `${k.gameName} `, attrTags(k.attrs)), el('p', {}, seen ? `Played ${seen.played} · won ${seen.won}` : 'Not in a deck yet')));
    }),
  );
  const relics = el(
    'div',
    { class: 'codex-list' },
    ...RELICS.map((r) => {
      if (c.relics[r.id]) return relicOption(r.id);
      return el('div', { class: 'codex-item unseen' }, el('span', { class: 'relic big' }, '?'), el('div', {}, el('b', {}, locked.has(r.id) ? 'Locked relic' : 'Unknown relic'), el('p', {}, locked.has(r.id) ? `Unlocks at ${locked.get(r.id)} renown` : 'Not found yet')));
    }),
  );
  const foes = el(
    'div',
    { class: 'codex-list' },
    ...WORLDS.flatMap((w) => [
      el('h3', {}, w.name),
      ...[...Object.entries(w.enemies), ...Object.entries(w.elites), [w.boss.id, w.boss]].map(([id, e]) => {
        const met = c.enemies[id] || (id === w.boss.id && rec.bosses[id]);
        const tier = id === w.boss.id ? 'BOSS' : w.elites[id] ? 'ELITE' : '';
        return el('div', { class: `codex-item${met ? '' : ' unseen'}` }, el('div', { class: 'mini', html: portrait(id, w.id) }), el('div', {}, el('b', {}, met ? e.name : '???', tier && el('span', { class: 'rarity rare' }, tier)), el('p', {}, met ? e.line : 'Not met yet')));
      }),
    ]),
  );
  const decks = el(
    'div',
    { class: 'codex-list' },
    ...STARTING_DECKS.map((d) => {
      const open = deckUnlocked(d, rec);
      return el('div', { class: `codex-item${open ? '' : ' unseen'}` }, el('div', {}, el('b', {}, d.name), el('p', {}, open ? `${d.desc} ${d.cards.map((k) => KINDS[k].name).join(', ')}.` : `Locked: ${d.unlock.text}.`)));
    }),
  );
  const panes = { games, relics, foes, decks };
  const body = el('div', { class: 'codex' });
  const tabs = segmented('codex', [['games', 'Games'], ['relics', 'Relics'], ['foes', 'Foes'], ['decks', 'Decks']], 'games', (k) => body.replaceChildren(tabs, panes[k]));
  body.replaceChildren(tabs, games);
  const total = RELICS.length + WORLDS.reduce((n, w) => n + Object.keys(w.enemies).length + Object.keys(w.elites).length + 1, 0);
  openDialog({ title: `Codex · ${Object.keys(c.relics).length + Object.keys(c.enemies).length} of ${total}`, body });
}

function openRecords() {
  const rec = records();
  const tile = (n, label) => el('div', { class: 'tile' }, el('b', {}, n), el('small', {}, label));
  openDialog({
    title: 'Records',
    body: el(
      'div',
      {},
      el('div', { class: 'tiles' }, tile(rec.runs, 'RUNS'), tile(rec.wins, 'WINS'), tile(rec.best, 'BEST FLOOR'), tile(rec.renown, 'RENOWN')),
      el('div', { class: 'tiles' }, tile(rec.heat, 'HEAT'), ...WORLDS.map((w) => tile(rec.bosses[w.boss.id] || 0, w.boss.name.replace('The ', '').toUpperCase()))),
      el('p', {}, `Best floor counts every floor climbed in a run, bosses included: ${R.FLOORS + 1} for a short run, ${3 * (R.ACT_FLOORS + 1)} for a journey, ${3 * (R.RUSH_FLOORS + 1)} for a boss rush.`),
    ),
  });
}

function openHelp() {
  openDialog({
    title: 'How to Play',
    className: 'story',
    body: el(
      'div',
      { class: 'help' },
      el('p', {}, 'Climb the map from the bottom. Every fight is a short challenge in one of the arcade’s games: clear a minefield, crack a lock, feed a snake.'),
      el('p', {}, el('b', {}, 'Your deck is your weapon. '), 'Each round you draw three game cards and play one. How well you do becomes damage: chips (how far you got, the win, a star for speed) × mult (the card’s level and your relics), more if the foe is weak to it.'),
      el('p', {}, el('b', {}, 'Lose a round and the foe strikes. '), 'Win and it strikes back softer: half as hard after one star, a quarter after two, and not at all after three. Run out of health and the tale ends.'),
      el('p', {}, el('b', {}, 'Build as you go. '), 'Relics bend the rules; shops and camps upgrade cards; events offer deals and tests. Upgraded cards hit harder but play a rank harder.'),
      el('p', {}, el('b', {}, 'Bosses are meant to be hard. '), 'Win once to unlock heat, for a harder climb. Hints work in every game but cost a star. Timers too tight? Turn on Relaxed timers in Settings.'),
    ),
  });
}

function openSettings() {
  openDialog({
    title: 'Settings',
    body: el(
      'div',
      {},
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Table'), segmented('theme', [['auto', 'Auto'], ['light', 'Day'], ['dark', 'Night'], ['hallows', 'Hallows'], ['christmas', 'Christmas']], themeId(), pickTheme)),
      toggle('Relaxed timers', settings.get('gentle'), (v) => settings.set('gentle', v), 'Half as much time again on every challenge (from the next run)'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
      el('div', { class: 'menu-row' }, el('button', { class: 'btn', onclick: openHelp }, 'How to play'), view === 'run' && el('button', { class: 'btn', onclick: () => ((view = 'title'), render(), document.querySelector('dialog[open]')?.closeWith?.(null)) }, 'Main menu')),
    ),
  });
}

// ---------- Art ----------

const FIRE = `<svg viewBox="0 0 150 100" class="fire" aria-hidden="true"><path class="flame" d="M75 10c8 16 24 24 24 46a24 24 0 0 1-48 0c0-11 5-17 11-23 0 9 5 15 11 15 0-15-6-24 2-38z"/><path class="flame-2" d="M75 46c4 7 10 11 10 20a10 10 0 0 1-20 0c0-6 4-10 6-13 0 4 2 6 4 6 0-6-2-9 0-13z"/><path class="logs" d="M40 94l70-14M110 94L40 80"/></svg>`;

// ---------- Wiring ----------

$('home-btn').addEventListener('click', () => {
  if (frame) return;
  view = view === 'title' && run ? 'run' : 'title';
  render();
});
$('deck-btn').addEventListener('click', openDeck);
$('settings-btn').addEventListener('click', openSettings);

addHubLink();
registerServiceWorker({
  onUpdateReady: () => toast('A new version is ready', { action: { label: 'Reload', onClick: () => location.reload() } }),
});

// The games a run uses keep themselves cached for offline play, the same
// way the games list saves them.
function saveGamesOffline() {
  const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!('serviceWorker' in navigator) || !secure || navigator.connection?.saveData) return;
  addEventListener('load', () => {
    for (const c of CARTRIDGES) navigator.serviceWorker.register(`../${c.slug}/sw.js`, { scope: `../${c.slug}/` }).catch(() => {});
  });
}
saveGamesOffline();

// Links: #d=2026-12-01 (a daily run) or #s=<seed>&h=<heat> (a friend's run).
function fromLink() {
  const h = parseHash(location.hash);
  if (!h.d && !h.s) return;
  history.replaceState(null, '', location.pathname + location.search);
  const today = dateKey();
  if (h.d && /^\d{4}-\d{2}-\d{2}$/.test(h.d)) {
    const d = h.d > today ? today : h.d;
    if (!records().daily[d]) confirmNew(() => begin({ seed: dailySeed('longgame', d), daily: d }));
  } else if (/^\d+$/.test(h.s)) confirmNew(() => begin({ seed: Number(h.s), heat: Math.min(Number(h.h) || 0, records().heat), length: h.j === 'r' ? 'rush' : h.j ? 'journey' : 'short', world: WORLD[h.w] ? h.w : null }));
}

render();
fromLink();
if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openHelp();
}

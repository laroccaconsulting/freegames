// The Long Game: the screens. Rules live in js/run.js (pure, tested); each
// fight is played by a real game in a frame (core/challenge.js), and its
// result comes back as a message.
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
import { KINDS, LEVELS, ATTRS, CARTRIDGES, cardName, MAX_LEVEL } from './js/catalog.js';
import { RELIC } from './js/relics.js';
import { WORLDS, TRAITS, EVENTS } from './js/worlds.js';
import { STARTING_DECKS, DECK, RELIC_UNLOCKS, renownFor, lockedRelics, nextUnlock, deckUnlocked } from './js/meta.js';
import { RELICS } from './js/relics.js';
import { NODE_ART, NODE_NAMES, RELIC_ART, RELIC_FALLBACK } from './js/art.js';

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

applyTheme(themeId());
watchSystemTheme(() => themeId());
setSoundEnabled(settings.get('sound'));
offerHallows(store, themeId(), () => pickTheme('hallows'));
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
  win: () => sounds.win(),
  tap: () => sounds.place?.(),
};

// ---------- State ----------

let run = loadRun();
let view = run ? 'run' : 'title';
let selected = null; // uid of the card picked in a fight
let result = null; // last round's result, shown until Continue
let frame = null; // the open challenge
let pickMode = null; // 'remove' | 'upgrade' in a shop, 'train' at camp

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

// ---------- Small pieces ----------

const svg = (d, cls = 'art') => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  node.setAttribute('viewBox', '0 0 24 24');
  node.setAttribute('class', cls);
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = `<path d="${d}"/>`;
  return node;
};
const gameIcon = (game) => el('img', { class: 'game-icon', src: `../${game}/icons/icon.svg`, alt: '' });

function relicBadge(id, { big = false } = {}) {
  const r = RELIC[id];
  if (!r) return null;
  const inner = r.game ? gameIcon(r.game) : svg(RELIC_ART[id] || RELIC_FALLBACK);
  return el('button', { class: `relic ${r.rarity}${big ? ' big' : ''}`, 'aria-label': r.name, onclick: () => toast(`${r.name}: ${r.desc}`, { duration: 3200 }) }, inner);
}

function relicRow(id, extra = null) {
  const r = RELIC[id];
  return el('div', { class: 'relic-row' }, relicBadge(id, { big: true }), el('div', {}, el('b', {}, r.name, el('small', { class: `rarity ${r.rarity}` }, r.rarity)), el('p', {}, r.desc)), extra);
}

function attrTags(attrs) {
  return el('span', { class: 'attrs' }, ...attrs.map((a) => el('i', { class: `attr ${a}` }, ATTRS[a].name)));
}

function cardFace(card, { spec = null, note = null, onclick = null, cls = '' } = {}) {
  const info = KINDS[card.kind];
  return el(
    onclick ? 'button' : 'div',
    { class: `card lvl${card.level} ${cls}`, onclick },
    el('div', { class: 'card-top' }, gameIcon(info.game), el('span', { class: 'level' }, LEVELS[card.level].roman)),
    el('b', { class: 'card-name' }, info.name),
    el('small', { class: 'card-game' }, info.gameName),
    attrTags(info.attrs),
    spec && el('p', { class: 'card-spec' }, info.def.describe(spec)),
    spec && el('p', { class: 'card-time' }, `${formatTime(spec.limit)} · ×${LEVELS[card.level].mult} mult`),
    !spec && el('p', { class: 'card-time' }, `×${LEVELS[card.level].mult} mult`),
    note && el('p', { class: 'card-note' }, note),
  );
}

function hpBar(hp, max, cls = '') {
  return el('div', { class: `bar ${cls}` }, el('i', { style: `width: ${Math.max(0, (100 * hp) / max)}%` }), el('span', {}, `${hp} / ${max}`));
}

function section(title, ...children) {
  return el('section', { class: 'panel' }, title && el('h2', {}, title), ...children);
}

// ---------- Top bar ----------

function chrome() {
  const inRun = view === 'run' && run;
  document.body.toggleAttribute('data-run', Boolean(inRun));
  $('vitals').hidden = !inRun;
  $('relic-bar').hidden = !inRun || !run.relics.length;
  if (!inRun) {
    $('title').textContent = 'The Long Game';
    $('subtitle').textContent = 'A roguelite played with every game';
    return;
  }
  const acts = R.actsOf(run);
  const act = acts > 1 ? `${['I', 'II', 'III'][R.actOf(run) - 1]} · ` : '';
  $('title').textContent = run.floor >= R.floorsOf(run) ? `${act}Boss` : run.floor >= 0 ? `${act}Floor ${run.floor + 1}` : acts > 1 ? `Act ${R.actOf(run)}` : 'Setting out';
  $('subtitle').textContent = `${run.daily ? `Daily #${dailyNumber(run.daily, LAUNCH_DAY)}` : R.worldOf(run).name}${run.heat ? ` · heat ${run.heat}` : ''}`;
  $('hp-text').textContent = `${run.hp}/${run.maxHp}`;
  $('hp').classList.toggle('low', run.hp <= run.maxHp * 0.3);
  $('coins').textContent = run.coins;
  $('deck-count').textContent = run.deck.length;
  $('relic-bar').replaceChildren(...run.relics.map((id) => relicBadge(id)));
}

// ---------- Screens ----------

function render() {
  chrome();
  const stage = $('stage');
  stage.scrollTop = 0;
  let screen;
  if (view === 'title' || !run) screen = titleScreen();
  else
    screen = {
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
  stage.replaceChildren(screen);
  stage.dataset.screen = view === 'title' || !run ? 'title' : run.screen;
  if (run?.screen === 'map' && view === 'run') scrollMap();
}

function titleScreen() {
  const rec = records();
  const today = dateKey();
  const daily = rec.daily[today];
  const heatMax = Math.min(R.MAX_HEAT, rec.heat);
  let heat = Math.min(store.get('heat', 0), heatMax);
  let deck = DECK[store.get('deck')] && deckUnlocked(DECK[store.get('deck')], rec) ? store.get('deck') : 'wanderer';
  const deckNote = el('p', { class: 'muted small heat-note' }, DECK[deck].desc);
  const decks = STARTING_DECKS.filter((d) => deckUnlocked(d, rec));
  const nu = nextUnlock(rec.renown);
  const heatNote = el('p', { class: 'muted small heat-note' }, R.HEAT[heat]);
  return el(
    'div',
    { class: 'title-screen' },
    el(
      'div',
      { class: 'hero' },
      el('div', { class: 'hero-art', html: TOWER }),
      el('h2', { class: 'hero-title' }, 'The Long Game'),
      el('p', { class: 'hero-sub' }, 'A roguelite played with every game in the arcade.'),
    ),
    run && el('button', { class: 'btn btn-primary big', onclick: () => ((view = 'run'), render()) }, `Continue · ${run.screen === 'boon' ? 'start' : `${R.actsOf(run) > 1 ? `act ${R.actOf(run)}, ` : ''}${run.floor >= R.floorsOf(run) ? 'the boss' : `floor ${run.floor + 1}`}`}`),
    decks.length > 1 &&
      el(
        'div',
        { class: 'field heat' },
        el('span', { class: 'field-label' }, 'Starting deck'),
        segmented(
          'deck',
          decks.map((d) => [d.id, d.name.replace('The ', '')]),
          deck,
          (v) => {
            deck = v;
            store.set('deck', v);
            deckNote.textContent = DECK[v].desc;
          },
        ),
        deckNote,
      ),
    el(
      'div',
      { class: 'run-kinds' },
      el('button', { class: `btn ${run ? '' : 'btn-primary'} big`, onclick: () => confirmNew(() => begin({ seed: randomSeed(), heat, length: 'journey', deck })) }, el('b', {}, 'Journey'), el('small', {}, 'Three acts, three bosses')),
      el('button', { class: 'btn big', onclick: () => confirmNew(() => begin({ seed: randomSeed(), heat, length: 'short', deck })) }, el('b', {}, 'Short run'), el('small', {}, 'The first act only')),
    ),
    heatMax > 0 &&
      el(
        'div',
        { class: 'field heat' },
        el('span', { class: 'field-label' }, 'Heat'),
        segmented(
          'heat',
          Array.from({ length: heatMax + 1 }, (_, i) => [String(i), String(i)]),
          String(heat),
          (v) => {
            heat = Number(v);
            store.set('heat', heat);
            heatNote.textContent = R.HEAT.slice(1, heat + 1).join(' ') || R.HEAT[0];
          },
        ),
        heatNote,
      ),
    el(
      'button',
      { class: 'btn big', disabled: Boolean(daily), onclick: () => confirmNew(() => begin({ seed: dailySeed('longgame', today), daily: today })) },
      daily ? `Daily #${dailyNumber(today, LAUNCH_DAY)}: ${daily.won ? 'won' : `floor ${daily.floor}`}` : `Daily run #${dailyNumber(today, LAUNCH_DAY)} · one act`,
    ),
    el(
      'div',
      { class: 'title-links' },
      el('button', { class: 'btn', onclick: openHelp }, 'How to play'),
      el('button', { class: 'btn', onclick: openCodex }, 'Codex'),
      el('button', { class: 'btn', onclick: openRecords }, 'Records'),
    ),
    el(
      'div',
      { class: 'renown' },
      el('div', { class: 'renown-head' }, el('b', {}, `Renown ${rec.renown}`), el('small', {}, nu ? `${RELIC[nu.relic].name} at ${nu.renown}` : 'Every relic unlocked')),
      nu && el('div', { class: 'bar renown-bar' }, el('i', { style: `width: ${Math.min(100, (100 * rec.renown) / nu.renown)}%` })),
    ),
    el('p', { class: 'muted small center' }, `${CARTRIDGES.length} games so far. Every new game in the arcade joins the deck.`),
  );
}

function confirmNew(go) {
  if (!run) return go();
  openDialog({
    title: 'Start over?',
    body: el('p', {}, 'Your current run will end.'),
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
    title: R.actsOf(run) > 1 ? `Act ${R.actOf(run)}: ${w.name}` : w.name,
    className: 'story',
    body: el('div', {}, ...w.intro.map((p) => el('p', {}, p))),
    actions: [{ label: R.actOf(run) === 1 ? 'Set out' : 'Go on', value: true, primary: true }],
  });
}

function interludeScreen() {
  const it = run.interlude;
  const w = R.worldOf(run);
  const next = WORLDS[R.actOf(run)];
  const go = (id) => {
    R.nextAct(run, id);
    if (id && run.relics.length >= 8) ach.unlock('collector');
    save();
    render();
    actIntro();
  };
  return el(
    'div',
    { class: 'screen' },
    section(`${w.boss.name} falls`, el('p', {}, w.victory), el('p', { class: 'good' }, `You rest and recover fully (+5 max HP) · +${it.coins} coins`)),
    section(
      'Take a rare relic for the road',
      ...it.relics.map((id) => el('button', { class: 'choice', onclick: () => go(id) }, relicRow(id))),
      !it.relics.length && el('p', { class: 'muted' }, 'You already carry every relic there is.'),
    ),
    el('button', { class: 'btn big', onclick: () => go(null) }, `On to ${next.name}${it.relics.length ? ' (no relic)' : ''}`),
  );
}

function boonScreen() {
  return el(
    'div',
    { class: 'screen' },
    section(
      'Pack for the road',
      el('p', { class: 'muted' }, 'Take one relic to start your build.'),
      ...run.boon.relics.map((id) =>
        el(
          'button',
          {
            class: 'choice',
            onclick: () => {
              R.takeBoon(run, id);
              save();
              render();
            },
          },
          relicRow(id),
        ),
      ),
    ),
    section('Your deck', deckGrid(run.deck)),
  );
}

function deckGrid(cards, onpick = null, filter = () => true) {
  return el('div', { class: 'deck-grid' }, ...cards.map((c) => cardFace(c, { onclick: onpick && filter(c) ? () => onpick(c) : null, cls: onpick && !filter(c) ? 'dim' : '' })));
}

// ---------- Map ----------

const MAP_W = 360;
const ROW_H = 74;
function mapScreen() {
  const floors = run.map.floors;
  const height = (R.floorsOf(run) + 1) * ROW_H + 60;
  const pos = (n) => (n.type === 'boss' ? [MAP_W / 2, 40] : [((n.c + 0.5) / R.COLS) * MAP_W, height - 40 - n.f * ROW_H]);
  const next = new Set(R.choices(run));
  const visited = new Set(run.path);
  const parts = [];
  for (const n of floors.flat()) {
    const [x1, y1] = pos(n);
    for (const id of n.next) {
      const m = R.nodeById(run, id);
      const [x2, y2] = pos(m);
      const walked = visited.has(n.id) && visited.has(id);
      parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="edge${walked ? ' walked' : ''}"/>`);
    }
  }
  const map = el('div', { class: 'map-svg', style: `height: ${height}px`, html: `<svg viewBox="0 0 ${MAP_W} ${height}" width="${MAP_W}" height="${height}">${parts.join('')}</svg>` });
  for (const n of [...floors.flat(), run.map.boss]) {
    const [x, y] = pos(n);
    const state = next.has(n.id) ? 'open' : visited.has(n.id) ? (n.id === run.pos ? 'here' : 'done') : 'closed';
    const node = el(
      'button',
      {
        class: `node ${n.type} ${state}`,
        style: `left: ${(x / MAP_W) * 100}%; top: ${y}px`,
        'aria-label': `${NODE_NAMES[n.type]}${n.type !== 'boss' ? `, floor ${n.f + 1}` : ''}${state === 'open' ? ', go here' : ''}`,
        disabled: state !== 'open',
        onclick: () => go(n.id),
      },
      svg(NODE_ART[n.type]),
    );
    map.append(node);
  }
  const legend = el('div', { class: 'legend' }, ...['fight', 'elite', 'event', 'shop', 'camp', 'treasure'].map((t) => el('span', {}, svg(NODE_ART[t]), NODE_NAMES[t])));
  return el('div', { class: 'map-screen' }, el('div', { class: 'map-wrap' }, map), legend);
}

function scrollMap() {
  requestAnimationFrame(() => {
    const target = document.querySelector('.node.open') || document.querySelector('.node.here');
    target?.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
}

function go(id) {
  if (!R.enter(run, id)) return;
  sfx.tap();
  selected = null;
  result = null;
  save();
  render();
  if (run.screen === 'fight' && run.fight.enemy.tier === 'boss') bossIntro();
}

function bossIntro() {
  const BOSS = R.worldOf(run).boss;
  openDialog({
    title: BOSS.name,
    className: 'story',
    body: el('div', {}, el('p', {}, BOSS.line), el('p', { class: 'muted' }, `${BOSS.phases.length} phases, each a different game. ${BOSS.rule || 'What you do in one phase builds the next.'} After the last, it starts again, one rank harder.`)),
    actions: [{ label: 'Face it', value: true, primary: true }],
  });
}

// ---------- Fights ----------

function enemyPanel(f) {
  const e = f.enemy;
  const boss = e.tier === 'boss';
  return el(
    'section',
    { class: `enemy ${e.tier}` },
    el('div', { class: 'enemy-head' }, el('div', {}, el('small', { class: 'tier' }, boss ? 'Boss' : e.tier === 'elite' ? 'Elite' : `Round ${f.round}`), el('h2', {}, e.name)), el('div', { class: 'intent', title: 'Damage if you lose a round (half if you win it)' }, svg(NODE_ART.fight), el('b', {}, e.atk))),
    hpBar(e.hp, e.maxHp, 'enemy-hp'),
    el('p', { class: 'enemy-line' }, e.line),
    e.traits.length + e.weak.length + e.resist.length > 0 &&
      el(
        'div',
        { class: 'tags' },
        ...e.traits.map((t) => el('button', { class: 'tag trait', onclick: () => toast(`${TRAITS[t].name}: ${TRAITS[t].desc}`, { duration: 3500 }) }, TRAITS[t].name)),
        ...e.weak.map((a) => el('span', { class: 'tag weak' }, `Weak: ${ATTRS[a].name}`)),
        ...e.resist.map((a) => el('span', { class: 'tag resist' }, `Resists: ${ATTRS[a].name}`)),
      ),
  );
}

function fightScreen() {
  const f = run.fight;
  const wrap = el('div', { class: 'screen fight' }, enemyPanel(f));
  if (result) {
    wrap.append(resultPanel(result));
    return wrap;
  }
  if (f.pending) {
    wrap.append(
      section(
        'Interrupted',
        el('p', {}, 'Your last challenge was interrupted. It’s the same challenge again.'),
        el('button', { class: 'btn btn-primary big', onclick: () => launch(f.pending) }, `Play ${KINDS[f.pending.kind].name}`),
      ),
    );
    return wrap;
  }
  if (f.enemy.tier === 'boss') {
    const phase = R.bossPhase(run);
    const pv = R.preview(run, 0);
    const pend = R.prepare(run, 0);
    f.pending = null;
    wrap.append(
      section(
        `Phase ${f.phase + 1}: ${phase.name}${f.cycle ? ` (again, rank +${f.cycle})` : ''}`,
        el('p', {}, phase.story),
        el('div', { class: 'hand one' }, cardFace(pv.card, { spec: pend.spec, note: pv.card.borrowed ? 'Borrowed: you have no card of this game' : null, cls: 'chosen' })),
        pend.spec.bonus && el('p', { class: 'good' }, `+${pend.spec.bonus}s carried over from the last phase`),
        pend.spec.extraColors && el('p', { class: 'bad' }, `+${pend.spec.extraColors} colour${pend.spec.extraColors > 1 ? 's' : ''} for wasted moves`),
        phase.kind === 'four.duel' && f.carry.prev && el('p', { class: pend.spec.first === 'you' ? 'good' : 'bad' }, pend.spec.first === 'you' ? 'You move first.' : 'The Gear moves first.'),
        el('button', { class: 'btn btn-primary big', onclick: () => launch(R.prepare(run, 0)) }, 'Play'),
      ),
    );
    return wrap;
  }
  const hand = el('div', { class: 'hand' });
  for (const uid of f.hand) {
    const pv = R.preview(run, uid);
    const pend = R.prepare(run, uid);
    f.pending = null;
    const note = pv.weak ? 'Weak spot ×1.5' : pv.resist ? 'Resisted ×0.5' : null;
    hand.append(
      cardFace(pv.card, {
        spec: pend.spec,
        note,
        cls: `${selected === uid ? 'chosen' : ''} ${pv.weak ? 'good' : pv.resist ? 'bad' : ''}`,
        onclick: () => {
          selected = uid;
          sfx.tap();
          render();
        },
      }),
    );
  }
  const card = selected && run.deck.find((c) => c.uid === selected);
  wrap.append(
    section(
      null,
      el('p', { class: 'muted small' }, 'Pick a card to play. Played cards rest until the next fight, or until your hand runs dry.'),
      hand,
      card && el('p', { class: 'blurb' }, KINDS[card.kind].blurb),
      el(
        'div',
        { class: 'row' },
        f.redraws > 0 &&
          el('button', {
            class: 'btn',
            onclick: () => {
              R.redraw(run);
              selected = null;
              save();
              render();
            },
          }, 'Loaded Die: redraw'),
        el('button', { class: 'btn btn-primary big', disabled: !card, onclick: () => launch(R.prepare(run, selected)) }, card ? `Play ${KINDS[card.kind].name}` : 'Pick a card'),
      ),
    ),
  );
  return wrap;
}

function resultPanel(r) {
  const g = r.grade;
  const head = g.won ? `${'★'.repeat(g.stars)}${'☆'.repeat(3 - g.stars)} Won` : g.iron ? 'Iron Will: not good enough' : 'Lost the round';
  const lines = el('div', { class: 'lines' });
  const chips = r.lines.filter((l) => l.kind === 'chips');
  const mults = r.lines.filter((l) => l.kind !== 'chips');
  const row = (l) => el('div', { class: `line ${l.kind}` }, el('span', {}, l.label), el('b', {}, l.kind === 'chips' ? `+${l.n}` : l.kind === 'mult' ? `+${Number(l.n.toFixed(2))} mult` : `×${Number(l.n.toFixed(2))}`));
  for (const l of [...chips, ...mults]) lines.append(row(l));
  const total = el('div', { class: 'total' }, el('span', { class: 'eq' }, `${r.chips} × ${Number(r.mult.toFixed(2))}${r.x !== 1 ? ` × ${Number(r.x.toFixed(2))}` : ''}`), el('b', { class: 'dmg' }, r.damage));
  const after = el(
    'div',
    { class: 'after' },
    r.killed && el('p', { class: 'good' }, `${run.fight?.enemy.name || 'The enemy'} falls!`),
    r.coins > 0 && el('p', {}, `+${r.coins} coins from the overkill`),
    r.wind && el('p', {}, 'Second Wind: the hit misses you.'),
    r.taken > 0 && el('p', { class: 'bad' }, `You take ${r.taken} damage.`),
    r.healed > 0 && el('p', { class: 'good' }, `Bloodstone: +${r.healed} HP`),
  );
  const panel = section(
    head,
    lines,
    total,
    after,
    el(
      'button',
      {
        class: 'btn btn-primary big',
        onclick: () => {
          result = null;
          selected = null;
          render();
        },
      },
      'Continue',
    ),
  );
  if (!reduced.matches) {
    [...lines.children].forEach((n, i) => {
      n.style.animationDelay = `${i * 120}ms`;
      setTimeout(() => sfx.chip(i * 2), i * 120);
    });
    total.style.animationDelay = `${lines.children.length * 120 + 100}ms`;
    setTimeout(() => sfx.hit(r.damage), lines.children.length * 120 + 150);
  } else sfx.hit(r.damage);
  return panel;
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
    class: 'btn small',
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
  const strip = el('div', { class: 'strip' }, el('div', { class: 'strip-title' }, el('b', {}, title || info.name), el('small', {}, run.fight ? `vs ${run.fight.enemy.name}` : 'A test of skill')), clock, quit, el('div', { class: 'timebar' }, bar));
  const box = el('div', { class: 'frame' }, strip, el('div', { class: 'frame-body' }, iframe, el('p', { class: 'frame-loading' }, 'Setting up…')));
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
  const r = R.resolve(run, outcome);
  if (!r) return;
  result = r;
  notePlayed(r.kind, r.grade.won);
  if (r.grade.won) ach.unlock('first-round');
  if (r.damage >= 400) ach.unlock('big-hit');
  if ((run.stats.games || []).length >= 5) ach.unlock('polymath');
  if (r.taken) sfx.hurt();
  if (r.killed) {
    ach.unlock('first-fight');
    const e = run.fight?.enemy;
    if (e?.tier === 'elite') ach.unlock('elite');
    if (e?.tier === 'boss') {
      const rec = records();
      store.set('records', { ...rec, bosses: { ...rec.bosses, [e.id]: (rec.bosses[e.id] || 0) + 1 } });
      ach.unlock({ cartographer: 'boss', archivist: 'archivist', 'great-gear': 'great-gear' }[e.id]);
      if (!run.fight.hit) ach.unlock('untouched');
    }
  }
  save();
  announce(`${r.grade.won ? 'Won' : 'Lost'} the round. ${r.damage} damage.${r.taken ? ` You take ${r.taken}.` : ''}`);
  // Stay on the fight screen to show the result, even if the fight ended.
  const next = run.screen;
  if (next !== 'fight') {
    const keep = run.screen;
    run.screen = 'fight';
    render();
    run.screen = keep;
    const btn = document.querySelector('.panel .btn-primary.big');
    btn.onclick = () => {
      result = null;
      if (keep === 'won' || keep === 'over') finishRun();
      render();
    };
    if (keep === 'won') sfx.win();
    return;
  }
  render();
}

// ---------- Rewards, shops, camps ----------

function rewardScreen() {
  const r = run.reward;
  const wrap = el('div', { class: 'screen' });
  wrap.append(section(r.relicPick ? 'Treasure' : 'Victory', el('p', { class: 'coins-line' }, `+${r.coins} coins`)));
  if (r.relics.length) {
    wrap.append(
      section(
        r.relicPick ? 'Take one relic' : 'A relic',
        ...r.relics.map((id) =>
          el(
            'button',
            {
              class: `choice${r.tookRelic ? ' dim' : ''}`,
              disabled: r.tookRelic,
              onclick: () => {
                R.takeRelic(run, id);
                if (run.relics.length >= 8) ach.unlock('collector');
                sfx.coin();
                save();
                render();
              },
            },
            relicRow(id),
          ),
        ),
      ),
    );
  }
  if (r.cards.length) {
    wrap.append(
      section(
        r.tookCard ? 'Card added' : 'Add a card to your deck',
        el('div', { class: 'deck-grid three' }, ...r.cards.map((c, i) => cardFace(c, { cls: r.tookCard ? 'dim' : '', onclick: r.tookCard ? null : () => (R.takeCard(run, i), sfx.coin(), save(), render()) }))),
        !r.tookCard && el('p', { class: 'muted small' }, 'A bigger deck means more choice, but you see each card less often.'),
      ),
    );
  }
  wrap.append(el('button', { class: 'btn btn-primary big', onclick: () => (R.leave(run), save(), render()) }, 'On to the map'));
  return wrap;
}

function shopScreen() {
  const s = run.shop;
  const buy = (ok) => {
    if (ok) sfx.coin();
    else sounds.invalid?.();
    save();
    render();
  };
  if (pickMode) return pickScreen();
  return el(
    'div',
    { class: 'screen' },
    section('The Peddler', el('p', { class: 'muted' }, 'A cart under a lantern. “Everything works. Mostly.”')),
    section('Cards', el('div', { class: 'deck-grid three' }, ...s.cards.map((c, i) => el('div', { class: 'ware' }, cardFace(c, { cls: c.sold ? 'dim' : '' }), el('button', { class: 'btn small', disabled: c.sold || run.coins < c.price, onclick: () => buy(R.buyCard(run, i)) }, c.sold ? 'Sold' : `${c.price} coins`))))),
    section('Relics', ...s.relics.map((o, i) => relicRow(o.id, el('button', { class: 'btn small', disabled: o.sold || run.coins < o.price, onclick: () => buy(R.buyRelic(run, i)) }, o.sold ? 'Sold' : `${o.price}`)))),
    section(
      'Services',
      el('div', { class: 'service' }, el('span', {}, `Heal ${s.heal.amount} HP`), el('button', { class: 'btn small', disabled: run.coins < s.heal.price || run.hp >= run.maxHp, onclick: () => buy(R.buyHeal(run)) }, `${s.heal.price}`)),
      el('div', { class: 'service' }, el('span', {}, 'Upgrade a card'), el('button', { class: 'btn small', disabled: s.upgrade.used || run.coins < s.upgrade.price, onclick: () => ((pickMode = 'upgrade'), render()) }, s.upgrade.used ? 'Done' : `${s.upgrade.price}`)),
      el('div', { class: 'service' }, el('span', {}, 'Remove a card'), el('button', { class: 'btn small', disabled: s.remove.used || run.coins < s.remove.price || run.deck.length <= R.HAND, onclick: () => ((pickMode = 'remove'), render()) }, s.remove.used ? 'Done' : `${s.remove.price}`)),
    ),
    el('button', { class: 'btn btn-primary big', onclick: () => (R.leave(run), save(), render()) }, 'Leave'),
  );
}

function pickScreen() {
  const mode = pickMode;
  const titles = { upgrade: 'Upgrade which card?', remove: 'Remove which card?', train: 'Train which card?', 'event-remove': 'Remove which card?', 'event-copy': 'Copy which card?' };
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
  return el(
    'div',
    { class: 'screen' },
    section(titles[mode], (mode === 'upgrade' || mode === 'train') && el('p', { class: 'muted small' }, 'An upgrade adds mult and plays one rank harder.'), deckGrid(run.deck, done, can)),
    !mode.startsWith('event') && el('button', { class: 'btn big', onclick: () => ((pickMode = null), render()) }, 'Back'),
  );
}

function campScreen() {
  if (pickMode) return pickScreen();
  const done = run.camp.done;
  return el(
    'div',
    { class: 'screen' },
    section(
      'Camp',
      el('div', { class: 'camp-art', html: FIRE }),
      el('p', { class: 'muted' }, done === 'rest' ? 'You sleep by the fire.' : done === 'train' ? 'You practise until the fire burns low.' : 'A dry spot and a small fire. One thing before morning.'),
      !done &&
        el(
          'div',
          { class: 'row' },
          el('button', { class: 'btn big', disabled: run.hp >= run.maxHp, onclick: () => (R.rest(run), save(), render()) }, `Rest: +${Math.min(R.restAmount(run), run.maxHp - run.hp)} HP`),
          el('button', { class: 'btn big', disabled: !run.deck.some((c) => c.level < MAX_LEVEL), onclick: () => ((pickMode = 'train'), render()) }, 'Train a card'),
        ),
    ),
    el('button', { class: 'btn btn-primary big', onclick: () => (R.leave(run), save(), render()) }, done ? 'Break camp' : 'Move on'),
  );
}

// ---------- Events ----------

function eventScreen() {
  const e = run.event;
  if (e.pick) {
    pickMode = `event-${e.pick}`;
    return pickScreen();
  }
  const def = EVENTS[e.id];
  const wrap = el('div', { class: 'screen' }, section(def.title, el('p', {}, def.text)));
  if (e.chosen == null) {
    wrap.append(
      section(
        null,
        ...def.choices.map((c, i) =>
          el(
            'button',
            {
              class: 'choice',
              disabled: !R.canChoose(run, i),
              onclick: () => {
                R.choose(run, i);
                save();
                if (run.event.check) launchCheck();
                else render();
              },
            },
            el('b', {}, c.label),
            c.note && el('small', {}, c.note),
          ),
        ),
      ),
    );
  } else if (e.check && !e.outcome) {
    wrap.append(section('The test', el('p', {}, `${KINDS[e.check.kind].name}: ${KINDS[e.check.kind].def.describe(e.check.spec)}`), el('button', { class: 'btn btn-primary big', onclick: launchCheck }, 'Play')));
  } else {
    wrap.append(
      section(
        e.outcome ? (e.outcome.won ? 'Success' : 'Failure') : null,
        ...(e.got || []).map((g) => el('p', { class: 'got' }, g)),
        !(e.got || []).length && el('p', { class: 'muted' }, 'You go on your way.'),
      ),
      el('button', { class: 'btn btn-primary big', onclick: () => (R.leave(run), save(), render()) }, 'Continue'),
    );
  }
  return wrap;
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

// ---------- The end ----------

function finishRun() {
  if (!run || run.finished) return;
  run.finished = true;
  const s = R.summary(run);
  const rec = records();
  const earned = renownFor(s);
  const next = { ...rec, best: Math.max(rec.best, s.floor), renown: rec.renown + earned, fortune: rec.fortune + (s.fortune || 0) };
  run.renown = { earned, relics: RELIC_UNLOCKS.filter((u) => rec.renown < u.renown && next.renown >= u.renown).map((u) => u.relic), decks: STARTING_DECKS.filter((d) => !(run.decksAtStart || []).includes(d.id) && deckUnlocked(d, next)).map((d) => d.id) };
  if (s.won) {
    next.wins = rec.wins + 1;
    next.heat = Math.max(rec.heat, Math.min(R.MAX_HEAT, run.heat + 1));
    if (R.actsOf(run) > 1) ach.unlock('journey');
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
  const text = `The Long Game · ${name}${s.acts > 1 ? ' · journey' : ''}${run.heat ? ` · heat ${run.heat}` : ''}\n${s.won ? `👑 Beat ${R.worldOf(run).boss.name}${s.acts > 1 ? ' and won the journey' : ''}` : `🌫️ Fell in ${R.worldOf(run).name}, floor ${run.floor + 1}`}\n⚔️ ${s.rounds} rounds · ⭐ ${s.stars} · best hit ${s.best}`;
  const url = location.origin + location.pathname + buildHash(run.daily ? { d: run.daily } : { s: run.seed, h: run.heat || '', j: run.length === 'journey' ? 1 : '' });
  return { text, url };
}

function endScreen() {
  if (!run.finished) finishRun();
  const s = R.summary(run);
  const rec = records();
  return el(
    'div',
    { class: `screen end ${s.won ? 'won' : 'lost'}` },
    section(
      s.won ? 'Victory' : 'The fog closes in',
      el('p', {}, s.won ? R.worldOf(run).victory : `You fell ${s.acts > 1 ? `in act ${s.act}, ` : ''}on floor ${run.floor + 1} of ${R.worldOf(run).name}.`),
      el(
        'div',
        { class: 'stat-grid' },
        el('div', { class: 'stat' }, el('b', {}, s.rounds), el('span', {}, 'Rounds')),
        el('div', { class: 'stat' }, el('b', {}, s.stars), el('span', {}, 'Stars')),
        el('div', { class: 'stat' }, el('b', {}, s.best), el('span', {}, 'Best hit')),
        el('div', { class: 'stat' }, el('b', {}, s.relics), el('span', {}, 'Relics')),
      ),
      s.won && run.heat < R.MAX_HEAT && rec.heat > run.heat && el('p', { class: 'good' }, `Heat ${run.heat + 1} unlocked: ${R.HEAT[run.heat + 1]}`),
      run.renown && el('p', { class: 'coins-line' }, `+${run.renown.earned} renown (${rec.renown} in all)`),
      ...(run.renown?.relics || []).map((id) => el('p', { class: 'good' }, `Unlocked: ${RELIC[id].name}. It can now turn up in runs.`)),
      ...(run.renown?.decks || []).map((id) => el('p', { class: 'good' }, `New starting deck: ${DECK[id].name}. ${DECK[id].desc}`)),
      el('button', {
        class: 'btn share-btn',
        onclick: async () => {
          const { text, url } = shareLine();
          if ((await shareText(text, url)) === 'copied') toast('Copied. Paste it anywhere');
        },
      }, 'Share this run'),
    ),
    el('button', {
      class: 'btn btn-primary big',
      onclick: () => {
        run = null;
        view = 'title';
        save();
        render();
      },
    }, 'Back to the start'),
  );
}

// ---------- Dialogs ----------

function openDeck() {
  if (!run) return;
  openDialog({ title: `Your deck (${run.deck.length})`, body: el('div', {}, deckGrid(run.deck), run.relics.length && el('h3', {}, 'Relics'), ...run.relics.map((id) => relicRow(id))) });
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
      return el('div', { class: `codex-item${seen ? '' : ' unseen'}` }, gameIcon(k.game), el('div', {}, el('b', {}, k.name), el('small', {}, `${k.gameName} · `, attrTags(k.attrs)), el('p', {}, seen ? `Played ${seen.played} · won ${seen.won}` : 'Not in a deck yet')));
    }),
  );
  const relics = el(
    'div',
    { class: 'codex-list' },
    ...RELICS.map((r) => {
      const seen = c.relics[r.id];
      if (seen) return relicRow(r.id);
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
        const tier = id === w.boss.id ? 'Boss' : w.elites[id] ? 'Elite' : '';
        return el('div', { class: `codex-item foe${met ? '' : ' unseen'}` }, el('div', {}, el('b', {}, met ? e.name : '???', tier && el('small', { class: 'rarity rare' }, tier)), el('p', {}, met ? e.line : 'Not met yet')));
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
  const show = (k) => body.replaceChildren(tabs, panes[k]);
  const tabs = segmented('codex', [['games', 'Games'], ['relics', 'Relics'], ['foes', 'Foes'], ['decks', 'Decks']], 'games', show);
  show('games');
  const met = Object.keys(c.relics).length + Object.keys(c.enemies).length;
  openDialog({ title: `Codex · ${met} of ${RELICS.length + Object.keys(WORLDS.reduce((a, w) => ({ ...a, ...w.enemies, ...w.elites }), {})).length} found`, body });
}

function openRecords() {
  const rec = records();
  openDialog({
    title: 'Records',
    body: el(
      'div',
      {},
      el(
        'div',
        { class: 'stat-grid' },
        el('div', { class: 'stat' }, el('b', {}, rec.runs), el('span', {}, 'Runs')),
        el('div', { class: 'stat' }, el('b', {}, rec.wins), el('span', {}, 'Wins')),
        el('div', { class: 'stat' }, el('b', {}, rec.best), el('span', {}, 'Best floor')),
        el('div', { class: 'stat' }, el('b', {}, rec.heat), el('span', {}, 'Heat unlocked')),
        el('div', { class: 'stat' }, el('b', {}, rec.renown), el('span', {}, 'Renown')),
        ...WORLDS.map((w) => el('div', { class: 'stat' }, el('b', {}, rec.bosses[w.boss.id] || 0), el('span', {}, w.boss.name.replace('The ', '')))),
      ),
      el('p', { class: 'muted small' }, `Best floor counts every floor climbed in a run, bosses included: ${R.FLOORS + 1} for a short run, ${3 * (R.ACT_FLOORS + 1)} for a journey.`),
    ),
  });
}

function openHelp() {
  openDialog({
    title: 'How to play',
    body: el(
      'div',
      { class: 'help' },
      el('p', {}, 'Climb the map from the bottom. Every fight is a short challenge in one of the arcade’s games: clear a minefield, crack a lock, feed a snake.'),
      el('p', {}, el('b', {}, 'Your deck is your weapon. '), 'Each fight you draw three game cards and pick one. How well you play becomes damage: chips (progress, the win, stars for speed) × mult (the card’s level, relics) × anything the enemy is weak to.'),
      el('p', {}, el('b', {}, 'Lose a round and you get hit '), '(win it and you’re hit half as hard, unless it falls). Out of HP ends the run.'),
      el('p', {}, el('b', {}, 'Build as you go. '), 'Relics change the rules, shops and camps upgrade cards, events offer deals and tests. Upgraded cards hit harder but play a rank harder.'),
      el('p', {}, el('b', {}, 'The boss is meant to be hard. '), 'Win once to unlock heat, for a harder climb.'),
      el('p', { class: 'muted' }, 'Hints work in every game but cost a star. Timers too tight? Turn on Relaxed timers in Settings.'),
    ),
  });
}

function openSettings() {
  openDialog({
    title: 'Settings',
    body: el(
      'div',
      {},
      el('div', { class: 'field' }, el('span', { class: 'field-label' }, 'Theme'), segmented('theme', [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['hallows', 'Hallows']], themeId(), pickTheme)),
      toggle('Relaxed timers', settings.get('gentle'), (v) => settings.set('gentle', v), 'Half as much time again on every challenge (from the next run)'),
      toggle('Sounds', settings.get('sound'), (v) => settings.set('sound', v)),
      el('div', { class: 'menu-row' }, el('button', { class: 'btn', onclick: openHelp }, 'How to play'), view === 'run' && el('button', { class: 'btn', onclick: () => ((view = 'title'), render(), document.querySelector('dialog[open]')?.close()) }, 'Main menu')),
    ),
  });
}

// ---------- Art ----------

const TOWER = `<svg viewBox="0 0 240 150" aria-hidden="true">
  <defs><linearGradient id="fog" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--fog)" stop-opacity="0"/><stop offset="1" stop-color="var(--fog)" stop-opacity=".9"/></linearGradient></defs>
  <circle cx="186" cy="34" r="16" class="moon"/>
  <path class="hill" d="M0 120 Q60 80 120 100 T240 96 V150 H0z"/>
  <path class="tower" d="M108 100 V46 l12-18 12 18 V100z M114 58h12v10h-12z"/>
  <path class="road" d="M30 150 C70 130 90 118 116 104"/>
  <circle cx="120" cy="63" r="3" class="lamp"/>
  <rect x="0" y="96" width="240" height="54" fill="url(#fog)"/>
</svg>`;
const FIRE = `<svg viewBox="0 0 120 70" aria-hidden="true"><path class="flame" d="M60 8c6 12 18 18 18 34a18 18 0 0 1-36 0c0-8 4-13 8-17 0 7 4 11 8 11 0-11-4-18 2-28z"/><path class="logs" d="M30 64l60-10M90 64L30 54"/></svg>`;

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
  } else if (/^\d+$/.test(h.s)) confirmNew(() => begin({ seed: Number(h.s), heat: Math.min(Number(h.h) || 0, records().heat), length: h.j ? 'journey' : 'short' }));
}

render();
fromLink();
if (!store.get('welcomed')) {
  store.set('welcomed', true);
  openHelp();
}

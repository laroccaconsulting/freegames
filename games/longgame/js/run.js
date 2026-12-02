// A run of The Long Game: map, deck, fights, rewards, shops, camps, events
// and the boss. Pure (no DOM) and seeded, so a run can be replayed from its
// seed and the whole loop is tested in Node. Functions change the run they
// are given; app.js saves it after every step.
//
// run.screen says what the player is looking at:
//   boon → map → fight | event | shop | camp | reward → map … → boss
//   → interlude → the next act's map … → the last boss → won
//   (or over, when HP runs out). A short run is one act; a journey is three.

import { mulberry32, shuffle } from '../core/rng.js';
import { hashSeed } from '../core/golf.js';
import { KINDS, KIND_IDS, LEVELS, MAX_LEVEL } from './catalog.js';
import { RELICS, RELIC, has } from './relics.js';
import { WORLDS, WORLD, EVENTS, SHARED_EVENTS } from './worlds.js';
import { DECK } from './meta.js';

export const VERSION = 1;
export const FLOORS = 12; // a short run's floors (0..11), then the boss
export const ACT_FLOORS = 10; // each act of a journey
export const LENGTHS = { short: 1, journey: 3, rush: 3 };
// A boss rush: three bosses back to back, each after a treasure and a camp.
export const RUSH_FLOORS = 2;
export const COLS = 4;
export const START_HP = 50;
export const STARTER = ['mines.field', 'nonograms.picture', 'sudoku.fill', 'codebreaker.lock', 'snake.pit'];
export const HAND = 3;
// Random cards added to every starting deck.
export const DRIFTERS = 2;

// Heat: optional difficulty, one level unlocked by each win.
export const HEAT = [
  'No heat.',
  'Enemies have 15% more HP.',
  'You start with 42 max HP.',
  'Elites gain Haste.',
  'Shop prices rise by 25%.',
  'The boss is a rank harder and has 20% more HP.',
];
export const MAX_HEAT = HEAT.length - 1;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rng = (run, tag) => mulberry32(hashSeed(`${run.seed}:${tag}`));
const pick = (random, list) => list[Math.floor(random() * list.length)];
const int = (random, lo, hi) => lo + Math.floor(random() * (hi - lo + 1));

// ---------- The map ----------

// Paths climb from floor 0 to floor 11, moving at most one column per floor
// and never crossing; every top node leads to the boss.
export function makeMap(seed, FLOORS = 12, act = 1) {
  const random = mulberry32(hashSeed(act === 1 ? `${seed}:map` : `${seed}:map:${act}`));
  const nodes = new Map();
  const edges = new Set();
  const starts = shuffle([...Array(COLS).keys()], random);
  for (let p = 0; p < 6; p++) {
    let c = p < COLS ? starts[p] : Math.floor(random() * COLS);
    for (let f = 0; f < FLOORS; f++) {
      if (!nodes.has(`${f}:${c}`)) nodes.set(`${f}:${c}`, { id: `${f}:${c}`, f, c, next: [] });
      if (f === FLOORS - 1) break;
      let nc = clamp(c + pick(random, [-1, 0, 1]), 0, COLS - 1);
      if (nc !== c && edges.has(`${f}:${nc}>${f + 1}:${c}`)) nc = c; // no crossing
      edges.add(`${f}:${c}>${f + 1}:${nc}`);
      c = nc;
    }
  }
  for (const e of edges) {
    const [a, b] = e.split('>');
    nodes.get(a).next.push(b);
  }
  for (const n of nodes.values()) {
    n.next.sort();
    if (n.f === FLOORS - 1) n.next = ['boss'];
    n.type = nodeType(n, random, FLOORS);
  }
  const floors = Array.from({ length: FLOORS }, (_, f) => [...nodes.values()].filter((n) => n.f === f).sort((a, b) => a.c - b.c));
  return { floors, boss: { id: 'boss', f: FLOORS, c: 1.5, type: 'boss', next: [] } };
}

// The road to each boss in a rush: a treasure (its key, or a relic), then
// a camp, then the boss.
export function rushMap() {
  return {
    floors: [[{ id: '0:1', f: 0, c: 1.5, type: 'treasure', next: ['1:1'] }], [{ id: '1:1', f: 1, c: 1.5, type: 'camp', next: ['boss'] }]],
    boss: { id: 'boss', f: RUSH_FLOORS, c: 1.5, type: 'boss', next: [] },
  };
}
const mapFor = (run, act) => (run.length === 'rush' ? rushMap() : makeMap(run.seed, run.length === 'journey' ? ACT_FLOORS : FLOORS, act));

function nodeType({ f }, random, FLOORS) {
  if (f === 0) return 'fight';
  if (f === Math.floor(FLOORS / 2)) return 'treasure';
  if (f === FLOORS - 1) return 'camp';
  const roll = random();
  if (f >= 4 && roll < 0.14) return 'elite';
  if (f >= 3 && roll < 0.25) return 'shop';
  if (f >= 4 && f !== FLOORS - 2 && roll < 0.36) return 'camp';
  if (roll < 0.6) return 'event';
  return 'fight';
}

export const floorsOf = (run) => run.map.floors.length;
export const actOf = (run) => run.act || 1;
export const actsOf = (run) => LENGTHS[run.length] || 1;
// The world of the current act. Older saves have no run.worlds: they went
// Vale, Library, Foundry.
export const worldOf = (run) => WORLD[run.worlds?.[actOf(run) - 1]] || WORLDS[actOf(run) - 1];

// The worlds of a run: the chosen one first (or one picked by the seed),
// then, for a journey, two more in a seeded order.
export function worldsFor(seed, length = 'short', first = null) {
  const random = mulberry32(hashSeed(`${seed}:worlds`));
  const ids = WORLDS.map((w) => w.id);
  const lead = WORLD[first] ? first : ids[Math.floor(random() * ids.length)];
  return [lead, ...shuffle(ids.filter((id) => id !== lead), random)].slice(0, LENGTHS[length] || 1);
}

export const nodeById = (run, id) => (id === 'boss' ? run.map.boss : run.map.floors.flat().find((n) => n.id === id));

// Where the player can go next.
export function choices(run) {
  if (run.screen !== 'map') return [];
  if (!run.pos) return run.map.floors[0].map((n) => n.id);
  return nodeById(run, run.pos).next;
}

// ---------- A new run ----------

// deck: a starting deck id (meta.js); locked: relic ids not yet unlocked,
// which never turn up in this run.
export function newRun({ seed, heat = 0, daily = null, length = 'short', deck = 'wanderer', locked = [], world = null }) {
  const start = DECK[deck] || DECK.wanderer;
  const maxHp = heat >= 2 ? 42 : START_HP;
  const run = {
    v: VERSION,
    seed,
    heat: clamp(heat, 0, MAX_HEAT),
    daily,
    hp: maxHp,
    maxHp,
    coins: start.coins ?? 30,
    start: start.id,
    deck: start.cards.map((kind, i) => ({ uid: i + 1, kind, level: 1 })),
    nextUid: start.cards.length + 1,
    relics: start.relic ? [start.relic] : [],
    locked: locked.filter((id) => RELIC[id]),
    length: LENGTHS[length] ? length : 'short',
    act: 1,
    worlds: worldsFor(seed, length, world),
    map: null,
    pos: null,
    floor: -1,
    path: [],
    seen: [],
    streak: 0,
    screen: 'boon',
    stats: { rounds: 0, wins: 0, stars: 0, damage: 0, best: 0, fights: 0, games: [] },
  };
  run.map = mapFor(run, 1);
  // Two strangers join the starting deck, so every run meets different games.
  // One of them, if the deck has none of the boss's games yet, is a game the
  // first boss will ask for, so every world starts with a way in.
  const drift = rng(run, 'drifters');
  const bossKinds = worldOf(run).boss.phases.map((p) => p.kind).filter((k) => !start.cards.includes(k));
  const lead = bossKinds.length === worldOf(run).boss.phases.length ? [shuffle(bossKinds, drift)[0]] : [];
  for (const kind of [...lead, ...shuffle(KIND_IDS.filter((k) => !start.cards.includes(k) && !lead.includes(k)), drift)].slice(0, DRIFTERS)) addCard(run, kind, 1);
  // A first relic to start the build: one of three.
  const random = rng(run, 'boon');
  run.boon = { relics: shuffle(RELICS.filter((r) => r.rarity === 'common' && !run.relics.includes(r.id) && !run.locked.includes(r.id)).map((r) => r.id), random).slice(0, 3) };
  return run;
}

export function takeBoon(run, id) {
  if (run.screen !== 'boon' || !run.boon.relics.includes(id)) return false;
  run.relics.push(id);
  run.boon = null;
  run.screen = 'map';
  return true;
}

// ---------- Moving ----------

export function enter(run, id) {
  if (!choices(run).includes(id)) return false;
  const node = nodeById(run, id);
  run.pos = id;
  run.floor = node.f;
  run.path.push(id);
  if (node.type === 'fight' || node.type === 'elite' || node.type === 'boss') startFight(run, node.type);
  else if (node.type === 'event') startEvent(run);
  else if (node.type === 'shop') startShop(run);
  else if (node.type === 'camp') {
    run.camp = { done: false };
    run.screen = 'camp';
  } else if (node.type === 'treasure') {
    const random = rng(run, `treasure:${run.floor}`);
    const key = pickKey(run, random);
    run.reward = { coins: gain(run, int(random, 15, 25)), cards: [], relics: key ? [key, ...randomRelics(run, random, 1)] : randomRelics(run, random, 2), relicPick: true };
    run.screen = 'reward';
  }
  return true;
}

// ---------- Fights ----------

const baseRank = (run) => actOf(run) + Math.floor(Math.max(0, run.floor) * 0.45);
const ACT_HP = [1, 1.35, 1.8];
const BOSS_RANK = [5, 6, 7];
const RUSH_RANK = [3, 4, 5];
const RUSH_HP = 0.75;
// A boss is written for its world's tier (1–3); met in another act, its HP
// and attack scale to match.
const BOSS_HP = [1, 1.25, 1.7];
const BOSS_ATK = [1, 1.28, 1.57];

function startFight(run, tier) {
  const random = rng(run, `enemy:${run.floor}`);
  const grow = (1 + 0.08 * Math.max(0, run.floor)) * ACT_HP[actOf(run) - 1];
  const hpHeat = run.heat >= 1 ? 1.15 : 1;
  const world = worldOf(run);
  let enemy;
  if (tier === 'boss') {
    const BOSS = world.boss;
    const t = (world.tier || 1) - 1;
    const a = actOf(run) - 1;
    // In act one, a boss whose games the starting deck lacks is a little
    // weaker: there has been less of the road to practise on.
    const rush = run.length === 'rush';
    const missing = a === 0 || rush ? BOSS.phases.filter((p) => !(DECK[run.start] || DECK.wanderer).cards.includes(p.kind)).length : 0;
    // A rush meets its bosses with a fresh deck: they come in a little lighter.
    const hp = ((BOSS.hp * BOSS_HP[a]) / BOSS_HP[t]) * (1 - 0.07 * missing) * (rush ? RUSH_HP : 1);
    enemy = { id: BOSS.id, name: BOSS.name, line: BOSS.line, tier, maxHp: Math.round(hp * hpHeat * (run.heat >= 5 ? 1.2 : 1)), atk: Math.round((BOSS.atk * BOSS_ATK[a]) / BOSS_ATK[t]), weak: [], resist: [], traits: [] };
  } else {
    const table = tier === 'elite' ? world.elites : world.enemies;
    const pool = Object.keys(table).filter((id) => id !== run.lastEnemy);
    const id = pick(random, pool);
    const base = table[id];
    const traits = [...(base.traits || [])];
    if (tier === 'elite' && run.heat >= 3 && !traits.includes('haste')) traits.push('haste');
    enemy = { id, name: base.name, line: base.line, tier, maxHp: Math.round(base.hp * grow * hpHeat), atk: Math.round(base.atk + run.floor * 0.4 + 2 * (actOf(run) - 1)), weak: base.weak, resist: base.resist, traits };
    run.lastEnemy = id;
  }
  enemy.hp = enemy.maxHp;
  run.fight = { enemy, round: 1, used: [], hand: [], redraws: has(run, 'loaded-die') ? 1 : 0, draws: 0, inkUsed: false, windUsed: false, phase: 0, cycle: 0, carry: {}, last: null, pending: null };
  run.stats.fights++;
  run.screen = 'fight';
  if (tier !== 'boss') drawHand(run);
}

function drawHand(run) {
  const f = run.fight;
  let avail = run.deck.filter((c) => !f.used.includes(c.uid));
  if (avail.length < Math.min(HAND, run.deck.length)) {
    f.used = [];
    avail = run.deck.slice();
  }
  const random = rng(run, `hand:${run.floor}:${f.round}:${f.draws}`);
  f.hand = shuffle(avail.map((c) => c.uid), random).slice(0, HAND);
}

// Loaded Die: a new hand, once per fight.
export function redraw(run) {
  const f = run.fight;
  if (!f || f.redraws <= 0 || f.enemy.tier === 'boss') return false;
  f.redraws--;
  f.draws++;
  drawHand(run);
  return true;
}

export const bossPhase = (run) => worldOf(run).boss.phases[run.fight.phase];

// The card a boss phase is played with: your best card of that game, or a
// borrowed level I card if you have none.
export function bossCard(run) {
  const kind = bossPhase(run).kind;
  const mine = run.deck.filter((c) => c.kind === kind).sort((a, b) => b.level - a.level)[0];
  return mine || { uid: 0, kind, level: 1, borrowed: true };
}

const seedFor = (run, tag) => hashSeed(`${run.seed}:${run.floor}:${tag}`);

// Build the challenge for a card in hand (or the boss's phase). Returns the
// spec to play; the run remembers it until resolve().
export function prepare(run, uid) {
  const f = run.fight;
  const boss = f.enemy.tier === 'boss';
  const card = boss ? bossCard(run) : run.deck.find((c) => c.uid === uid && f.hand.includes(uid));
  if (!card) return null;
  const info = KINDS[card.kind];
  const traits = f.enemy.traits;
  let rank;
  let spec;
  const seed = seedFor(run, `${f.round}:${card.kind}`);
  if (boss) {
    rank = clamp((run.length === 'rush' ? RUSH_RANK : BOSS_RANK)[actOf(run) - 1] + f.cycle + (run.heat >= 5 ? 1 : 0), 1, 10);
    spec = bossPhase(run).make({ rank, seed, carry: f.carry });
  } else {
    rank = clamp(baseRank(run) + (f.enemy.tier === 'elite' ? 1 : 0) + LEVELS[card.level].rank, 1, 10);
    spec = info.def.make(rank, seed, { fog: traits.includes('fog'), silence: traits.includes('silence') });
  }
  spec = applyRules(run, spec, card, traits);
  f.pending = { uid: card.uid, kind: card.kind, level: card.level, rank, spec };
  return f.pending;
}

function applyRules(run, spec, card, traits) {
  let s = { ...spec };
  if (traits.includes('silence')) s.silence = true;
  if (traits.includes('haste')) s.limit = Math.round(s.limit * 0.7);
  for (const id of run.relics) if (RELIC[id]?.spec) s = RELIC[id].spec(s, { run, card });
  if (run.gentle) s.limit = Math.round(s.limit * 1.5);
  return s;
}

// What a card would do, for the hand display: name, rank, limit, mult.
export function preview(run, uid) {
  const f = run.fight;
  const boss = f.enemy.tier === 'boss';
  const card = boss ? bossCard(run) : run.deck.find((c) => c.uid === uid);
  const info = KINDS[card.kind];
  const weak = info.attrs.some((a) => f.enemy.weak.includes(a));
  const resist = info.attrs.some((a) => f.enemy.resist.includes(a));
  return { card, info, weak, resist, mult: LEVELS[card.level].mult };
}

// A damage breakdown: chips × mult × multipliers.
export function breakdown() {
  const b = {
    lines: [],
    chips: 0,
    mult: 0,
    x: 1,
    chip(label, n) {
      if (!n) return;
      b.chips += n;
      b.lines.push({ kind: 'chips', label, n });
    },
    add(label, n) {
      if (!n) return;
      b.mult += n;
      b.lines.push({ kind: 'mult', label, n });
    },
    times(label, x) {
      if (x === 1) return;
      b.x *= x;
      b.lines.push({ kind: 'x', label, n: x });
    },
    get total() {
      return Math.round(b.chips * b.mult * b.x);
    },
  };
  return b;
}

// Grade a challenge outcome with the card's cartridge and the run's rules.
function gradeOutcome(run, pend, outcome, traits = []) {
  const info = KINDS[pend.kind];
  const free = has(run, 'inkwell') && run.fight && !run.fight.inkUsed ? 1 : 0;
  if (free && outcome.hints > 0) run.fight.inkUsed = true;
  let grade = info.def.grade(pend.spec, { ...outcome, freeHints: free });
  if (grade.won && grade.stars === 1 && has(run, 'four-leaf')) grade = { ...grade, stars: 2, clover: true };
  if (grade.won && grade.stars < 2 && traits.includes('iron')) grade = { won: false, stars: 0, p: 0.9, iron: true };
  return grade;
}

// The player finished (or gave up on) the pending challenge.
// outcome: { won, p, hints, timeMs, ...game extras, carry }.
export function resolve(run, outcome) {
  const f = run.fight;
  const pend = f?.pending;
  if (!pend) return null;
  const info = KINDS[pend.kind];
  const enemy = f.enemy;
  const grade = gradeOutcome(run, pend, outcome, enemy.traits);
  const b = breakdown();
  b.chip('Progress', 10 + Math.round(40 * grade.p));
  if (grade.won) {
    b.chip('Win', 20);
    b.chip(`${'★'.repeat(grade.stars)}`, STAR_CHIPS * grade.stars);
  }
  b.add(`Card ${LEVELS[pend.level].roman}`, LEVELS[pend.level].mult);
  if (enemy.tier === 'boss' && drilled(run, pend.kind)) b.add('Drilled', DRILL * drilled(run, pend.kind));
  if (info.attrs.some((a) => enemy.weak.includes(a))) b.times('Weak spot', 1.5);
  if (info.attrs.some((a) => enemy.resist.includes(a))) b.times('Resisted', 0.5);
  if (enemy.traits.includes('haste')) b.times('Haste', 1.25);
  if (enemy.traits.includes('silence')) b.times('Silence', 1.1);
  const ctx = { run, fight: f, card: pend, info, grade, round: f.round };
  run.streak = grade.won ? run.streak + 1 : 0;
  for (const id of run.relics) RELIC[id]?.score?.(b, ctx);
  const damage = b.total;

  const before = enemy.hp;
  enemy.hp = Math.max(0, enemy.hp - damage);
  const killed = enemy.hp === 0;
  run.stats.rounds++;
  run.stats.damage += damage;
  run.stats.best = Math.max(run.stats.best, damage);
  if (grade.won) {
    run.stats.wins++;
    run.stats.stars += grade.stars;
    if (!run.stats.games) run.stats.games = [];
    if (!run.stats.games.includes(info.game)) run.stats.games.push(info.game);
    if (info.attrs.includes('fortune')) run.stats.fortune = (run.stats.fortune || 0) + 1;
  }
  const result = { kind: pend.kind, grade, lines: b.lines, chips: b.chips, mult: b.mult, x: b.x, damage, killed, taken: 0, healed: 0, coins: 0, dead: false };

  if (enemy.tier === 'boss') {
    f.carry[bossPhase(run).id] = outcome.carry || null;
    // What the next phase may build on: how this one went.
    f.carry.prev = { won: grade.won, timeLeft: Math.max(0, pend.spec.limit - (outcome.timeMs || 0) / 1000), moves: outcome.moves ?? outcome.steps ?? outcome.guesses, par: outcome.par, hints: outcome.hints || 0, extra: Boolean(outcome.extra) };
    f.phase = (f.phase + 1) % worldOf(run).boss.phases.length;
    if (f.phase === 0) {
      f.cycle++;
      f.carry = { prev: f.carry.prev };
    }
  } else f.used.push(pend.uid);
  f.pending = null;
  f.round++;

  if (killed) {
    if (has(run, 'butchers-ledger')) result.coins = gain(run, Math.floor((damage - before) / 4));
    win(run, enemy);
  } else {
    let taken = Math.round(enemy.atk * (grade.won ? STRIKE_ON_WIN[grade.stars] : LOSS_STRIKE - 0.3 * grade.p));
    if (taken > 0 && has(run, 'second-wind') && !f.windUsed) {
      f.windUsed = true;
      taken = 0;
      result.wind = true;
    }
    for (const id of run.relics) if (taken > 0 && RELIC[id]?.hurt) taken = RELIC[id].hurt(taken, ctx);
    run.hp = Math.max(0, run.hp - taken);
    result.taken = taken;
    if (taken > 0) f.hit = true;
    if (run.hp === 0) {
      result.dead = true;
      run.screen = 'over';
    } else drawHand(run);
  }
  if (!result.dead) {
    let heal = 0;
    for (const id of run.relics) heal += RELIC[id]?.heal?.(ctx) || 0;
    result.healed = Math.min(heal, run.maxHp - run.hp);
    run.hp += result.healed;
  }
  f.last = result;
  return result;
}

// Stars are worth chips, and a clean win keeps the foe from striking back:
// a 3-star win takes no hit, 2 stars a quarter, 1 star half.
export const STAR_CHIPS = 15;
export const STRIKE_ON_WIN = [1, 0.5, 0.25, 0];
// A loss strikes in full, softened a little by how far you got.
export const LOSS_STRIKE = 1.2;

function win(run, enemy) {
  const random = rng(run, `reward:${run.floor}`);
  if (enemy.tier === 'boss') {
    run.fight.won = true;
    run.stats.bosses = (run.stats.bosses || 0) + 1;
    if (actOf(run) >= actsOf(run)) {
      run.screen = 'won';
      return;
    }
    // Between acts: grow a little, heal fully and pick a rare relic.
    run.maxHp += 5;
    const healed = run.maxHp - run.hp;
    run.hp = run.maxHp;
    run.interlude = { relics: randomRelics(run, random, 3, 'rare'), healed, coins: gain(run, 40) };
    run.screen = 'interlude';
    return;
  }
  const elite = enemy.tier === 'elite';
  run.reward = {
    coins: gain(run, elite ? int(random, 28, 38) : int(random, 12, 18)),
    cards: cardOffers(run, random, elite),
    relics: elite ? (bossKeys(run).length && random() < 0.6 ? [pickKey(run, random)] : randomRelics(run, random, 1)) : [],
    relicPick: false,
  };
  run.screen = 'reward';
}

function gain(run, n) {
  let v = n;
  for (const id of run.relics) if (RELIC[id]?.coins) v = RELIC[id].coins(v);
  run.coins += v;
  return v;
}

function cardOffers(run, random, better = false) {
  // Games you don't carry yet come first, so offers keep bringing new ones.
  const owned = new Set(run.deck.map((c) => c.kind));
  const mixed = shuffle(KIND_IDS.slice(), random);
  const kinds = [...mixed.filter((k) => !owned.has(k)), ...mixed.filter((k) => owned.has(k))];
  // Practice: sometimes one of the offers is a game the boss will ask for.
  if (random() < 0.3) {
    const boss = shuffle(worldOf(run).boss.phases.map((p) => p.kind), random).find((k) => !kinds.slice(0, 2).includes(k));
    if (boss) kinds[2] = boss;
  }
  const out = [];
  for (let i = 0; i < 3; i++) {
    const level = (better && i === 0) || (run.floor >= 5 && random() < 0.25) ? 2 : 1;
    out.push({ kind: kinds[i % kinds.length], level });
  }
  return out;
}

function randomRelics(run, random, n, rarity = null) {
  const pool = RELICS.filter((r) => r.rarity !== 'key' && !run.relics.includes(r.id) && !run.locked?.includes(r.id) && (!rarity || r.rarity === rarity)).map((r) => r.id);
  return shuffle(pool, random).slice(0, n);
}

// ---------- Preparing for the boss ----------

// This act's boss keys the run doesn't hold yet.
export function bossKeys(run) {
  const boss = worldOf(run).boss.id;
  return RELICS.filter((r) => r.rarity === 'key' && r.boss === boss && !run.relics.includes(r.id)).map((r) => r.id);
}
const pickKey = (run, random) => shuffle(bossKeys(run), random)[0] || null;

// Extra copies of a phase's game in the deck: practice that pays in the fight.
export function drilled(run, kind) {
  const n = run.deck.filter((c) => c.kind === kind).length;
  return Math.max(0, Math.min(DRILL_MAX, n - 1));
}
export const DRILL = 0.25;
const DRILL_MAX = 4;

// ---------- Between acts ----------

export function nextAct(run, relicId = null) {
  if (run.screen !== 'interlude') return false;
  if (relicId && run.interlude.relics.includes(relicId)) run.relics.push(relicId);
  run.act = actOf(run) + 1;
  run.map = mapFor(run, run.act);
  run.pos = null;
  run.floor = -1;
  run.path = [];
  run.fight = null;
  run.interlude = null;
  run.lastEnemy = null;
  run.screen = 'map';
  return true;
}

// ---------- Rewards ----------

export function takeCard(run, i) {
  const offer = run.reward?.cards[i];
  if (!offer || run.reward.tookCard) return false;
  addCard(run, offer.kind, offer.level);
  run.reward.tookCard = true;
  return true;
}

export function takeRelic(run, id) {
  if (!run.reward?.relics.includes(id) || run.reward.tookRelic) return false;
  run.relics.push(id);
  if (id === 'loaded-die' && run.fight) run.fight.redraws++;
  run.reward.tookRelic = true;
  return true;
}

export function addCard(run, kind, level = 1) {
  const card = { uid: run.nextUid++, kind, level };
  run.deck.push(card);
  return card;
}

export function leave(run) {
  if (['reward', 'shop', 'camp', 'event'].includes(run.screen)) {
    run.reward = null;
    run.shop = null;
    run.camp = null;
    run.event = null;
    run.fight = null;
    run.screen = 'map';
    return true;
  }
  return false;
}

// ---------- Shops ----------

const price = (run, n) => Math.round(n * (run.heat >= 4 ? 1.25 : 1));

function startShop(run) {
  const random = rng(run, `shop:${run.floor}`);
  const offers = cardOffers(run, random, true);
  run.shop = {
    cards: offers.map((c) => ({ ...c, price: price(run, c.level === 2 ? 58 : 32), sold: false })),
    relics: [pickKey(run, random), ...randomRelics(run, random, 3)]
      .filter(Boolean)
      .slice(0, 3)
      .map((id) => ({ id, price: price(run, { rare: 115, key: 65 }[RELIC[id].rarity] || 75), sold: false })),
    heal: { amount: 15, price: price(run, 25) },
    remove: { price: price(run, 45), used: false },
    upgrade: { price: price(run, 50), used: false },
  };
  run.screen = 'shop';
}

function pay(run, n) {
  if (run.coins < n) return false;
  run.coins -= n;
  return true;
}

export function buyCard(run, i) {
  const o = run.shop?.cards[i];
  if (!o || o.sold || !pay(run, o.price)) return false;
  o.sold = true;
  addCard(run, o.kind, o.level);
  return true;
}

export function buyRelic(run, i) {
  const o = run.shop?.relics[i];
  if (!o || o.sold || !pay(run, o.price)) return false;
  o.sold = true;
  run.relics.push(o.id);
  return true;
}

export function buyHeal(run) {
  const o = run.shop?.heal;
  if (!o || run.hp >= run.maxHp || !pay(run, o.price)) return false;
  run.hp = Math.min(run.maxHp, run.hp + o.amount);
  o.price = Math.round(o.price * 1.5);
  return true;
}

export function buyRemove(run, uid) {
  const o = run.shop?.remove;
  if (!o || o.used || run.deck.length <= HAND || !run.deck.some((c) => c.uid === uid) || !pay(run, o.price)) return false;
  o.used = true;
  run.deck = run.deck.filter((c) => c.uid !== uid);
  return true;
}

export function buyUpgrade(run, uid) {
  const o = run.shop?.upgrade;
  const card = run.deck.find((c) => c.uid === uid);
  if (!o || o.used || !card || card.level >= MAX_LEVEL || !pay(run, o.price)) return false;
  o.used = true;
  card.level++;
  return true;
}

// ---------- Camps ----------

export const restAmount = (run) => Math.round(run.maxHp * 0.3);

export function rest(run) {
  if (run.screen !== 'camp' || run.camp.done) return false;
  run.hp = Math.min(run.maxHp, run.hp + restAmount(run));
  run.camp.done = 'rest';
  return true;
}

export function train(run, uid) {
  const card = run.deck.find((c) => c.uid === uid);
  if (run.screen !== 'camp' || run.camp.done || !card || card.level >= MAX_LEVEL) return false;
  card.level++;
  run.camp.done = 'train';
  return true;
}

// ---------- Events ----------

function startEvent(run) {
  const random = rng(run, `event:${run.floor}`);
  const own = Object.keys(worldOf(run).events).filter((id) => !run.seen.includes(id));
  const shared = SHARED_EVENTS.filter((id) => !run.seen.includes(id));
  const pool = own.length && (random() < 0.65 || !shared.length) ? own : shared.length ? shared : [...Object.keys(worldOf(run).events), ...SHARED_EVENTS];
  const id = pick(random, pool);
  run.seen.push(id);
  run.event = { id, chosen: null, check: null, outcome: null, pick: null, done: false };
  run.screen = 'event';
}

export function canChoose(run, i) {
  const c = EVENTS[run.event?.id]?.choices[i];
  if (!c || run.event.done || run.event.chosen != null) return false;
  if (c.cost?.coins && run.coins < c.cost.coins) return false;
  if (c.cost?.hp && run.hp <= c.cost.hp) return false;
  if (c.effect?.remove && run.deck.length <= HAND) return false;
  return true;
}

export function choose(run, i) {
  if (!canChoose(run, i)) return false;
  const c = EVENTS[run.event.id].choices[i];
  run.event.chosen = i;
  if (c.cost?.coins) run.coins -= c.cost.coins;
  if (c.cost?.hp) run.hp -= c.cost.hp;
  if (c.check) {
    const card = { uid: 0, kind: c.check.kind, level: 1 };
    const rank = clamp(baseRank(run) + c.check.rank, 1, 10);
    const spec = applyRules(run, KINDS[card.kind].def.make(rank, seedFor(run, `check:${run.event.id}`)), card, []);
    run.event.check = { kind: card.kind, level: 1, rank, spec };
  } else apply(run, c.effect);
  return true;
}

// The event's check was played.
export function resolveCheck(run, outcome) {
  const e = run.event;
  if (!e?.check || e.outcome) return null;
  const c = EVENTS[e.id].choices[e.chosen];
  const grade = gradeOutcome(run, e.check, outcome);
  e.outcome = grade;
  apply(run, grade.won ? c.win : c.lose);
  return grade;
}

function apply(run, effect = {}) {
  const e = run.event;
  const random = rng(run, `effect:${run.floor}`);
  const got = [];
  if (effect.maxHp > 0) {
    run.maxHp += effect.maxHp;
    run.hp += effect.maxHp;
    got.push(`+${effect.maxHp} max HP`);
  } else if (effect.maxHp < 0) {
    run.maxHp = Math.max(10, run.maxHp + effect.maxHp);
    run.hp = Math.max(1, Math.min(run.hp, run.maxHp));
    got.push(`${effect.maxHp} max HP`);
  }
  if (effect.card) {
    const kind = pick(random, KIND_IDS);
    addCard(run, kind, effect.card);
    got.push(`Card: ${KINDS[kind].name} ${LEVELS[effect.card].roman}`);
  }
  if (effect.hp > 0) {
    const n = Math.min(effect.hp, run.maxHp - run.hp);
    run.hp += n;
    got.push(`Healed ${n} HP`);
  } else if (effect.hp < 0) {
    run.hp = Math.max(1, run.hp + effect.hp);
    got.push(`Lost ${-effect.hp} HP`);
  }
  if (effect.coins) got.push(`+${gain(run, effect.coins)} coins`);
  if (effect.relic) {
    let id = effect.relic;
    if (id === 'random' || id === 'rare' || run.relics.includes(id)) id = randomRelics(run, random, 1, id === 'rare' ? 'rare' : null)[0];
    if (id) {
      run.relics.push(id);
      got.push(`Relic: ${RELIC[id].name}`);
    }
  }
  for (let k = 0; k < (effect.upgrade ? (effect.upgrade2 ? 2 : 1) : 0); k++) {
    const cards = run.deck.filter((c) => c.level < MAX_LEVEL);
    if (cards.length) {
      const card = pick(random, cards);
      card.level++;
      got.push(`Upgraded ${KINDS[card.kind].name} to ${LEVELS[card.level].roman}`);
    }
  }
  if (effect.remove) e.pick = 'remove';
  else if (effect.copy) e.pick = 'copy';
  else e.done = true;
  e.got = got;
}

// Remove or copy a card for the Wandering Scribe.
export function pickCard(run, uid) {
  const e = run.event;
  const card = run.deck.find((c) => c.uid === uid);
  if (!e?.pick || !card) return false;
  if (e.pick === 'remove') {
    run.deck = run.deck.filter((c) => c.uid !== uid);
    e.got.push(`Removed ${KINDS[card.kind].name}`);
  } else {
    addCard(run, card.kind, card.level);
    e.got.push(`Copied ${KINDS[card.kind].name}`);
  }
  e.pick = null;
  e.done = true;
  return true;
}

// ---------- Summary ----------

// How far a run got: floors climbed across every act (a boss counts as a floor).
export function depth(run) {
  const per = run.length === 'journey' ? ACT_FLOORS + 1 : run.length === 'rush' ? RUSH_FLOORS + 1 : FLOORS + 1;
  return (actOf(run) - 1) * per + run.floor + 1;
}

export function summary(run) {
  const won = run.screen === 'won';
  return { won, floor: depth(run), act: actOf(run), acts: actsOf(run), length: run.length || 'short', heat: run.heat, ...run.stats, deck: run.deck.length, relics: run.relics.length };
}

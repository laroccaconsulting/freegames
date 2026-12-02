// High Score: The Long Game played for combos. Each stage sets a target
// score; you have three plays (three games) to reach it. A play scores
// chips × mult from what it earned (tags), the card's own growth and the
// charms in your row, left to right. Clear a stage, collect coins, shop for
// charms, tonics and cards, and go again: targets climb fast, so only an
// engine that ramps gets far. Pure (no DOM) and seeded, like run.js.
//
// hs.screen: start → stage → (cleared → shop → stage …) → won | over

import { mulberry32, shuffle } from '../core/rng.js';
import { hashSeed } from '../core/golf.js';
import { KINDS, KIND_IDS } from './catalog.js';
import { breakdown } from './run.js';
import { CHARMS, CHARM, TONICS, TONIC, TAGS, TAG_IDS, tagValue, TWISTS, TWIST, CHARM_SLOTS, TONIC_SLOTS } from './charms.js';

export const HS_VERSION = 1;
export const STAGES = 8;
export const PLAYS = 3;
export const HAND = 4;
export const START_COINS = 4;
export const CARD_PRICE = 3;
export const CUT_PRICE = 4;

// Long games (duels, card games of many tricks) are left out: a play here
// should take a minute or two.
const SLOW = new Set(['words.code', 'logic.puzzle', 'bluff.table', 'dominoes.match', 'hex.duel', 'reversi.duel', 'corridors.race', 'hearts.hand', 'spades.hand', 'ultimate.duel', 'go.game', 'gin.match', 'checkers.duel', 'morris.duel']);
export const QUICK_KINDS = KIND_IDS.filter((k) => !SLOW.has(k));
const attrOf = (kind) => KINDS[kind].attrs[0];

const rng = (hs, tag) => mulberry32(hashSeed(`${hs.seed}:hs:${tag}`));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const pick = (random, list) => list[Math.floor(random() * list.length)];
const nice = (n) => {
  const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / p) * p;
};

// The score to beat in a stage, and the rank its games are played at.
export const targetFor = (stage) => nice(stage <= STAGES ? 450 * 1.7 ** (stage - 1) : 450 * 1.7 ** (STAGES - 1) * 2.2 ** (stage - STAGES));
export const rankFor = (stage) => clamp(1 + Math.ceil(stage * 0.5), 1, 10);
export const isTwist = (stage) => stage % 3 === 0;

// ---------- A new game ----------

function newCard(hs, kind) {
  const card = { uid: hs.nextUid++, kind, attr: attrOf(kind), chips: 0, mult: 0 };
  hs.deck.push(card);
  return card;
}

// Three starting tables to choose from: two attributes, two games of each,
// two copies of every game.
function makeStarts(hs) {
  const random = rng(hs, 'starts');
  const attrs = shuffle(['logic', 'reflex', 'strategy', 'lore', 'craft', 'fortune'], random);
  return [0, 1, 2].map((i) => {
    const pair = [attrs[i * 2], attrs[(i * 2 + 1) % 6]];
    const kinds = pair.flatMap((a) => shuffle(QUICK_KINDS.filter((k) => attrOf(k) === a), random).slice(0, 2));
    return { attrs: pair, kinds };
  });
}

export function newGame({ seed, gentle = false }) {
  const hs = {
    v: HS_VERSION,
    mode: 'highscore',
    seed,
    gentle,
    stage: 0,
    coins: START_COINS,
    deck: [],
    nextUid: 1,
    charms: [],
    tonics: [],
    tags: {},
    tonicsUsed: 0,
    history: [],
    stagePlays: [],
    endless: false,
    stats: { plays: 0, wins: 0, best: 0, total: 0, bestKind: null },
    screen: 'start',
  };
  hs.starts = makeStarts(hs);
  return hs;
}

export function chooseStart(hs, i) {
  const s = hs.starts?.[i];
  if (hs.screen !== 'start' || !s) return false;
  for (const kind of s.kinds) {
    newCard(hs, kind);
    newCard(hs, kind);
  }
  hs.starts = null;
  startStage(hs, 1);
  return true;
}

// ---------- Stages ----------

function startStage(hs, n) {
  const random = rng(hs, `stage:${n}`);
  hs.stage = n;
  hs.twist = isTwist(n) ? pick(random, TWISTS).id : null;
  hs.picky = hs.twist === 'picky' ? pick(random, [...new Set(hs.deck.map((c) => c.attr))]) : null;
  hs.target = nice(targetFor(n) * (TWIST[hs.twist]?.target || 1));
  hs.score = 0;
  hs.plays = PLAYS;
  hs.stagePlays = [];
  hs.boost = null;
  hs.pending = null;
  hs.shop = null;
  hs.clear = null;
  hs.pile = shuffle(hs.deck.map((c) => c.uid), random);
  hs.hand = [];
  hs.draws = 0;
  fillHand(hs);
  hs.screen = 'stage';
}

function fillHand(hs) {
  hs.hand = hs.hand.filter((uid) => hs.deck.some((c) => c.uid === uid));
  while (hs.hand.length < Math.min(HAND, hs.deck.length)) {
    if (!hs.pile.length) hs.pile = shuffle(hs.deck.map((c) => c.uid).filter((uid) => !hs.hand.includes(uid)), rng(hs, `pile:${hs.stage}:${hs.draws++}`));
    if (!hs.pile.length) break;
    const uid = hs.pile.shift();
    if (hs.deck.some((c) => c.uid === uid) && !hs.hand.includes(uid)) hs.hand.push(uid);
  }
}

export const cardOf = (hs, uid) => hs.deck.find((c) => c.uid === uid);

// The challenge for a card in hand. The game remembers it until resolve().
export function prepare(hs, uid) {
  if (hs.screen !== 'stage' || !hs.hand.includes(uid)) return null;
  const card = cardOf(hs, uid);
  const info = KINDS[card.kind];
  const rank = rankFor(hs.stage);
  const seed = hashSeed(`${hs.seed}:hs:${hs.stage}:${hs.stagePlays.length}:${card.kind}`);
  const twist = TWIST[hs.twist];
  let spec = info.def.make(rank, seed, { silence: hs.twist === 'mute' });
  for (const c of hs.charms) if (CHARM[c.id]?.spec) spec = CHARM[c.id].spec(spec, { hs, card });
  if (twist?.spec) spec = twist.spec(spec);
  if (hs.boost?.time) spec = { ...spec, limit: Math.round(spec.limit * hs.boost.time) };
  if (hs.gentle) spec = { ...spec, limit: Math.round(spec.limit * 1.5) };
  hs.pending = { uid, kind: card.kind, rank, spec };
  return hs.pending;
}

// What a play earned.
export function tagsFor(hs, grade, outcome, spec) {
  const tags = new Set();
  const prev = hs.history[hs.history.length - 1];
  if (grade.won) {
    tags.add('win');
    if (grade.stars >= 3) tags.add('star3');
    if ((outcome.timeMs || 0) < spec.limit * 500) tags.add('fast');
    if (!outcome.hints && hs.twist !== 'mute') tags.add('clean');
    if (prev?.won) tags.add('streak');
  } else if ((grade.p || 0) >= 0.7) tags.add('near');
  return tags;
}

// Score a finished game. outcome: { won, p, hints, timeMs, ...game extras }.
export function resolve(hs, outcome) {
  const pend = hs.pending;
  if (!pend || hs.screen !== 'stage') return null;
  const card = cardOf(hs, pend.uid);
  const info = KINDS[pend.kind];
  const grade = info.def.grade(pend.spec, outcome);
  const tags = tagsFor(hs, grade, outcome, pend.spec);
  const attr = attrOf(pend.kind);
  const prev = hs.history[hs.history.length - 1] || null;
  const play = hs.stagePlays.length + 1;
  const ctx = { hs, card, info, attr, grade, tags, play, stage: hs.stage, prev, rng: rng(hs, `luck:${hs.stage}:${play}`) };

  const b = breakdown();
  b.chip('Progress', 10 + Math.round(40 * (grade.p || 0)));
  b.add('Base', 1);
  if (grade.won) b.chip('★'.repeat(grade.stars), 10 * grade.stars);
  for (const t of TAG_IDS) {
    if (!tags.has(t)) continue;
    const v = tagValue(t, hs.tags[t] || 1);
    b.chip(TAGS[t].name, v.chips);
    b.add(TAGS[t].name, v.mult);
  }
  if (card?.chips) b.chip('Sharpened', card.chips);
  if (card?.mult) b.add('Polished', card.mult);
  hs.charms.forEach((me, i) => {
    if (hs.twist === 'thief' && i === 0) return;
    if (me.id === 'mirror') {
      const next = hs.charms[i + 1];
      if (next && next.id !== 'mirror') CHARM[next.id]?.score?.(mirrored(b), ctx, next);
      return;
    }
    CHARM[me.id]?.score?.(b, ctx, me);
  });
  if (hs.boost?.chipsX) b.chip('Double Shot', b.chips);
  if (hs.boost?.x) b.times('Strong Brew', hs.boost.x);
  if (hs.twist === 'split') b.chip('The Split', -Math.floor(b.chips / 2));
  if (hs.twist === 'picky' && attr === hs.picky) b.times('The Snob', 0.5);
  const total = Math.max(0, b.total);

  // Growth: charms that change, and the card itself (polished by 3 stars).
  for (const me of hs.charms) CHARM[me.id]?.grow?.(ctx, me);
  if (card && tags.has('star3')) card.mult = (card.mult || 0) + 1;

  const rec = { kind: pend.kind, attr, won: grade.won, total, tags: [...tags] };
  hs.history = [...hs.history, rec].slice(-12);
  hs.stagePlays.push(rec);
  hs.score += total;
  hs.plays--;
  hs.stats.plays++;
  if (grade.won) hs.stats.wins++;
  hs.stats.total += total;
  if (total > hs.stats.best) {
    hs.stats.best = total;
    hs.stats.bestKind = pend.kind;
  }
  hs.hand = hs.hand.filter((u) => u !== pend.uid);
  hs.pending = null;
  hs.boost = null;
  fillHand(hs);

  const cleared = hs.score >= hs.target;
  if (cleared) clearStage(hs);
  else if (hs.plays <= 0) hs.screen = 'over';
  return { kind: pend.kind, grade, tags: [...tags], lines: b.lines, chips: b.chips, mult: b.mult, x: b.x, total, cleared, over: hs.screen === 'over' };
}

// A mirrored charm's lines are labelled as the mirror's.
function mirrored(b) {
  return {
    get chips() {
      return b.chips;
    },
    chip: (label, n) => b.chip(`Mirror: ${label}`, n),
    add: (label, n) => b.add(`Mirror: ${label}`, n),
    times: (label, x) => b.times(`Mirror: ${label}`, x),
  };
}

export const interestCap = (hs) => (hs.charms.some((c) => c.id === 'savings-bond') ? 10 : 5);

function clearStage(hs) {
  const lines = [['Stage cleared', 4]];
  if (hs.twist) lines.push([`${TWIST[hs.twist].name} beaten`, 3]);
  if (hs.plays > 0) lines.push([`${hs.plays} play${hs.plays > 1 ? 's' : ''} to spare`, hs.plays * 2]);
  for (const me of hs.charms) {
    const n = CHARM[me.id]?.payout?.(hs, me);
    if (n) lines.push([CHARM[me.id].name, n]);
  }
  const interest = Math.min(interestCap(hs), Math.floor(hs.coins / 5));
  if (interest) lines.push(['Interest', interest]);
  const coins = lines.reduce((n, [, v]) => n + v, 0);
  hs.coins += coins;
  hs.clear = { lines, coins };
  hs.screen = hs.stage === STAGES && !hs.endless ? 'won' : 'cleared';
}

// After stage 8: keep going, one stage at a time, as far as the engine holds.
export function keepGoing(hs) {
  if (hs.screen !== 'won') return false;
  hs.endless = true;
  hs.screen = 'cleared';
  return true;
}

// ---------- The shop ----------

export function toShop(hs) {
  if (hs.screen !== 'cleared') return false;
  hs.rerolls = 0;
  hs.shop = makeShop(hs);
  hs.screen = 'shop';
  return true;
}

function makeShop(hs) {
  const random = rng(hs, `shop:${hs.stage}:${hs.rerolls}`);
  const held = new Set(hs.charms.map((c) => c.id));
  // Rarer charms turn up less often.
  const weight = { common: 3, uncommon: 2, rare: 1 };
  const pool = CHARMS.filter((c) => !held.has(c.id)).flatMap((c) => Array(weight[c.rarity]).fill(c.id));
  const charms = [];
  for (const id of shuffle(pool, random)) if (!charms.includes(id) && charms.length < 2) charms.push(id);
  const tonics = shuffle(TONICS.map((t) => t.id), random).slice(0, 2);
  // Cards lean towards the attributes you already hold.
  const mine = [...new Set(hs.deck.map((c) => c.attr))];
  const cards = [0, 1].map(() => {
    const own = random() < 0.65 && mine.length;
    const list = QUICK_KINDS.filter((k) => (own ? mine.includes(attrOf(k)) : true));
    return pick(random, list);
  });
  return {
    charms: charms.map((id) => ({ id, sold: false })),
    tonics: tonics.map((id) => ({ id, sold: false })),
    cards: cards.map((kind) => ({ kind, sold: false })),
    cut: false,
  };
}

export const rerollPrice = (hs) => 3 + (hs.rerolls || 0);
export const sellPrice = (id) => Math.floor((CHARM[id]?.price || 0) / 2);

function pay(hs, n) {
  if (hs.coins < n) return false;
  hs.coins -= n;
  return true;
}

export function buyCharm(hs, i) {
  const o = hs.shop?.charms[i];
  if (hs.screen !== 'shop' || !o || o.sold || hs.charms.length >= CHARM_SLOTS || !pay(hs, CHARM[o.id].price)) return false;
  o.sold = true;
  hs.charms.push({ id: o.id, n: 0 });
  return true;
}

export function buyTonic(hs, i) {
  const o = hs.shop?.tonics[i];
  if (hs.screen !== 'shop' || !o || o.sold || hs.tonics.length >= TONIC_SLOTS || !pay(hs, TONIC[o.id].price)) return false;
  o.sold = true;
  hs.tonics.push(o.id);
  return true;
}

export function buyCard(hs, i) {
  const o = hs.shop?.cards[i];
  if (hs.screen !== 'shop' || !o || o.sold || !pay(hs, CARD_PRICE)) return false;
  o.sold = true;
  newCard(hs, o.kind);
  return true;
}

// Cut a card from the deck (once per shop).
export function cutCard(hs, uid) {
  if (hs.screen !== 'shop' || hs.shop.cut || hs.deck.length <= 3 || !cardOf(hs, uid) || !pay(hs, CUT_PRICE)) return false;
  hs.deck = hs.deck.filter((c) => c.uid !== uid);
  hs.shop.cut = true;
  return true;
}

export function reroll(hs) {
  if (hs.screen !== 'shop' || !pay(hs, rerollPrice(hs))) return false;
  hs.rerolls++;
  const cut = hs.shop.cut;
  hs.shop = { ...makeShop(hs), cut };
  return true;
}

export function sellCharm(hs, idx) {
  const me = hs.charms[idx];
  if (!me || !['shop', 'stage'].includes(hs.screen) || hs.pending) return false;
  hs.coins += sellPrice(me.id);
  hs.charms.splice(idx, 1);
  return true;
}

// Order matters (the Mirror copies to its right; the Thief takes the left).
export function moveCharm(hs, idx, dir) {
  const j = idx + dir;
  if (j < 0 || j >= hs.charms.length || hs.pending) return false;
  [hs.charms[idx], hs.charms[j]] = [hs.charms[j], hs.charms[idx]];
  return true;
}

export function leaveShop(hs) {
  if (hs.screen !== 'shop') return false;
  startStage(hs, hs.stage + 1);
  return true;
}

// ---------- Tonics ----------

// Can this tonic be used right now? (Some need a hand to work on.)
export function canUse(hs, id) {
  const t = TONIC[id];
  if (!t || hs.pending) return false;
  if (t.level || id === 'windfall') return hs.screen === 'stage' || hs.screen === 'shop';
  return hs.screen === 'stage';
}

export function useTonic(hs, i, uid = null) {
  const id = hs.tonics[i];
  const t = TONIC[id];
  if (!t || !canUse(hs, id)) return false;
  const card = uid != null ? cardOf(hs, uid) : null;
  if (t.target === 'card' && (!card || !hs.hand.includes(uid))) return false;
  if (t.boost) hs.boost = { ...(hs.boost || {}), ...t.boost };
  else if (t.level) hs.tags[t.level] = (hs.tags[t.level] || 1) + 1;
  else if (id === 'extra-ball') hs.plays++;
  else if (id === 'windfall') hs.coins += 8;
  else if (id === 'fresh-hand') {
    hs.pile.push(...hs.hand);
    hs.hand = [];
    fillHand(hs);
  } else if (id === 'carbon-copy') {
    const copy = newCard(hs, card.kind);
    copy.chips = card.chips;
    copy.mult = card.mult;
  } else if (id === 'whet-oil') card.mult = (card.mult || 0) + 4;
  else if (id === 'scissors') {
    if (hs.deck.length <= 3) return false;
    hs.deck = hs.deck.filter((c) => c.uid !== uid);
    hs.hand = hs.hand.filter((u) => u !== uid);
    fillHand(hs);
  }
  hs.tonics.splice(i, 1);
  hs.tonicsUsed++;
  return true;
}

// ---------- Summary ----------

export function summary(hs) {
  const cleared = hs.screen === 'won' || hs.screen === 'cleared' || hs.screen === 'shop' ? hs.stage : hs.stage - 1;
  return { stage: hs.stage, cleared, won: cleared >= STAGES, ...hs.stats, charms: hs.charms.length, deck: hs.deck.length };
}

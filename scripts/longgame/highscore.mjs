#!/usr/bin/env node
// Plays many High Score runs with modelled players, to tune targets and
// prices. A player has a skill (the rank they win about half the time),
// buys charms that score, levels the Win tag, and cuts weak cards.
//
//   node scripts/longgame/highscore.mjs [runs=300]
import * as H from '../../games/longgame/js/highscore.js';
import { CHARM, TONIC } from '../../games/longgame/js/charms.js';
import { mulberry32 } from '../../games/longgame/core/rng.js';

const runs = Number(process.argv[2] || 300);

function play(spec, rank, skill, random) {
  const edge = skill - rank;
  const pWin = 1 / (1 + Math.exp(-1.1 * edge));
  if (random() < pWin) {
    const f = Math.min(0.95, Math.max(0.15, 0.6 - edge * 0.1 + (random() - 0.5) * 0.5));
    return { won: true, p: 1, hints: random() < 0.15 ? 1 : 0, timeMs: f * spec.limit * 1000, moves: 10 + (random() < 0.5 ? 0 : 2), par: 10, guesses: 5, steps: 5 };
  }
  return { won: false, p: Math.min(0.95, Math.max(0, 0.55 + edge * 0.1 + (random() - 0.5) * 0.5)), hints: 0, timeMs: spec.limit * 1000 };
}

// Rough value of a charm for a bot (scoring first).
const VALUE = { mirror: 5, 'trophy-case': 5, specialist: 6, 'royal-crown': 5, 'third-time': 5, 'loyal-hound': 5, 'one-trick': 5, stopwatch: 4, encore: 4, purist: 4, 'tally-stick': 4, patron: 4, 'piggy-bank': 3, snowball: 4, 'loaded-coin': 3, minimalist: 2, lapidary: 3, 'whetstone-charm': 3, 'golden-goose': 2, 'savings-bond': 1, 'chip-jar': 3, rainbow: 2, underdog: 2, 'opening-act': 3, 'card-collector': 3, kaleidoscope: 3, 'hourglass-charm': 3, 'fortune-teller': 2 };
const value = (id) => VALUE[id] ?? (id.startsWith('sigil-') ? 4 : 2);

function simulate(skill, seed) {
  const random = mulberry32(seed * 13 + 7);
  const hs = H.newGame({ seed });
  H.chooseStart(hs, seed % 3);
  for (let guard = 0; guard < 500; guard++) {
    if (hs.screen === 'over') break;
    if (hs.screen === 'won') {
      if (hs.stage >= 12) break;
      H.keepGoing(hs);
    }
    if (hs.screen === 'cleared') H.toShop(hs);
    if (hs.screen === 'shop') {
      // Sigils only for attributes held.
      const attrs = new Set(hs.deck.map((c) => c.attr));
      const want = hs.shop.charms.map((o, i) => ({ i, v: o.id.startsWith('sigil-') && !attrs.has(o.id.slice(6)) ? 0 : value(o.id) })).sort((a, b) => b.v - a.v);
      for (const w of want) {
        if (w.v < 3) continue;
        if (hs.charms.length >= 5) {
          const worst = hs.charms.map((c, k) => ({ k, v: value(c.id) })).sort((a, b) => a.v - b.v)[0];
          if (worst.v < w.v - 1 && hs.coins >= CHARM[hs.shop.charms[w.i].id].price - H.sellPrice(hs.charms[worst.k].id)) H.sellCharm(hs, worst.k);
        }
        H.buyCharm(hs, w.i);
      }
      hs.shop.tonics.forEach((o, i) => (TONIC[o.id].level === 'win' || o.id === 'triple-shot' || o.id === 'whet-oil') && H.buyTonic(hs, i));
      // A level-up tonic is used straight away.
      for (let i = hs.tonics.length - 1; i >= 0; i--) if (TONIC[hs.tonics[i]].level) H.useTonic(hs, i);
      hs.shop.cards.forEach((o, i) => hs.coins >= 8 && hs.deck.filter((c) => c.attr === H.cardOf(hs, hs.deck[0].uid).attr).length && H.buyCard(hs, i));
      H.leaveShop(hs);
    }
    if (hs.screen === 'stage') {
      // Spend a boost on the last play, or when far behind.
      const b = hs.tonics.findIndex((id) => TONIC[id].boost?.x || TONIC[id].target === 'card');
      if (b >= 0 && hs.plays === 1) H.useTonic(hs, b, hs.hand[0]);
      // Play the most grown card.
      const uid = hs.hand.map((u) => H.cardOf(hs, u)).sort((a, c) => c.mult + c.chips / 20 - (a.mult + a.chips / 20))[0].uid;
      const pend = H.prepare(hs, uid);
      H.resolve(hs, play(pend.spec, pend.rank, skill, random));
    }
  }
  return hs;
}

for (const skill of [3, 4, 5, 6, 7, 8]) {
  let cleared = 0;
  let won = 0;
  let best = 0;
  const reach = Array(13).fill(0);
  for (let i = 0; i < runs; i++) {
    const hs = simulate(skill, 1000 + i);
    const s = H.summary(hs);
    cleared += s.cleared;
    if (s.cleared >= H.STAGES) won++;
    best += s.best;
    reach[Math.min(12, s.cleared)]++;
  }
  console.log(`skill ${skill}: win ${((100 * won) / runs).toFixed(0)}% · avg stages cleared ${(cleared / runs).toFixed(1)} · avg best play ${Math.round(best / runs)} · cleared 0-12: ${reach.join(' ')}`);
}

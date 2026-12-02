#!/usr/bin/env node
// Plays many runs of The Long Game with modelled players, to tune enemy HP,
// damage and prices. A player has a skill (the rank they win about half
// the time) and plays sensibly: best card for the enemy, rest when low.
//
//   node scripts/longgame/simulate.mjs [runs=300] [heat=0] [short|journey] [world]
import * as R from '../../games/longgame/js/run.js';
import { KINDS } from '../../games/longgame/js/catalog.js';
import { mulberry32 } from '../../games/longgame/core/rng.js';

const runs = Number(process.argv[2] || 300);
const heat = Number(process.argv[3] || 0);
const length = process.argv[4] || 'short';
const world = process.argv[5] || null; // a world id; none: any

function play(spec, rank, skill, random) {
  const edge = skill - rank;
  const pWin = 1 / (1 + Math.exp(-1.1 * edge));
  if (random() < pWin) {
    const f = Math.min(1, Math.max(0.2, 0.75 - edge * 0.12 + (random() - 0.5) * 0.5));
    return { won: true, p: 1, hints: 0, timeMs: f * spec.limit * 1000, guesses: random() < 0.5 ? 5 : 6, par: 5, carry: null };
  }
  return { won: false, p: Math.min(0.95, Math.max(0, 0.55 + edge * 0.1 + (random() - 0.5) * 0.5)), hints: 0, timeMs: spec.limit * 1000 };
}

function simulate(skill, seed) {
  const random = mulberry32(seed * 7 + 1);
  const run = R.newRun({ seed, heat, length, world });
  R.takeBoon(run, run.boon.relics[0]);
  for (let guard = 0; guard < 400; guard++) {
    if (run.screen === 'won' || run.screen === 'over') break;
    if (run.screen === 'map') {
      const opts = R.choices(run).map((id) => R.nodeById(run, id));
      const want = run.hp < run.maxHp * 0.45 ? ['camp', 'shop', 'event', 'fight', 'treasure', 'elite', 'boss'] : ['elite', 'treasure', 'fight', 'event', 'shop', 'camp', 'boss'];
      opts.sort((a, b) => want.indexOf(a.type) - want.indexOf(b.type));
      R.enter(run, opts[0].id);
    } else if (run.screen === 'fight') {
      const f = run.fight;
      const uid = f.enemy.tier === 'boss' ? 0 : f.hand.map((u) => R.preview(run, u)).sort((a, b) => b.mult * (b.weak ? 1.5 : 1) * (b.resist ? 0.5 : 1) - a.mult * (a.weak ? 1.5 : 1) * (a.resist ? 0.5 : 1))[0].card.uid;
      const pend = R.prepare(run, uid);
      // A boss key eases its phase: worth about a rank and a half of skill.
      const keyed = f.enemy.tier === 'boss' && run.relics.includes(`key:${f.enemy.id}.${R.bossPhase(run).id}`);
      R.resolve(run, play(pend.spec, pend.rank, skill + (keyed ? 1.5 : 0), random));
    } else if (run.screen === 'interlude') {
      R.nextAct(run, run.interlude.relics[0]);
    } else if (run.screen === 'reward') {
      if (run.reward.cards.length) R.takeCard(run, run.reward.cards.findIndex((c) => c.level === 2) >= 0 ? run.reward.cards.findIndex((c) => c.level === 2) : 0);
      if (run.reward.relics.length) R.takeRelic(run, run.reward.relics.find((id) => id.startsWith('key:')) || run.reward.relics[0]);
      R.leave(run);
    } else if (run.screen === 'shop') {
      const low = [...run.deck].sort((a, b) => a.level - b.level)[0];
      R.buyUpgrade(run, low.uid);
      run.shop.relics.forEach((_, i) => R.buyRelic(run, i));
      while (run.hp < run.maxHp * 0.6 && R.buyHeal(run));
      R.leave(run);
    } else if (run.screen === 'camp') {
      if (run.hp < run.maxHp * 0.6) R.rest(run);
      else R.train(run, [...run.deck].sort((a, b) => a.level - b.level)[0].uid);
      R.leave(run);
    } else if (run.screen === 'event') {
      const e = run.event;
      if (e.chosen == null) {
        let i = 0;
        while (!R.canChoose(run, i) && i < 3) i++;
        R.choose(run, i);
      }
      if (e.check && !e.outcome) R.resolveCheck(run, play(e.check.spec, e.check.rank, skill, random));
      if (e.pick) R.pickCard(run, run.deck[0].uid);
      R.leave(run);
    }
  }
  return run;
}

for (const skill of [3, 4, 5, 6, 7, 8]) {
  let wins = 0;
  let floors = 0;
  let bossHp = 0;
  let reached = 0;
  const acts = [0, 0, 0, 0];
  for (let s = 1; s <= runs; s++) {
    const run = simulate(skill, s * 101 + skill);
    if (run.screen === 'won') wins++;
    floors += R.depth(run);
    acts[R.actOf(run)]++;
    if (run.floor === R.floorsOf(run) && R.actOf(run) === R.actsOf(run)) {
      reached++;
      bossHp += run.fight ? run.fight.enemy.hp / run.fight.enemy.maxHp : 0;
    }
  }
  const actText = length === 'journey' ? ` · ended in act 1/2/3: ${acts.slice(1).map((n) => `${Math.round((100 * n) / runs)}%`).join(' ')}` : '';
  console.log(`skill ${skill}: win ${((100 * wins) / runs).toFixed(0)}% · avg floor ${(floors / runs).toFixed(1)} · reached boss ${((100 * reached) / runs).toFixed(0)}% · boss hp left when lost ${reached - wins ? ((100 * bossHp) / (reached - wins || 1)).toFixed(0) : '-'}%${actText}`);
}

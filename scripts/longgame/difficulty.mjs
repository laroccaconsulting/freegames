#!/usr/bin/env node
// Measures how often a sensible, human-like player beats the games whose
// outcome can be played out in code, rank by rank. Timed puzzles (Minefield,
// Hidden Picture, Fill the Grid…) can't be: docs/longgame-balance.md models
// those from solve times instead.
//
//   node scripts/longgame/difficulty.mjs [seeds=60]
import { KINDS } from '../../games/longgame/js/catalog.js';
import { mulberry32 } from '../../games/longgame/core/rng.js';
import * as Fl from '../../games/fleet/js/fleet.js';
import * as Fd from '../../games/flood/js/flood.js';
import * as Y from '../../games/dice/js/yacht.js';
import * as P from '../../games/peaks/js/peaks.js';

const SEEDS = Number(process.argv[2] || 60);
const ONLY = process.argv[3];
const RANKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const pct = (x) => `${Math.round(x * 100)}%`.padStart(4);

// Hidden Fleet: a human hunts on a checkerboard, then follows up hits well
// (the Medium computer). Par is the Hard computer's count.
function fleet(spec) {
  const ships = Fl.randomFleet(mulberry32(spec.seed));
  const par = Fl.parFor(ships, spec.seed);
  const random = mulberry32(spec.seed ^ 0x9e37);
  let shots = {};
  let n = 0;
  while (!Fl.allSunk(ships, shots) && n < 100) {
    shots = Fl.fire(ships, shots, Fl.aim(shots, Fl.afloat(ships, shots), 'medium', random)).shots;
    n++;
  }
  return n <= par + spec.spare;
}

// Rising Tide: a human picks the colour that grows the region most (greedy),
// looking one move ahead on ties. Par is the beam search's count.
function flood(spec) {
  const { n } = spec;
  let { cells } = Fd.newBoard(n, spec.colors, spec.seed);
  const par = Fd.solve(n, cells).length;
  let moves = 0;
  while (!Fd.done(cells) && moves < 80) {
    let best = null;
    let bestV = -1;
    for (let c = 0; c < spec.colors; c++) {
      if (c === cells[0]) continue;
      const next = Fd.flood(n, cells, c);
      let v = Fd.region(n, next).length * 10;
      let ahead = 0;
      for (let d = 0; d < spec.colors; d++) if (d !== c) ahead = Math.max(ahead, Fd.region(n, Fd.flood(n, next, d)).length);
      v += ahead / 10;
      if (v > bestV) [best, bestV] = [next, v];
    }
    cells = best;
    moves++;
  }
  return moves <= par + spec.slack;
}

// Gambler's Table: the computer's own play, for the given rounds.
function dice(spec) {
  const random = mulberry32(spec.seed ^ 0x51ed);
  let card = {};
  for (let t = 0; t < spec.rounds; t++) {
    let held = [false, false, false, false, false];
    let d = Y.roll(spec.seed, t, 0, [0, 0, 0, 0, 0], held);
    for (let r = 1; r < 3; r++) {
      held = Y.chooseHold(card, d, 3 - r, random, 30);
      if (held.every(Boolean)) break;
      d = Y.roll(spec.seed, t, r, d, held);
    }
    card = Y.score(card, Y.bestBox(card, d), d);
  }
  return Y.total(card) >= spec.target;
}

// Card Peaks: a human with no lookahead plays the first card that fits
// (TriPeaks) or the first pair that makes 13 (Pyramid), else draws.
function peaks(spec) {
  const g = P.winnableDeal(spec.mode, spec.seed);
  for (let guard = 0; guard < 400 && !P.cleared(g); guard++) {
    const ms = P.moves(g);
    const m = ms.find((x) => !x.draw) || ms.find((x) => x.draw);
    if (!m) break;
    P.apply(g, m);
  }
  return P.cleared(g);
}

const GAMES = { 'fleet.hunt': fleet, 'flood.tide': flood, 'dice.yacht': dice, 'peaks.clear': peaks };
for (const [id, play] of Object.entries(GAMES)) {
  if (ONLY && !id.startsWith(ONLY)) continue;
  const row = [];
  for (const rank of RANKS) {
    let wins = 0;
    for (let s = 1; s <= SEEDS; s++) if (play(KINDS[id].def.make(rank, s * 7717 + rank))) wins++;
    row.push(pct(wins / SEEDS));
  }
  console.log(`${id.padEnd(12)} ${row.join(' ')}`);
}
console.log(`${''.padEnd(12)} ${RANKS.map((r) => `r${r}`.padStart(4)).join(' ')}`);

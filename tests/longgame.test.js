import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import * as R from '../games/longgame/js/run.js';
import { CARTRIDGES, KINDS, KIND_IDS } from '../games/longgame/js/catalog.js';
import { RELICS, RELIC } from '../games/longgame/js/relics.js';
import { WORLDS } from '../games/longgame/js/worlds.js';
import { BOSS, EVENTS, ENEMIES, ELITES, TRAITS } from '../games/longgame/js/world.js';
import { encodeSpec, decodeSpec, timeStars } from '../template/core/challenge.js';
import { pitWalls } from '../games/snake/js/challenge.js';
import { startCells } from '../games/snake/js/snake.js';
import { pictureFrom } from '../games/nonograms/js/challenge.js';
import { fromPicture, solve } from '../games/nonograms/js/nonogram.js';

const win = (spec, f = 0.3) => ({ won: true, p: 1, hints: 0, timeMs: spec.limit * 1000 * f, guesses: 4, par: 5 });
const lose = (p = 0.5) => ({ won: false, p, hints: 0, timeMs: 0 });

test('spec links round-trip, unicode included', () => {
  const spec = { game: 'mines', w: 9, note: 'café ★', walls: [1, 2, 3] };
  assert.deepEqual(decodeSpec(encodeSpec(spec)), spec);
  assert.match(encodeSpec(spec), /^[A-Za-z0-9_-]+$/);
});

test('time stars: fast is three, slow is one, hints cost a star', () => {
  assert.equal(timeStars(40_000, 100), 3);
  assert.equal(timeStars(70_000, 100), 2);
  assert.equal(timeStars(99_000, 100), 1);
  assert.equal(timeStars(40_000, 100, 1), 2);
  assert.equal(timeStars(40_000, 100, 1, 1), 3);
  assert.equal(timeStars(40_000, 100, 5), 1);
});

test('every cartridge: each rank makes the same spec from a seed, grades wins and losses', () => {
  for (const c of CARTRIDGES) {
    assert.ok(existsSync(new URL(`../games/${c.slug}/js/challenge.js`, import.meta.url)), c.slug);
    for (const [kind, def] of Object.entries(c.kinds)) {
      assert.ok(def.name && def.attrs?.length && def.blurb, `${c.slug}.${kind} described`);
      let last = null;
      let helped = 0;
      for (let rank = 1; rank <= 10; rank++) {
        const a = def.make(rank, 77);
        assert.deepEqual(def.make(rank, 77), a, 'deterministic');
        assert.equal(a.game, c.slug);
        assert.ok(a.limit > 10, 'has a time limit');
        assert.ok(def.describe(a).length < 60, 'short enough for a phone');
        const w = def.grade(a, win(a));
        assert.ok(w.won && w.stars >= 1 && w.stars <= 3 && w.p === 1);
        const l = def.grade(a, lose(0.5));
        assert.ok(!l.won && l.stars === 0 && l.p <= 0.95);
        if (def.assist && JSON.stringify(def.assist.apply(a)) !== JSON.stringify(a)) helped++;
        last = a;
      }
      assert.ok(last);
      if (def.assist) assert.ok(helped >= 5, `${c.slug}.${kind}: assist makes most ranks easier`);
    }
  }
});

test('snake pits keep the start clear and every open square reachable', () => {
  const walls = pitWalls(12, 12, [...Array(144).keys()].filter((i) => i % 7 === 0));
  for (const c of startCells(12, 12)) assert.ok(!walls.includes(c));
  // A walled-off corner becomes rock too.
  const corner = pitWalls(10, 10, [1, 10, 11]);
  assert.ok(corner.includes(0));
});

test('a cleared minefield becomes a line-solvable picture', () => {
  const w = 12;
  const open = Array.from({ length: w * w }, (_, i) => (Math.hypot((i % w) - 5.5, Math.floor(i / w) - 5.5) < 4.5 ? 1 : 0));
  const rows = pictureFrom(open, w, w, 10, 3);
  assert.ok(rows && rows.length === 10);
  const p = fromPicture(rows);
  const s = solve(p);
  assert.ok(s.every((v, i) => (v === 1) === (p.solution[i] === 1)));
});

test('relics and world data are well formed', () => {
  assert.equal(new Set(RELICS.map((r) => r.id)).size, RELICS.length, 'unique ids');
  for (const r of RELICS) assert.ok(r.name && r.desc && ['common', 'rare', 'key'].includes(r.rarity), r.id);
  for (const id of KIND_IDS) if (KINDS[id].def.assist) assert.ok(RELIC[`assist:${id}`], `assist relic for ${id}`);
  for (const e of [...Object.values(ENEMIES), ...Object.values(ELITES)]) for (const t of e.traits || []) assert.ok(TRAITS[t], t);
  for (const [id, e] of Object.entries(EVENTS)) {
    for (const c of e.choices) {
      if (c.check) assert.ok(KINDS[c.check.kind], `${id} check kind`);
      for (const eff of [c.effect, c.win, c.lose]) if (eff?.relic && !['random', 'rare'].includes(eff.relic)) assert.ok(RELIC[eff.relic], eff.relic);
    }
  }
  for (const p of BOSS.phases) assert.ok(KINDS[p.kind], p.id);
});

test('map: same seed, same map; four columns, paths reach the boss', () => {
  const a = R.makeMap(42);
  assert.deepEqual(R.makeMap(42), a);
  assert.equal(a.floors.length, R.FLOORS);
  for (const floor of a.floors) {
    assert.ok(floor.length >= 1 && floor.length <= R.COLS);
    for (const n of floor) {
      assert.ok(n.next.length >= 1, `${n.id} leads somewhere`);
      if (n.f === R.FLOORS - 1) assert.deepEqual(n.next, ['boss']);
      else for (const id of n.next) assert.ok(Math.abs(Number(id.split(':')[1]) - n.c) <= 1);
    }
  }
  assert.ok(a.floors[0].every((n) => n.type === 'fight'));
  assert.ok(a.floors[R.FLOORS - 1].every((n) => n.type === 'camp'));
});

test('a new run: starter deck, a boon to pick, then the map', () => {
  const run = R.newRun({ seed: 5, world: 'vale' });
  assert.equal(run.deck.length, R.STARTER.length + R.DRIFTERS);
  assert.equal(new Set(run.deck.map((c) => c.kind)).size, run.deck.length, "drifters are new games");
  assert.equal(run.screen, 'boon');
  assert.equal(run.boon.relics.length, 3);
  assert.ok(!R.takeBoon(run, 'not-a-relic'));
  assert.ok(R.takeBoon(run, run.boon.relics[1]));
  assert.equal(run.screen, 'map');
  assert.equal(R.choices(run).length, run.map.floors[0].length);
});

test('a fight: hand of three, damage is chips × mult, wins pay, losses hurt', () => {
  const run = R.newRun({ seed: 9, world: 'vale' });
  R.takeBoon(run, run.boon.relics[0]);
  run.relics = [];
  R.enter(run, R.choices(run)[0]);
  assert.equal(run.screen, 'fight');
  const f = run.fight;
  assert.equal(f.hand.length, 3);
  f.enemy.hp = f.enemy.maxHp = 1000;
  const pend = R.prepare(run, f.hand[0]);
  assert.ok(pend.spec.limit > 0);
  const hp = run.hp;
  const r = R.resolve(run, lose(0.5));
  assert.equal(r.damage, Math.round(r.chips * r.mult * r.x));
  assert.equal(r.chips, 30);
  assert.ok(r.taken > 0 && run.hp === hp - r.taken);
  assert.ok(!f.hand.includes(pend.uid), 'a played card rests');
  // A big win kills a normal enemy.
  f.enemy.hp = 50;
  const p2 = R.prepare(run, f.hand[0]);
  const r2 = R.resolve(run, win(p2.spec, 0.3));
  assert.ok(r2.killed && r2.grade.stars === 3);
  assert.equal(run.screen, 'reward');
  assert.equal(run.reward.cards.length, 3);
  assert.ok(R.takeCard(run, 0));
  assert.ok(!R.takeCard(run, 1), 'one card per reward');
  assert.equal(run.deck.length, R.STARTER.length + R.DRIFTERS + 1);
  assert.ok(R.leave(run));
  assert.equal(run.screen, 'map');
});

test('traits and relics change the challenge and the score', () => {
  const run = R.newRun({ seed: 11, world: 'vale' });
  R.takeBoon(run, run.boon.relics[0]);
  run.relics = ['hourglass', 'glass-cannon', 'assist:sudoku.fill'];
  R.enter(run, R.choices(run)[0]);
  const f = run.fight;
  f.enemy.traits = ['haste', 'iron'];
  f.enemy.hp = 5000;
  const sudoku = run.deck.find((c) => c.kind === 'sudoku.fill');
  f.hand = [sudoku.uid];
  const plain = KINDS['sudoku.fill'].def.make(1, 1);
  const pend = R.prepare(run, sudoku.uid);
  assert.equal(pend.spec.empties, plain.empties - 4, "Scholar's Quill");
  assert.equal(pend.spec.limit, Math.round(Math.round(plain.limit * 0.7) * 1.25), 'haste then hourglass');
  // Iron Will: a one-star win is a loss.
  const r = R.resolve(run, win(pend.spec, 0.99));
  assert.ok(!r.grade.won && r.grade.iron);
  assert.ok(r.lines.some((l) => l.label === 'Glass Cannon'));
  assert.ok(r.lines.some((l) => l.label === 'Haste'));
});

test('boss keys: one per phase, found in their own act, easing only their phase', () => {
  for (const w of WORLDS) for (const p of w.boss.phases) assert.ok(RELIC[`key:${w.boss.id}.${p.id}`], `${w.boss.id}.${p.id} has a key`);
  // Keys never turn up as ordinary random relics.
  const run = R.newRun({ seed: 11, world: 'vale' });
  R.takeBoon(run, run.boon.relics[0]);
  assert.ok(!run.relics.some((id) => RELIC[id].rarity === 'key'));
  assert.deepEqual(R.bossKeys(run).sort(), ['key:cartographer.chart', 'key:cartographer.map', 'key:cartographer.pit']);
  // A shop in act 1 offers one of the Cartographer's keys.
  const shopNode = run.map.floors.flat().find((n) => n.type === 'shop');
  const parent = run.map.floors.flat().find((n) => n.next.includes(shopNode.id));
  run.pos = parent.id;
  run.floor = parent.f;
  assert.ok(R.enter(run, shopNode.id));
  const keys = run.shop.relics.filter((r) => RELIC[r.id].rarity === 'key');
  assert.equal(keys.length, 1);
  assert.ok(RELIC[keys[0].id].boss === 'cartographer');
  // The chart key turns the fog off in the boss's first phase only.
  R.leave(run);
  run.relics.push('key:cartographer.chart');
  run.pos = run.map.floors[R.FLOORS - 1][0].id;
  run.floor = R.FLOORS - 1;
  assert.ok(R.enter(run, 'boss'));
  const chart = R.prepare(run, 0);
  assert.equal(chart.spec.fog, false);
  assert.ok(chart.spec.reveal >= 5);
  const fight = R.newRun({ seed: 11, world: 'vale' });
  R.takeBoon(fight, fight.boon.relics[0]);
  fight.relics.push('key:cartographer.chart');
  const first = fight.map.floors[0][0].id;
  R.enter(fight, first);
  const plain = R.prepare(fight, fight.fight.hand[0]);
  assert.equal(plain.spec.reveal ?? 0, R.prepare(fight, fight.fight.hand[0]).spec.reveal ?? 0, 'no effect outside the boss');
});

test('drilling: extra copies of a boss phase game add mult in that phase', () => {
  const run = R.newRun({ seed: 5, world: 'vale' });
  R.takeBoon(run, run.boon.relics[0]);
  run.relics = [];
  run.deck = run.deck.filter((c) => c.kind !== 'mines.field');
  for (let i = 0; i < 3; i++) R.addCard(run, 'mines.field', 1);
  assert.equal(R.drilled(run, 'mines.field'), 2);
  run.pos = run.map.floors[R.FLOORS - 1][0].id;
  run.floor = R.FLOORS - 1;
  R.enter(run, 'boss');
  const chart = R.prepare(run, 0);
  const r = R.resolve(run, { ...win(chart.spec), carry: null });
  assert.ok(r.lines.some((x) => x.label === 'Drilled' && x.n === 0.5), 'Drilled appears in the breakdown');
});

test('the boss: phases in order, the minefield becomes the pit and the picture', () => {
  const run = R.newRun({ seed: 3, world: 'vale' });
  R.takeBoon(run, run.boon.relics[0]);
  run.relics = [];
  run.pos = run.map.floors[R.FLOORS - 1][0].id;
  run.floor = R.FLOORS - 1;
  assert.ok(R.enter(run, 'boss'));
  const f = run.fight;
  assert.equal(f.enemy.tier, 'boss');
  const chart = R.prepare(run, 0);
  assert.equal(chart.kind, 'mines.field');
  assert.equal(chart.spec.w, chart.spec.h, 'square field');
  assert.ok(chart.spec.fog);
  const mines = [5, 17, 40, 70, 77];
  const open = Array.from({ length: chart.spec.w * chart.spec.h }, (_, i) => (mines.includes(i) ? 0 : 1)).join('');
  R.resolve(run, { ...win(chart.spec), carry: { w: chart.spec.w, h: chart.spec.h, mines, open } });
  const pit = R.prepare(run, 0);
  assert.equal(pit.kind, 'snake.pit');
  assert.equal(pit.spec.w, chart.spec.w);
  for (const m of mines) if (!startCells(pit.spec.w, pit.spec.h).includes(m)) assert.ok(pit.spec.walls.includes(m), 'mines are rocks');
  R.resolve(run, win(pit.spec));
  const map = R.prepare(run, 0);
  assert.equal(map.kind, 'nonograms.picture');
  assert.ok(map.spec.rows?.length === 8, 'picture drawn from the cleared field');
  f.enemy.hp = 1;
  R.resolve(run, win(map.spec));
  assert.equal(run.screen, 'won');
});

test('shops, camps and events', () => {
  const run = R.newRun({ seed: 21, world: 'vale' });
  R.takeBoon(run, run.boon.relics[0]);
  run.floor = 4;
  run.coins = 500;
  run.screen = 'map';
  // Shop
  run.screen = 'shop';
  R.leave(run);
  const shopRun = structuredClone(run);
  shopRun.screen = 'map';
  shopRun.pos = null;
  shopRun.map.floors[0][0].type = 'shop';
  assert.ok(R.enter(shopRun, shopRun.map.floors[0][0].id));
  assert.equal(shopRun.screen, 'shop');
  assert.ok(R.buyCard(shopRun, 0));
  assert.ok(!R.buyCard(shopRun, 0), 'sold');
  assert.ok(R.buyUpgrade(shopRun, shopRun.deck[0].uid));
  assert.equal(shopRun.deck[0].level, 2);
  assert.ok(R.buyRemove(shopRun, shopRun.deck[1].uid));
  // Camp
  const camp = structuredClone(run);
  camp.screen = 'camp';
  camp.camp = { done: false };
  camp.hp = 10;
  assert.ok(R.rest(camp));
  assert.equal(camp.hp, 10 + R.restAmount(camp));
  assert.ok(!R.train(camp, camp.deck[0].uid), 'one thing per camp');
  // An event with a check
  const ev = structuredClone(run);
  ev.screen = 'event';
  ev.event = { id: 'locked-chest', chosen: null, check: null, outcome: null, pick: null, done: false };
  assert.ok(R.choose(ev, 0));
  assert.equal(ev.event.check.kind, 'codebreaker.lock');
  const relics = ev.relics.length;
  R.resolveCheck(ev, win(ev.event.check.spec));
  assert.equal(ev.relics.length, relics + 1);
  assert.ok(ev.event.done);
});

test('whole runs play through to a win or a loss without getting stuck', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const run = R.newRun({ seed, heat: seed % 6 });
    R.takeBoon(run, run.boon.relics[0]);
    let steps = 0;
    while (!['won', 'over'].includes(run.screen) && steps++ < 500) {
      if (run.screen === 'map') R.enter(run, R.choices(run)[0]);
      else if (run.screen === 'fight') {
        const pend = R.prepare(run, run.fight.hand[0] ?? 0);
        R.resolve(run, seed % 2 ? win(pend.spec, 0.4) : steps % 3 ? win(pend.spec, 0.7) : lose(0.6));
      } else if (run.screen === 'event') {
        let i = 0;
        while (!R.canChoose(run, i) && i < 3) i++;
        R.choose(run, i);
        if (run.event.check) R.resolveCheck(run, lose(0.3));
        if (run.event.pick) R.pickCard(run, run.deck[0].uid);
        R.leave(run);
      } else if (run.screen === 'camp') {
        R.rest(run);
        R.leave(run);
      } else R.leave(run);
    }
    assert.ok(['won', 'over'].includes(run.screen), `seed ${seed} ended (${run.screen})`);
    assert.ok(R.summary(run).floor >= 1);
  }
});

test('a journey: three acts, each with its own map, enemies and boss', async () => {
  const { WORLDS, EVENTS: ALL } = await import('../games/longgame/js/worlds.js');
  assert.ok(WORLDS.length >= 5);
  assert.deepEqual(WORLDS.slice(0, 3).map((w) => w.id), ['vale', 'library', 'foundry'], 'old saves rely on this order');
  for (const w of WORLDS) {
    assert.ok(w.name && w.intro.length && w.victory && w.boss.phases.length === 3, w.id);
    for (const e of [...Object.values(w.enemies), ...Object.values(w.elites)]) for (const t of e.traits || []) assert.ok(TRAITS[t], t);
    for (const p of w.boss.phases) assert.ok(KINDS[p.kind], `${w.id} ${p.id}`);
    for (const [id, e] of Object.entries(w.events)) for (const c of e.choices) if (c.check) assert.ok(KINDS[c.check.kind], `${id} check`);
  }
  assert.equal(Object.keys(ALL).length, new Set(Object.keys(ALL)).size);
  const run = R.newRun({ seed: 8, length: 'journey', world: 'vale' });
  run.worlds = ['vale', 'library', 'foundry'];
  R.takeBoon(run, run.boon.relics[0]);
  assert.equal(R.actsOf(run), 3);
  assert.equal(R.floorsOf(run), R.ACT_FLOORS);
  // Beat the first boss: an interlude, then act 2 with a fresh map.
  run.pos = run.map.floors[R.ACT_FLOORS - 1][0].id;
  run.floor = R.ACT_FLOORS - 1;
  R.enter(run, 'boss');
  run.fight.enemy.hp = 1;
  const pend = R.prepare(run, 0);
  run.hp = 20;
  R.resolve(run, win(pend.spec));
  assert.equal(run.screen, 'interlude');
  assert.ok(run.hp > 20, 'heals between acts');
  assert.ok(run.interlude.relics.every((id) => RELIC[id].rarity === 'rare'));
  const relic = run.interlude.relics[0];
  assert.ok(R.nextAct(run, relic));
  assert.ok(run.relics.includes(relic));
  assert.equal(R.actOf(run), 2);
  assert.equal(run.screen, 'map');
  assert.equal(R.worldOf(run).id, 'library');
  R.enter(run, R.choices(run)[0]);
  assert.ok(R.worldOf(run).enemies[run.fight.enemy.id], 'a library enemy');
  assert.equal(R.depth(run), R.ACT_FLOORS + 2);
});

test('the Archivist carries time left over; the Great Gear punishes wasted moves', () => {
  const run = R.newRun({ seed: 13, length: 'journey' });
  run.worlds = ['vale', 'library', 'foundry'];
  R.takeBoon(run, run.boon.relics[0]);
  run.relics = [];
  run.act = 2;
  run.pos = run.map.floors[R.ACT_FLOORS - 1][0].id;
  run.floor = R.ACT_FLOORS - 1;
  R.enter(run, 'boss');
  const a = R.prepare(run, 0);
  assert.equal(a.kind, 'words.ladder');
  R.resolve(run, { won: true, p: 1, hints: 0, timeMs: (a.spec.limit - 40) * 1000, steps: 5, par: 5 });
  const b = R.prepare(run, 0);
  assert.equal(b.kind, 'sudoku.fill');
  assert.equal(b.spec.bonus, 40);
  // The Gear
  const gear = R.newRun({ seed: 14, length: 'journey' });
  gear.worlds = ['vale', 'library', 'foundry'];
  R.takeBoon(gear, gear.boon.relics[0]);
  gear.relics = [];
  gear.act = 3;
  gear.pos = gear.map.floors[R.ACT_FLOORS - 1][0].id;
  gear.floor = R.ACT_FLOORS - 1;
  R.enter(gear, 'boss');
  const flood = R.prepare(gear, 0);
  assert.equal(flood.kind, 'flood.tide');
  R.resolve(gear, { won: true, p: 1, hints: 0, timeMs: 1000, moves: 20, par: 17 });
  const pour = R.prepare(gear, 0);
  assert.equal(pour.spec.extraColors, 2, 'capped at two extra colours');
  R.resolve(gear, { won: true, p: 1, hints: 1, timeMs: 1000, moves: 30, par: 25 });
  const duel = R.prepare(gear, 0);
  assert.equal(duel.kind, 'four.duel');
  assert.equal(duel.spec.first, 'computer', 'a hint lets the Gear start');
});

test('whole journeys end in a win or a loss', () => {
  for (let seed = 30; seed < 36; seed++) {
    const run = R.newRun({ seed, length: 'journey' });
    R.takeBoon(run, run.boon.relics[0]);
    let steps = 0;
    while (!['won', 'over'].includes(run.screen) && steps++ < 1500) {
      if (run.screen === 'map') R.enter(run, R.choices(run)[0]);
      else if (run.screen === 'fight') {
        const pend = R.prepare(run, run.fight.hand[0] ?? 0);
        R.resolve(run, seed % 2 ? win(pend.spec, 0.3) : steps % 4 ? win(pend.spec, 0.6) : lose(0.6));
      } else if (run.screen === 'interlude') R.nextAct(run, run.interlude.relics[0]);
      else if (run.screen === 'event') {
        let i = 0;
        while (!R.canChoose(run, i) && i < 3) i++;
        R.choose(run, i);
        if (run.event.check) R.resolveCheck(run, win(run.event.check.spec));
        if (run.event.pick) R.pickCard(run, run.deck[0].uid);
        R.leave(run);
      } else if (run.screen === 'camp') {
        R.rest(run);
        R.leave(run);
      } else R.leave(run);
    }
    assert.ok(['won', 'over'].includes(run.screen), `seed ${seed} ended (${run.screen})`);
    if (seed % 2) assert.ok(R.actOf(run) >= 2, 'a strong player gets past the first boss, even without building');
  }
});

test('starting decks, locked relics and renown', async () => {
  const M = await import('../games/longgame/js/meta.js');
  assert.equal(new Set(M.STARTING_DECKS.map((d) => d.id)).size, M.STARTING_DECKS.length);
  for (const d of M.STARTING_DECKS) {
    assert.ok(d.cards.length >= R.HAND && d.cards.every((k) => KINDS[k]), `${d.id} cards`);
    if (d.relic) assert.ok(RELIC[d.relic], `${d.id} relic`);
  }
  for (const u of M.RELIC_UNLOCKS) assert.ok(RELIC[u.relic], u.relic);
  assert.deepEqual(M.RELIC_UNLOCKS.map((u) => u.renown), [...M.RELIC_UNLOCKS.map((u) => u.renown)].sort((a, b) => a - b), 'in order');
  // Decks unlock by bosses and Fortune wins.
  assert.ok(M.deckUnlocked(M.DECK.wanderer, {}));
  assert.ok(!M.deckUnlocked(M.DECK.scholar, {}));
  assert.ok(M.deckUnlocked(M.DECK.scholar, { bosses: { cartographer: 1 } }));
  assert.ok(M.deckUnlocked(M.DECK.gambler, { fortune: 15 }));
  // A run from a deck.
  const run = R.newRun({ seed: 4, deck: 'gambler', locked: M.lockedRelics(0) });
  assert.deepEqual(run.deck.slice(0, M.DECK.gambler.cards.length).map((c) => c.kind), M.DECK.gambler.cards);
  assert.ok(run.relics.includes('loaded-die'));
  assert.equal(run.coins, 80);
  // Locked relics never turn up.
  const locked = M.lockedRelics(0);
  assert.ok(locked.length > 0);
  for (let seed = 1; seed < 40; seed++) {
    const r = R.newRun({ seed, locked });
    assert.ok(r.boon.relics.every((id) => !locked.includes(id)));
    R.takeBoon(r, r.boon.relics[0]);
    r.floor = 6;
    r.pos = null;
    r.map.floors[0][0].type = 'shop';
    R.enter(r, r.map.floors[0][0].id);
    assert.ok(r.shop.relics.every((o) => !locked.includes(o.id)), 'shop');
  }
  assert.equal(M.lockedRelics(10_000).length, 0);
  // Renown: floors, bosses, wins, heat.
  assert.equal(M.renownFor({ floor: 13, bosses: 1, won: true, heat: 0 }), 13 + 15 + 20);
  assert.equal(M.renownFor({ floor: 5, heat: 5 }), 10);
  assert.equal(M.nextUnlock(0).relic, M.RELIC_UNLOCKS[0].relic);
});

test('scenarios: a short run goes where you choose, or anywhere', async () => {
  const { WORLDS } = await import('../games/longgame/js/worlds.js');
  for (const w of WORLDS) {
    const run = R.newRun({ seed: 3, world: w.id });
    assert.deepEqual(run.worlds, [w.id]);
    assert.equal(R.worldOf(run).id, w.id);
    assert.ok(w.tier >= 1 && w.tier <= 3 && w.blurb && w.short, w.id);
  }
  // Left to the seed, short runs see every world.
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) seen.add(R.newRun({ seed }).worlds[0]);
  assert.equal(seen.size, WORLDS.length);
  // The same seed always goes to the same place (dailies, shared links).
  assert.deepEqual(R.newRun({ seed: 77 }).worlds, R.newRun({ seed: 77 }).worlds);
  // A journey: three different worlds, the chosen one first.
  const j = R.newRun({ seed: 5, length: 'journey', world: 'arcade' });
  assert.equal(j.worlds.length, 3);
  assert.equal(j.worlds[0], 'arcade');
  assert.equal(new Set(j.worlds).size, 3);
  // Old saves without run.worlds keep their order.
  const old = R.newRun({ seed: 5, length: 'journey' });
  delete old.worlds;
  old.act = 2;
  assert.equal(R.worldOf(old).id, 'library');
});

test('scenarios: a boss scales to the act it is met in', () => {
  const bossHp = (world, act, length = 'journey') => {
    const run = R.newRun({ seed: 11, length, world });
    R.takeBoon(run, run.boon.relics[0]);
    if (act > 1) {
      run.worlds = [run.worlds[1], world, run.worlds[2]].slice(0, 3);
      run.act = act;
    }
    const f = R.floorsOf(run) - 1;
    run.pos = run.map.floors[f][0].id;
    run.floor = f;
    R.enter(run, 'boss');
    return run.fight.enemy;
  };
  const gearFirst = bossHp('foundry', 1, 'short');
  const gearLast = bossHp('foundry', 3);
  assert.ok(gearFirst.maxHp < gearLast.maxHp * 0.7, `${gearFirst.maxHp} vs ${gearLast.maxHp}`);
  const valeFirst = bossHp('vale', 1, 'short');
  assert.ok(Math.abs(gearFirst.maxHp - valeFirst.maxHp) < 160, 'act-one bosses are close in strength');
  assert.ok(bossHp('frost', 2).maxHp > bossHp('frost', 1, 'short').maxHp);
});

test('boss rush: three different bosses, each after a treasure and a camp', () => {
  const run = R.newRun({ seed: 9, length: 'rush', world: 'frost' });
  R.takeBoon(run, run.boon.relics[0]);
  assert.equal(R.actsOf(run), 3);
  assert.equal(R.worldOf(run).id, 'frost');
  assert.equal(new Set(run.worlds).size, 3);
  const bosses = [];
  for (let act = 1; act <= 3; act++) {
    assert.equal(R.floorsOf(run), R.RUSH_FLOORS);
    assert.deepEqual(R.choices(run), ['0:1']);
    R.enter(run, '0:1');
    assert.equal(run.screen, 'reward');
    assert.ok(run.reward.relics.some((id) => RELIC[id].rarity === 'key'), 'the treasure offers a key for this boss');
    R.leave(run);
    R.enter(run, '1:1');
    assert.equal(run.screen, 'camp');
    R.rest(run);
    R.leave(run);
    R.enter(run, 'boss');
    bosses.push(run.fight.enemy.id);
    run.fight.enemy.hp = 1;
    const pend = R.prepare(run, 0);
    R.resolve(run, win(pend.spec));
    if (act < 3) {
      assert.equal(run.screen, 'interlude');
      R.nextAct(run, null);
    }
  }
  assert.equal(run.screen, 'won');
  assert.equal(new Set(bosses).size, 3);
  assert.equal(R.summary(run).floor, 3 * (R.RUSH_FLOORS + 1));
});

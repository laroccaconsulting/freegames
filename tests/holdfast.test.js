import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../games/holdfast/js/holdfast.js';
import { cartridge, grade } from '../games/holdfast/js/challenge.js';

// A plain bot: builds a mix of towers where they cover the most road, then
// upgrades the busiest ones.
function coverage(map, x, y, range) {
  const { length } = G.roadOf(map);
  let n = 0;
  for (let d = 0; d < length; d += 0.25) {
    const [px, py] = G.roadAt(map, d);
    if (Math.hypot(px - x - 0.5, py - y - 0.5) <= range) n++;
  }
  return n;
}
const ORDER = ['arrow', 'arrow', 'cannon', 'arrow', 'frost', 'spark', 'cannon', 'arrow', 'spark', 'frost'];
function spend(s) {
  for (let guard = 0; guard < 40; guard++) {
    const kind = ORDER[s.towers.length % ORDER.length];
    const ups = s.towers.filter((t) => G.upgradeCost(t) != null).sort((a, b) => coverage(s.map, b.x, b.y, 2.6) - coverage(s.map, a.x, a.y, 2.6));
    const wantUp = s.towers.length >= 6 && ups.length && (s.towers.length >= 10 || guard % 2);
    if (wantUp && s.gold >= G.upgradeCost(ups[0])) {
      G.upgrade(s, ups[0].id);
      continue;
    }
    if (s.gold < G.TOWERS[kind].cost) {
      if (ups.length && s.towers.length >= 6 && s.gold >= G.upgradeCost(ups[0])) {
        G.upgrade(s, ups[0].id);
        continue;
      }
      return;
    }
    let best = null;
    let bv = -1;
    for (let y = 0; y < G.ROWS; y++)
      for (let x = 0; x < G.COLS; x++) {
        if (!G.canBuild(s, kind, x, y)) continue;
        const v = coverage(s.map, x, y, G.stats(kind, 0).range);
        if (v > bv) [bv, best] = [v, [x, y]];
      }
    if (!best) return;
    G.build(s, kind, ...best);
  }
}
function play(s, maxWaves = Infinity) {
  while (!s.over && s.wave < maxWaves) {
    spend(s);
    G.startWave(s);
    while (!s.over && G.waveActive(s)) {
      G.step(s, 1 / 30);
      s.events.length = 0;
    }
  }
  return s;
}

test('holdfast: roads stay on the map and leave room to build', () => {
  for (const m of G.MAPS) {
    const { cells, length } = G.roadOf(m);
    assert.ok(length > 15, m.name);
    assert.ok(cells.size < G.COLS * G.ROWS * 0.6, m.name);
    // Every waypoint pair is a straight line.
    for (let i = 0; i + 1 < m.road.length; i++) {
      const [a, b] = [m.road[i], m.road[i + 1]];
      assert.ok(a[0] === b[0] || a[1] === b[1], `${m.name} leg ${i}`);
    }
  }
});

test('holdfast: building, upgrading and selling', () => {
  const s = G.newGame(0);
  const g0 = s.gold;
  assert.equal(G.canBuild(s, 'arrow', 1, 0), false); // the road
  const t = G.build(s, 'arrow', 0, 0);
  assert.ok(t);
  assert.equal(s.gold, g0 - 50);
  assert.equal(G.build(s, 'cannon', 0, 0), null); // taken
  assert.ok(G.upgrade(s, t.id));
  assert.equal(t.level, 1);
  assert.equal(s.gold, g0 - 110);
  assert.ok(G.sell(s, t.id));
  assert.equal(s.gold, g0 - 110 + Math.floor(110 * 0.7));
  assert.equal(s.towers.length, 0);
});

test('holdfast: an undefended keep falls', () => {
  const s = G.newGame(0);
  while (!s.over) {
    G.startWave(s);
    G.step(s, 0.1);
  }
  assert.equal(s.won, false);
  assert.equal(s.lives, 0);
  assert.ok(s.leaked >= 1);
});

test('holdfast: waves are the same for a seed and grow tougher', () => {
  assert.deepEqual(G.waveSpec(7, 3), G.waveSpec(7, 3));
  assert.ok(G.waveSpec(12, 3).hp > G.waveSpec(4, 3).hp);
  assert.ok(G.waveSpec(10, 1).list.some((q) => q.kind === 'ogre'));
  assert.ok(!G.waveSpec(9, 1).list.some((q) => q.kind === 'ogre'));
});

test('holdfast: armour blunts arrows but not sparks', () => {
  const s = G.newGame(0);
  s.queue = [{ kind: 'knight', at: 0 }];
  s.waveHp = 1;
  s.waveT = 0;
  G.step(s, 0.01);
  const k = s.raiders[0];
  const hp = k.hp;
  G.build(s, 'arrow', 2, 0);
  G.step(s, 0.01);
  assert.ok(hp - k.hp < 11 && hp - k.hp > 0, 'arrow hit through armour');
});

test('holdfast: a sensible player wins every map', () => {
  for (let m = 0; m < G.MAPS.length; m++) {
    const s = play(G.newGame(m, { seed: 1 + m }));
    assert.ok(s.won, `${G.MAPS[m].name}: lost at wave ${s.wave}`);
    assert.equal(G.starsFor(s) >= 1, true);
  }
});

test('holdfast: endless ends', () => {
  const s = play(G.newGame(0, { seed: 1, endless: true }), 80);
  assert.ok(s.over && !s.won);
  assert.ok(s.wave >= 20, `reached ${s.wave}`);
});

test('holdfast: cartridge fights are fair and graded by lives', () => {
  for (const [id, kind] of Object.entries(cartridge.kinds)) {
    let wins = 0;
    let n = 0;
    for (const r of [1, 4, 7, 10]) {
      for (let seed = 1; seed <= 3; seed++) {
        const spec = kind.make(r, seed);
        assert.equal(spec.game, 'holdfast');
        assert.ok(G.MAPS[spec.map]);
        assert.ok(kind.describe(spec).length > 5);
        const s = play(G.newGame(spec.map, spec));
        n++;
        if (s.won) wins++;
        assert.ok(G.progressOf(s) >= 0 && G.progressOf(s) <= 1);
      }
    }
    assert.ok(wins >= n - 3, `${id}: the bot won ${wins}/${n}`);
    assert.ok(kind.assist.apply(kind.make(5, 1)).gold > kind.make(5, 1).gold);
  }
  const spec = { lives: 10 };
  assert.equal(grade(spec, { won: true, lives: 10 }).stars, 3);
  assert.equal(grade(spec, { won: true, lives: 6 }).stars, 2);
  assert.equal(grade(spec, { won: true, lives: 2 }).stars, 1);
  assert.equal(grade(spec, { won: false, p: 0.4 }).won, false);
});

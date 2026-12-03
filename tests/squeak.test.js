import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeMaze, isWall, newGame, step, turn, nextLevel, DIRS, COLS, ROWS } from '../games/squeak/js/squeak.js';
import { cartridge } from '../games/squeak/js/challenge.js';

const inBasket = (m, x, y) => Math.abs(y - m.basket.y) <= 1 && Math.abs(x - m.basket.x) <= 2;

test('mazes are mirrored, joined up and have no dead ends', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const m = makeMaze(seed);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) assert.equal(m.wall[y][x], m.wall[y][COLS - 1 - x], `mirror ${seed}`);
    // Flood from the start (the mouse can't use the basket door).
    const seen = new Set([`${m.start.x},${m.start.y}`]);
    const queue = [[m.start.x, m.start.y]];
    while (queue.length) {
      const [x, y] = queue.shift();
      for (const [dx, dy] of Object.values(DIRS)) {
        const nx = (x + dx + COLS) % COLS;
        const ny = y + dy;
        if (isWall(m, x + dx, ny) || (nx === m.door.x && ny === m.door.y) || seen.has(`${nx},${ny}`)) continue;
        seen.add(`${nx},${ny}`);
        queue.push([nx, ny]);
      }
    }
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (m.wall[y][x] || inBasket(m, x, y) || (x === m.door.x && y === m.door.y)) continue;
        assert.ok(seen.has(`${x},${y}`), `seed ${seed}: ${x},${y} reachable`);
        const exits = Object.values(DIRS).filter(([dx, dy]) => !isWall(m, x + dx, y + dy)).length;
        assert.ok(exits >= 2, `seed ${seed}: ${x},${y} is a dead end`);
      }
    }
  }
});

// A bot that heads for the nearest crumb (or cheese) by the shortest path.
function botDir(s) {
  const m = s.maze;
  // Plan from the tile the mouse is heading into.
  const [hx, hy] = s.mouse.p > 0 ? DIRS[s.mouse.dir] : [0, 0];
  const sx = (s.mouse.x + hx + COLS) % COLS;
  const sy = s.mouse.y + hy;
  const start = `${sx},${sy}`;
  const prev = new Map([[start, null]]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.shift();
    const k = `${x},${y}`;
    if (k !== start && (s.crumbs.has(k) || s.cheese.has(k))) {
      let cur = k;
      while (prev.get(cur)?.[0] !== start) cur = prev.get(cur)[0];
      const d = prev.get(cur)[1];
      // Don't flip back and forth mid-step.
      const opp = { up: 'down', down: 'up', left: 'right', right: 'left' };
      return s.mouse.p > 0 && d === opp[s.mouse.dir] ? s.mouse.dir : d;
    }
    for (const [d, [dx, dy]] of Object.entries(DIRS)) {
      const nx = (x + dx + COLS) % COLS;
      const ny = y + dy;
      const nk = `${nx},${ny}`;
      if (isWall(m, x + dx, ny) || (nx === m.door.x && ny === m.door.y) || prev.has(nk)) continue;
      prev.set(nk, [k, d]);
      queue.push([nx, ny]);
    }
  }
  return s.mouse.dir;
}

test('with no cats, the mouse can eat every crumb', () => {
  for (const seed of [1, 2, 3]) {
    const s = newGame({ seed, cats: 0 });
    for (let i = 0; i < 20000 && !s.won; i++) {
      turn(s, botDir(s));
      step(s, 1 / 60);
    }
    assert.ok(s.won, `seed ${seed}: ${s.crumbs.size} crumbs left`);
    assert.ok(s.score >= s.total * 10);
    nextLevel(s);
    assert.equal(s.level, 2);
    assert.ok(s.crumbs.size > 50);
  }
});

test('cats catch a mouse that sits still', () => {
  const s = newGame({ seed: 5, lives: 1 });
  s.mouse.want = s.mouse.dir = 'up';
  for (let i = 0; i < 60 * 120 && !s.over; i++) step(s, 1 / 60);
  assert.ok(s.over);
});

test('cheese scares the cats, and catching one sends it home for points', () => {
  const s = newGame({ seed: 8 });
  s.ready = 0;
  const [k] = [...s.cheese];
  const [x, y] = k.split(',').map(Number);
  // Put the mouse next to the cheese, heading for it, with a cat just past it.
  s.mouse.x = x;
  s.mouse.y = y;
  s.mouse.p = 0;
  s.cheese.delete(k);
  s.cheese.add(k);
  const cat = s.cats[0];
  cat.state = 'out';
  s.mouse.x = x;
  s.mouse.y = y;
  // Eat the cheese by arriving on it.
  s.mouse.x = x - 0;
  const before = s.score;
  s.crumbs.delete(k);
  // Use the engine: walk off and back on.
  for (const d of ['left', 'right', 'up', 'down']) {
    const [dx, dy] = DIRS[d];
    if (!isWall(s.maze, x - dx, y - dy) && !(x - dx === s.maze.door.x && y - dy === s.maze.door.y)) {
      s.mouse.x = (x - dx + COLS) % COLS;
      s.mouse.y = y - dy;
      s.mouse.dir = s.mouse.want = d;
      break;
    }
  }
  for (let i = 0; i < 20 && !s.fright; i++) step(s, 1 / 60);
  assert.ok(s.fright > 0, 'cheese eaten');
  assert.ok(s.score >= before + 50);
  // Drop the scared cat on the mouse.
  cat.scared = 1;
  cat.x = s.mouse.x;
  cat.y = s.mouse.y;
  cat.p = s.mouse.p;
  cat.dir = s.mouse.dir;
  step(s, 1 / 60);
  assert.equal(cat.state, 'home');
  assert.equal(s.scaredOff, 1);
  assert.ok(s.score >= before + 250);
});

test('the cartridge makes fights at every rank', () => {
  for (const [name, kind] of Object.entries(cartridge.kinds)) {
    for (let rank = 1; rank <= 10; rank++) {
      const spec = kind.make(rank, rank);
      assert.equal(spec.game, 'squeak');
      assert.equal(spec.kind, name);
      assert.ok(spec.limit > 0 && spec.level >= 1 && spec.lives >= 1);
      assert.ok(kind.describe(spec).length > 3);
      assert.ok(kind.assist.apply(spec).lives >= spec.lives);
      const s = newGame(spec);
      assert.ok(s.cats.length >= 1);
    }
  }
});

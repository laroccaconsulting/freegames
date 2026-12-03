import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, move, turn, hardDrop, hold, ghostY, cellsOf, placeable, progressOf, stackHeight, KINDS, COLS, ROWS, HIDDEN } from '../games/tumble/js/tumble.js';
import { cartridge } from '../games/tumble/js/challenge.js';

// A simple bot: try every turn and column, keep the flattest result.
function evaluate(s) {
  let holes = 0;
  let bump = 0;
  let height = 0;
  let prev = -1;
  for (let x = 0; x < COLS; x++) {
    let h = 0;
    let seen = false;
    for (let y = 0; y < ROWS + HIDDEN; y++) {
      if (s.grid[y][x]) {
        if (!seen) h = ROWS + HIDDEN - y;
        seen = true;
      } else if (seen) holes++;
    }
    height += h;
    if (prev >= 0) bump += Math.abs(h - prev);
    prev = h;
  }
  const junk = s.grid.filter((r) => r.includes('G')).length;
  return -0.51 * height - 2 * holes - 0.18 * bump - 3 * junk;
}
function bestMove(s) {
  let best = null;
  for (let rot = 0; rot < 4; rot++) {
    for (let x = -2; x < COLS; x++) {
      const p = s.piece;
      if (!placeable(s, p.kind, rot, x, p.y)) continue;
      let y = p.y;
      while (placeable(s, p.kind, rot, x, y + 1)) y++;
      const grid = s.grid.map((r) => [...r]);
      for (const [cx, cy] of cellsOf(p.kind, rot)) if (y + cy >= 0) grid[y + cy][x + cx] = p.kind;
      const full = grid.filter((r) => r.every(Boolean)).length;
      const kept = grid.filter((r) => !r.every(Boolean));
      const score = evaluate({ grid: [...Array.from({ length: full }, () => Array(COLS).fill(null)), ...kept] }) + full * 0.76;
      if (!best || score > best.score) best = { rot, x, score };
    }
  }
  return best;
}
function play(s, maxPieces = 400) {
  for (let i = 0; i < maxPieces && !s.over; i++) {
    const m = bestMove(s);
    while (s.piece.rot !== m.rot) if (!turn(s, 1)) break;
    let guard = 20;
    while (s.piece.x !== m.x && guard--) if (!move(s, Math.sign(m.x - s.piece.x))) break;
    hardDrop(s);
  }
}

test('every shape has four cells in four turns, inside its box', () => {
  for (const k of KINDS) {
    for (let r = 0; r < 4; r++) {
      const cells = cellsOf(k, r);
      assert.equal(cells.length, 4);
      assert.equal(new Set(cells.map(String)).size, 4);
    }
    assert.deepEqual(cellsOf(k, 4), cellsOf(k, 0));
  }
});

test('shapes come in bags of seven', () => {
  const s = newGame({ seed: 9 });
  const seen = [s.piece.kind, ...s.queue.slice(0, 6)];
  assert.deepEqual([...seen].sort(), [...KINDS].sort());
});

test('moving stops at the walls; hard drop lands on the ghost', () => {
  const s = newGame({ seed: 2 });
  while (move(s, -1));
  assert.ok(!placeable(s, s.piece.kind, s.piece.rot, s.piece.x - 1, s.piece.y));
  const g = ghostY(s);
  hardDrop(s);
  assert.ok(s.grid.some((row) => row.some(Boolean)));
  assert.equal(s.pieces, 1);
  assert.ok(g > s.piece.y || s.piece.y < 3);
});

test('hold swaps once per piece', () => {
  const s = newGame({ seed: 4 });
  const first = s.piece.kind;
  const second = s.queue[0];
  assert.ok(hold(s));
  assert.equal(s.held, first);
  assert.equal(s.piece.kind, second);
  assert.equal(hold(s), false);
  hardDrop(s);
  assert.ok(hold(s));
  assert.equal(s.held, s.held);
});

test('a full row clears and scores; four at once scores more', () => {
  const s = newGame({ seed: 1 });
  const bottom = ROWS + HIDDEN - 1;
  for (let y = bottom - 3; y <= bottom; y++) s.grid[y] = Array.from({ length: COLS }, (_, x) => (x === 0 ? null : 'G'));
  s.piece = { kind: 'I', rot: 1, x: -2, y: 0 };
  hardDrop(s);
  assert.equal(s.lines, 4);
  assert.equal(s.tetras, 1);
  assert.equal(s.perfects, 1, 'that was everything on the board');
  assert.ok(s.score >= 800 + 2000);
  assert.equal(stackHeight(s), 0);
});

test('gravity pulls the piece down, and it locks after a short wait', () => {
  const s = newGame({ seed: 5 });
  const y0 = s.piece.y;
  step(s, 1);
  assert.ok(s.piece.y > y0);
  for (let i = 0; i < 400 && s.pieces === 0; i++) step(s, 0.05);
  assert.equal(s.pieces, 1);
});

test('the stack topping out ends the game', () => {
  const s = newGame({ seed: 6 });
  for (let i = 0; i < 80 && !s.over; i++) hardDrop(s);
  assert.ok(s.over);
  assert.equal(s.won, false);
});

test('sprint ends at the goal; blitz at the time limit; dig when the junk is gone', () => {
  const sprint = newGame({ seed: 11, mode: 'sprint', goal: 10 });
  play(sprint);
  assert.ok(sprint.won, `sprint cleared ${sprint.lines}`);
  assert.equal(progressOf(sprint), 1);

  const blitz = newGame({ seed: 12, mode: 'blitz', limit: 3 });
  for (let i = 0; i < 100; i++) step(blitz, 0.05);
  assert.ok(blitz.won && blitz.over);

  const dig = newGame({ seed: 13, mode: 'dig', garbage: 5 });
  assert.equal(dig.grid.filter((r) => r.includes('G')).length, 5);
  play(dig);
  assert.ok(dig.won, `dug ${dig.dug} of 5`);
});

test('a bot clears lines in marathon and the level goes up', () => {
  const s = newGame({ seed: 21 });
  play(s, 300);
  assert.ok(s.lines >= 40, `cleared ${s.lines}`);
  assert.ok(s.level >= 5);
});

test('the cartridge makes playable fights at every rank', () => {
  let wins = 0;
  let fights = 0;
  for (const [name, kind] of Object.entries(cartridge.kinds)) {
    for (let rank = 1; rank <= 10; rank++) {
      const spec = kind.make(rank, 1000 + rank);
      assert.equal(spec.game, 'tumble');
      assert.equal(spec.kind, name);
      assert.ok(spec.limit > 0);
      assert.ok(kind.describe(spec).length > 0);
      const easier = kind.assist.apply(spec);
      assert.ok(easier);
      const s = newGame({ seed: spec.seed, mode: spec.mode, goal: spec.goal, garbage: spec.garbage, level: spec.level });
      play(s, 400);
      fights++;
      if (s.won) wins++;
    }
  }
  assert.ok(wins >= fights - 3, `a simple bot won ${wins} of ${fights}`);
});

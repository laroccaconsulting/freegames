#!/usr/bin/env node
// The stage lab: check a Great Machine stage before it ships.
//   node scripts/contraption/stage-lab.mjs <stage-id> [--quick]
// Reports: does it fail empty; does its reference answer win, and how
// fast; is every part of the reference needed (take any one out and it
// fails); and how many single-part answers a sweep over the offered part
// types finds (a stage meant to need several parts should have none).
// Also suggests star targets from the reference.
import { ROOMS, DRAFT_ROOMS } from '../../games/contraption/js/great.js';
import { simulate, problems } from '../../games/contraption/js/machine.js';

const id = process.argv[2];
const quick = process.argv.includes('--quick');
const all = [...ROOMS, ...DRAFT_ROOMS].flatMap((r) => r.stages);
const s = all.find((x) => x.id === id);
if (!s) throw new Error(`No stage ${id}. Known: ${all.map((x) => x.id).join(', ')}`);
const withIds = (ps) => ps.map((p, i) => ({ id: `lab${i}`, ...p }));
const run = (ps) => simulate(s, withIds(ps));

const empty = run([]);
const ref = run(s.solution);
const probs = [...problems(s, withIds(s.solution))];
console.log(`${s.id} ${s.name} (${s.beat}) enters ${s.enter || 'left'}`);
console.log(`  empty: ${empty.status}${empty.reason ? ` (${empty.reason})` : ''}`);
console.log(`  reference (${s.solution.length} parts): ${ref.status} in ${ref.time.toFixed(2)} s${probs.length ? `  PROBLEMS ${JSON.stringify(probs)}` : ''}`);
const needed = s.solution.map((_, i) => run(s.solution.filter((__, j) => j !== i)).status !== 'win');
console.log(`  every part needed: ${needed.every(Boolean) ? 'yes' : `NO (spare: ${s.solution.filter((_, i) => !needed[i]).map((p) => p.type).join(', ')})`}`);
console.log(`  stars set: ${s.stars.parts} parts, ${s.stars.time} s; suggest ${s.solution.length} parts, ${Math.ceil(ref.time * 1.1 * 10) / 10} s`);

// one part of each offered type, swept over the pegs
const offered = Object.keys(s.parts || {});
const W = s.w;
const H = s.h;
const singles = [];
const step = quick ? 2 : 1;
for (const type of offered) {
  const cands = [];
  for (let x = 1; x < W; x += step) {
    for (let y = 1; y < H; y += step) {
      if (['ramp', 'curve', 'bouncer', 'conveyor'].includes(type)) {
        for (const [dx, dy] of [[2, 1], [3, 1], [4, 1], [5, 2], [-2, 1], [-3, 1], [-4, 1], [-5, 2], [3, 0], [5, 0], [3, -1], [-3, -1]]) {
          const p = { type, a: [x, y], b: [x + dx, y + dy] };
          if (type === 'curve') for (const bend of [-1, -0.5, 0.5, 1]) cands.push({ ...p, bend });
          else if (type === 'conveyor') cands.push(p, { ...p, cleats: true });
          else cands.push(p);
        }
      } else if (type === 'lever') {
        for (const angle of [-45, -15, 0, 15, 45]) for (const [l1, l2] of [[1, 3], [3, 1], [2, 2], [0.5, 4]]) cands.push({ type, p: [x, y], angle, l1, l2 });
      } else if (type === 'gear') {
        for (const teeth of [10, 15, 20, 30]) cands.push({ type, p: [x, y], teeth });
      } else if (type === 'motor') {
        for (const dir of [1, -1]) cands.push({ type, p: [x, y], dir });
      } else if (type === 'spring') {
        for (const dir of [270, 0, 180]) for (const delay of [0, 1]) cands.push({ type, p: [x, y], dir, power: 2, delay });
      } else if (type === 'weight' || type === 'plate') {
        cands.push({ type, p: [x, y] });
      } else if (type === 'beam') {
        for (const [dx, dy] of [[3, 0], [0, 3], [5, 0]]) cands.push({ type, a: [x, y], b: [x + dx, y + dy] });
      }
    }
  }
  for (const c of cands) {
    if (problems(s, withIds([c])).size) continue;
    if (run([c]).status === 'win') singles.push(c);
  }
}
console.log(`  single-part answers: ${singles.length}${singles.length ? `  e.g. ${JSON.stringify(singles.slice(0, 3))}` : ''}  (wires and chains not swept)`);

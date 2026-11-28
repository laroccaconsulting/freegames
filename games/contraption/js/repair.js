// Repair job of the day: a Gallery machine with a part or two taken out,
// the same for everyone on a given day, and nothing to download. Every
// machine in the pool delivers to a goal, so the game can tell when it is
// fixed. A job is only offered if the broken machine really fails without
// the parts (checked by running it) and the original works. Pure (no DOM).
import { GALLERY } from './gallery.js';
import { BENCH, BIG_BENCH } from './levels.js';
import { simulate } from './machine.js';

// Parts worth taking out: ones a player can place and reason about.
const TAKEABLE = new Set(['ramp', 'curve', 'lever', 'weight', 'conveyor', 'motor', 'gear', 'chain', 'bouncer', 'trapdoor', 'gate', 'pusher', 'spring', 'winch', 'plate', 'beam', 'wire', 'pendulum']);

export const POOL = GALLERY.filter((g) => g.board?.goal && (g.level === 'bench' || g.level === 'bench-big'));

/** 'YYYY-MM-DD' in local time. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNumber = (key) => Math.floor(Date.parse(`${key}T12:00:00Z`) / 86400000);

// A small seeded generator, so a day always picks the same parts.
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const baseOf = (g) => (g.level === 'bench-big' ? BIG_BENCH : BENCH);
const machineLevel = (g, extra = {}) => ({ ...baseOf(g), ...g.board, timeLimit: Math.max(20, (g.seconds || 15) + 5), ...extra });

/**
 * The repair job for a day: a level whose fixed parts are the machine less
 * the taken parts, and whose tray offers what was taken. null if none works.
 */
export function repairJob(key = dayKey()) {
  const n = dayNumber(key);
  const rand = rng(n * 2654435761);
  // walk the pool in a fixed stride, so days do not repeat until all have come round
  for (let k = 0; k < POOL.length; k++) {
    const g = POOL[(n * 7 + k) % POOL.length];
    const all = g.parts.map((p, i) => ({ id: p.id || `g${i}`, ...p }));
    const whole = simulate(machineLevel(g), all);
    if (whole.status !== 'win') continue;
    const takeable = all.filter((p) => TAKEABLE.has(p.type));
    const want = Math.min(takeable.length, 1 + (n % 2));
    for (let attempt = 0; attempt < 8; attempt++) {
      const pick = [...takeable].sort(() => rand() - 0.5).slice(0, want);
      if (!pick.length) break;
      const kept = all.filter((p) => !pick.includes(p));
      if (simulate(machineLevel(g, { fixed: kept }), []).status === 'win') continue;
      // the star time comes from the machine as the player rebuilds it
      const fixedRun = simulate(machineLevel(g, { fixed: kept }), pick.map((p, i) => ({ ...p, id: `r${i}` })));
      if (fixedRun.status !== 'win') continue;
      const counts = {};
      for (const p of pick) counts[p.type] = (counts[p.type] || 0) + 1;
      const taken = pick.length === 1 ? 'a part' : `${pick.length} parts`;
      return machineLevel(g, {
        id: `repair:${key}`,
        custom: true,
        repair: { day: key, machine: g.id },
        name: `Repair: ${g.title}`,
        goalText: `Someone took ${taken} out of the ${g.title.toLowerCase()}. Put it back together so it works again.`,
        note: g.note,
        fixed: kept,
        parts: counts,
        stars: { parts: pick.length, time: Math.ceil(fixedRun.time * 1.15 * 10) / 10 },
        hint: `Watch where it goes wrong: run it as it is, and look for the gap. The tray holds exactly what was taken.`,
        solution: pick.map(({ id, ...p }) => p),
      });
    }
  }
  return null;
}

/** Days in a row with a repair done, ending today (or yesterday, if today is not done yet). */
export function streak(done, today = dayKey()) {
  let n = 0;
  let d = new Date(`${today}T12:00:00`);
  if (!done[today]) d.setDate(d.getDate() - 1);
  while (done[dayKey(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

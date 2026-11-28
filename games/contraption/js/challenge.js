// Challenge links: a solved machine sent as a bar to beat, not a spoiler.
// The link carries the sender's numbers; the receiver watches the run with
// the parts hidden, then builds their own. Pure, so the tests can check it.

/** Clean the numbers that came in a link. */
export function cleanChallenge(c) {
  if (!c || typeof c !== 'object') return null;
  const time = Number(c.t);
  const parts = Math.round(Number(c.k));
  if (!(time > 0 && time < 600) || !(parts > 0 && parts < 500)) return null;
  const from = String(c.f || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20);
  return { from, time: Math.round(time * 100) / 100, parts };
}

export const who = (c) => c.from || 'Your friend';

/** Fewer parts wins; with the same parts, the faster machine. */
export function compare(mine, theirs) {
  if (mine.parts !== theirs.parts) return mine.parts < theirs.parts ? 1 : -1;
  if (Math.abs(mine.time - theirs.time) < 0.05) return 0;
  return mine.time < theirs.time ? 1 : -1;
}

export const numbers = (c) => `${c.parts} part${c.parts === 1 ? '' : 's'} · ${c.time.toFixed(1)} s`;

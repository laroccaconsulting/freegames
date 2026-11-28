// The first thing a new player does: mend a machine. Four latched seesaws
// with balls waiting, and one ramp missing at the top. Place it, press
// Run, and watch five balls tumble into the cup: a whole chain reaction on
// the first move. Not one of the 50 levels (so their order and saves stay
// as they are); Next leads on to level 1.
const SEESAWS = [[3, 4], [7, 7], [11, 10], [15, 13]];

export const PROLOGUE = {
  id: 'first-repair',
  chapter: -1,
  custom: true,
  prologue: true,
  name: 'The missing piece',
  goalText: 'This machine is missing one ramp. Put a ramp under the ball at the top left, then press Run.',
  w: 24,
  h: 18,
  walls: [[0, 17, 24, 1], [23.6, 0, 0.4, 17], ...SEESAWS.map(([x, y]) => [x + 1.8, y + 0.9, 0.6, 0.4])],
  goal: { x: 17.5, y: 14.5, w: 6, h: 2.5, cup: true },
  items: [{ type: 'ball', x: 1.5, y: 0.5 }, ...SEESAWS.map(([x, y]) => ({ type: 'ball', x: x + 2.55, y: y - 0.56 }))],
  // the first seesaw's short arm is shorter still, so a ball dropped straight down misses it
  fixed: SEESAWS.map(([x, y], i) => ({ id: `f${i}`, type: 'lever', p: [x, y], angle: 0, l1: i ? 1 : 0.5, l2: 3, latch: true })),
  parts: { ramp: 1 },
  stars: { parts: 1, time: 6 },
  timeLimit: 20,
  hint: 'Drag the ramp from the tray. Put its high end on the peg just under the ball, and its low end down to the right, so the ball rolls onto the first seesaw.',
  solution: [{ type: 'ramp', a: [1, 1], b: [4, 2] }],
  lesson: ['Chain reactions', 'One small push set off a whole machine: each seesaw tipped the next. Every machine in this game works like that, one part handing on to the next.'],
};

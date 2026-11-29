// The Great Machine: one long machine built from the player's own answers.
// A room is a column of stages; the ball leaves each stage through the cup
// at its exit and drops, by pipe, into the top of the next. Each stage
// starts the same way (the ball rolling off a fixed ramp at the top left),
// so a stage is a fair puzzle on its own however the last one ended, and
// running a room just runs its stages one after another. Stages have spare
// parts: any machine that works is installed. Pure (no DOM).
//
// Difficulty follows docs/contraption.md section 16: each room brings in
// one idea and runs it through four beats, introduce, develop, twist and
// payoff (Nintendo's four-step stage design); the payoff is a showier but
// not harder stage, so difficulty rises in a sawtooth across rooms rather
// than a straight climb.

const W = 16;
const H = 12;
// the way in: a short fixed ramp at the top left that the ball rolls off
const ENTRY = { id: 'in', type: 'ramp', a: [1, 2], b: [3, 3] };
const BALL = { type: 'ball', x: 1.6, y: +(2.3 - 0.55 / Math.cos(Math.atan(0.5)) - 0.02).toFixed(3) };

// Stage ids are save keys (installed machines, stars): fixed, never reused.
// A beam the ball flashes past just after the way in. (The logic rooms'
// beam in the pocket is used rather than a plate, which flickers as the
// ball settles.)
const TOP = { id: 'top', type: 'beam', a: [4, 1], b: [4, 4] };

// Build only in these windows [x, y, w, h]: everything else, row by row,
// becomes no-build (for stages whose puzzle is where, not what).
function onlyBuildIn(windows, top = 1, bottom = 10.5) {
  const out = [];
  for (let y = top; y < bottom; y += 0.5) {
    const cut = windows.filter(([, wy, , wh]) => y + 0.5 > wy && y < wy + wh).map(([wx, , ww]) => [wx, wx + ww]).sort((a, b) => a[0] - b[0]);
    let x = 0;
    for (const [a, b] of cut) {
      if (a > x) out.push([x, y, a - x, 0.5]);
      x = Math.max(x, b);
    }
    if (x < W) out.push([x, y, W - x, 0.5]);
  }
  // merge strips that line up vertically, so the board shows a few blocks
  const merged = [];
  for (const r of out) {
    const m = merged.find((q) => q[0] === r[0] && q[2] === r[2] && Math.abs(q[1] + q[3] - r[1]) < 1e-9);
    if (m) m[3] += r[3];
    else merged.push([...r]);
  }
  return merged;
}

// A stage drawn the other way round (it enters at the top right and the
// ball runs right to left), so exits and entries can zig-zag down a room
// like a marble run: each stage's exit sits over the next one's way in.
const mx = (x) => W - x;
const mpt = (q) => [mx(q[0]), q[1]];
const mrect = ([x, y, w, h]) => [W - x - w, y, w, h];
function mirrorPart(p) {
  const q = { ...p };
  if (p.p) q.p = mpt(p.p);
  if (p.a) q.a = mpt(p.a);
  if (p.b) q.b = mpt(p.b);
  if (p.type === 'curve') [q.a, q.b] = [q.b, q.a];
  if (p.type === 'lever') [q.angle, q.l1, q.l2] = [-(p.angle || 0), p.l2, p.l1];
  if (p.type === 'motor') q.dir = -(p.dir || 1);
  if (p.type === 'spring') q.dir = { 0: 180, 180: 0 }[p.dir] ?? p.dir;
  if (p.type === 'trapdoor') q.side = -(p.side ?? 1);
  return q;
}
export function mirrorStage(s) {
  const out = { ...s, enter: 'right' };
  for (const k of ['walls', 'danger', 'noBuild']) if (s[k]) out[k] = s[k].map(mrect);
  if (s.goal) out.goal = { ...s.goal, x: W - s.goal.x - s.goal.w };
  for (const k of ['fixed', 'solution']) if (s[k]) out[k] = s[k].map(mirrorPart);
  if (s.extraItems) out.extraItems = s.extraItems.map((it) => ({ ...it, x: mx(it.x) }));
  if (s.exitAt != null) out.exitAt = mx(s.exitAt);
  return out;
}

/** Where the ball leaves a stage: the middle of its exit cup (null for a lamp stage). */
export const exitX = (s) => (s.goal ? s.goal.x + s.goal.w / 2 : s.exitAt ?? null);
/** Where the ball comes in: the x of the ball on the way in. */
export const entryX = (s) => s.items[0].x;

// The linked logic rooms: a chute rolls the ball into a pocket at the far
// side (the stage's exit), where a beam sees it home; the logic sits up top.
const CHUTE = { id: 'chute', type: 'ramp', a: [3, 5], b: [12, 8] };
const POCKET_FAR = [[12.9, 8.4, 0.3, 2.6], [14.8, 6.5, 0.3, 4.5]];
const HOME_FAR = { id: 'home', type: 'beam', a: [14, 8], b: [14, 11] };
const FAR = { walls: [[0, 11, 16, 1], ...POCKET_FAR], exitAt: 14 };
const CLOCK_UP = [
  { id: 'n1', type: 'nand', p: [9, 2] },
  { id: 'd', type: 'delay', p: [9, 5], wait: 0.5 },
];
const LOOP_UP = [
  { id: 'f1', type: 'wire', a: [9, 2], b: [9, 5] },
  { id: 'f2', type: 'wire', a: [9, 5], b: [9, 2] },
];

function stage(room, i, s) {
  const right = s.enter === 'right';
  return {
    id: s.id,
    chapter: -1,
    custom: true,
    great: { room, stage: i },
    w: W,
    h: H,
    timeLimit: 12,
    walls: [[0, 11, 16, 1]],
    items: [right ? { ...BALL, x: mx(BALL.x) } : BALL, ...(s.extraItems || [])],
    ...s,
    fixed: [right ? mirrorPart(ENTRY) : ENTRY, ...(s.fixed || [])],
  };
}

const RAW_ROOMS = [
  {
    id: 'floor',
    name: 'The workshop floor',
    blurb: 'Ramps: get the ball down to the bell.',
    finale: 'Ding! The bell rings.',
    // linked: each exit sits over the next stage's way in, one ball all the way down
    linked: true,
    icon: 'bell',
    idea: ['ramp'],
    stages: [
      {
        id: 'gm-floor-1',
        beat: 'introduce',
        name: 'Stairs',
        goalText: 'Get the ball over the spikes and into the exit cup.',
        danger: [[3, 10.5, 9, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        parts: { ramp: 3 },
        stars: { parts: 1, time: 3.2 },
        hint: 'One long ramp from just under the way in, sloping gently down to the right, carries the ball over the spikes.',
        solution: [{ type: 'ramp', a: [2, 3], b: [10, 5] }],
        lesson: ['Inclined plane', 'A gentle slope keeps the ball moving without letting it fall: it trades height for distance.'],
      },
      // drawn right to left when linked (a new id: the old left-to-right stage was gm-floor-2)
      {
        id: 'gm-floor-2r',
        beat: 'develop',
        name: 'Over the wall',
        goalText: 'Clear the wall and land in the exit cup.',
        walls: [[0, 11, 16, 1], [9, 6, 1, 5]],
        danger: [[3, 10.5, 6, 0.5]],
        goal: { x: 11.5, y: 8.5, w: 4, h: 2.5, cup: true },
        parts: { ramp: 3 },
        stars: { parts: 1, time: 3 },
        hint: 'Keep the ball high: a ramp from just under the way in, ending a little above the top of the wall, throws it over.',
        solution: [{ type: 'ramp', a: [2, 3], b: [9, 5] }],
        lesson: ['Projectiles', 'Off the end of a ramp the ball flies in an arc. Where the ramp ends sets where the arc starts.'],
      },
      {
        id: 'gm-floor-4',
        beat: 'twist',
        name: 'Back under',
        goalText: 'The exit is back under the way in. Turn the ball round.',
        walls: [[0, 11, 16, 1], [0, 6.5, 4.5, 0.5]],
        danger: [[5, 10.5, 11, 0.5]],
        goal: { x: 0.5, y: 8.5, w: 3.5, h: 2.5, cup: true },
        parts: { ramp: 3 },
        stars: { parts: 1, time: 2.5 },
        hint: 'A short ramp sloping down to the left, where the ball lands, rolls it back under the shelf.',
        solution: [{ type: 'ramp', a: [6, 7], b: [8, 6] }],
        lesson: ['Changing direction', 'Something already moving can be turned round: a slope the other way trades its speed for a new direction.'],
      },
      {
        id: 'gm-floor-5',
        beat: 'payoff',
        name: 'Switchback',
        goalText: 'The long way down: under the shelf and round to the bell.',
        walls: [[0, 11, 16, 1], [5, 5, 6, 0.5], [10.5, 0, 0.5, 5.5]],
        danger: [[0, 10.5, 11, 0.5]],
        goal: { x: 12, y: 8.5, w: 3.5, h: 2.5, cup: true },
        parts: { ramp: 3 },
        stars: { parts: 1, time: 4.6 },
        hint: 'Let the ball drop off the left end of the shelf, then catch it below with a ramp running down to the right, under the shelf.',
        solution: [{ type: 'ramp', a: [2, 6], b: [11, 8] }],
        lesson: ['Planning a path', 'The ball can only go down, but down can wind back and forth. Big machines are many small slopes in a row.'],
      },
    ],
  },
  {
    id: 'seesaw',
    name: 'The seesaw shop',
    blurb: 'Levers: catch, tip and throw.',
    finale: 'Clang! The gong sounds.',
    icon: 'gong',
    idea: ['lever'],
    linked: true,
    stages: [
      {
        id: 'gm2-seesaw-1',
        beat: 'introduce',
        name: 'Catch and tip',
        goalText: 'You cannot build near the top. Catch the falling ball lower down and send it to the cup.',
        noBuild: [[0, 0, 16, 5]],
        danger: [[0, 10.5, 10, 0.5]],
        goal: { x: 11, y: 8.5, w: 4.5, h: 2.5, cup: true },
        parts: { lever: 2 },
        stars: { parts: 1, time: 2.8 },
        hint: 'A lever tilted down to the right, under where the ball falls, catches it and tips it towards the cup.',
        solution: [{ type: 'lever', p: [6, 8], angle: 30, l1: 3, l2: 3 }],
        lesson: ['Levers', 'A lever holds still until something lands on it, then turns on its peg and passes the push along.'],
      },
      {
        id: 'gm2-seesaw-2',
        beat: 'develop',
        name: 'Two tips',
        goalText: 'The cup is too far for one lever. Hand the ball from lever to lever, over the post.',
        noBuild: [[0, 0, 16, 4]],
        walls: [[0, 11, 16, 1], [8, 7, 0.5, 4]],
        danger: [[0, 10.5, 12.5, 0.5]],
        goal: { x: 13, y: 8.5, w: 2.5, h: 2.5, cup: true },
        parts: { lever: 3 },
        stars: { parts: 2, time: 2.7 },
        hint: 'Two levers tilted down to the right, the second lower and further on, each tipping the ball onto the next.',
        solution: [
          { type: 'lever', p: [6, 6], angle: 15, l1: 3, l2: 4 },
          { type: 'lever', p: [10, 7], angle: 15, l1: 3, l2: 4 },
        ],
        lesson: ['Hand-offs', 'Each lever only has to reach the next one. Long machines are short moves passed along.'],
      },
      {
        id: 'gm2-seesaw-3',
        beat: 'twist',
        name: 'Turnaround',
        goalText: 'The cup is back under the way in, and there is nowhere to build where the ball lands.',
        walls: [[0, 11, 16, 1], [0, 6.5, 4.5, 0.5], [12, 3, 0.5, 8]],
        danger: [[5, 10.5, 7, 0.5]],
        noBuild: [[5, 6, 7, 5]],
        goal: { x: 0.5, y: 8.5, w: 3.5, h: 2.5, cup: true },
        parts: { lever: 3 },
        stars: { parts: 2, time: 3.8 },
        hint: 'Catch the ball high, before the empty patch, and tip it back towards the wall on the left; a second lever there turns it down under the shelf.',
        solution: [
          { type: 'lever', p: [6, 4], angle: 15, l1: 2, l2: 4 },
          { type: 'lever', p: [2, 6], angle: 0, l1: 2, l2: 2 },
        ],
        lesson: ['Which way it tips', 'A lever sends the ball the way its low end points. Tilt it the other way and the push goes backwards.'],
      },
      {
        id: 'gm2-seesaw-4',
        beat: 'payoff',
        name: 'Cascade',
        goalText: 'Two balls hang in the air, waiting for something to rest on. Catch them, then set them all off.',
        walls: [[0, 11, 16, 1], [7.8, 5.9, 0.6, 0.4], [10.8, 8.9, 0.6, 0.4]],
        danger: [[0, 10.5, 12, 0.5], [10.8, 8.7, 0.6, 0.2]],

        extraItems: [
          { type: 'ball', x: 8.55, y: 4.44, deliver: false },
          { type: 'ball', x: 11.55, y: 7.44, deliver: false },
        ],
        goal: { x: 12.5, y: 8.5, w: 3.4, h: 2.5, cup: true },
        parts: { lever: 4 },
        stars: { parts: 3, time: 3.5 },
        hint: 'A latched lever holds a ball until something lands on it hard. Put one, level and latched, under each waiting ball, then drop your ball onto the first.',
        solution: [
          { type: 'lever', p: [6, 5], angle: 0, l1: 1, l2: 3, latch: true },
          { type: 'lever', p: [9, 8], angle: 0, l1: 1, l2: 3, latch: true },
          { type: 'lever', p: [2, 4], angle: -30, l1: 0.5, l2: 3 },
        ],
        lesson: ['Stored energy', 'Each waiting ball held a little stored energy. One small push let it all go: that is a chain reaction.'],
      },
    ],
  },
  {
    id: 'belts',
    name: 'The conveyor line',
    blurb: 'Belts and motors: carry, lift and run backwards.',
    finale: 'Whirr! The fan spins.',
    icon: 'fan',
    idea: ['conveyor', 'motor'],
    linked: true,
    stages: [
      {
        id: 'gm2-belts-1',
        beat: 'introduce',
        name: 'Carry it',
        goalText: 'Carry the ball over the spikes to the cup.',
        danger: [[0, 10.5, 12, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        parts: { conveyor: 2, motor: 2 },
        stars: { parts: 2, time: 3.6 },
        hint: 'A level belt under where the ball lands, with a motor on one of its drums. Tap the motor if the belt runs the wrong way.',
        solution: [
          { type: 'conveyor', a: [4, 8], b: [12, 8] },
          { type: 'motor', p: [4, 8], dir: 1 },
        ],
        lesson: ['Conveyors', 'A motor turns the drum, the drum drives the belt, and whatever sits on the belt goes along with it.'],
      },
      {
        id: 'gm2-belts-2',
        beat: 'develop',
        name: 'Lift',
        goalText: 'The cup is up on the shelf. Carry the ball up to it.',
        walls: [[0, 11, 16, 1], [11, 6, 5, 5]],
        goal: { x: 11.6, y: 3.5, w: 3.8, h: 2.5, cup: true },
        parts: { conveyor: 2, motor: 2 },
        stars: { parts: 2, time: 3.5 },
        hint: 'A ball rolls back down a smooth belt. Tap the belt and choose Cleats, then put a motor on one of its drums.',
        solution: [
          { type: 'conveyor', a: [2, 7], b: [9, 2], cleats: true },
          { type: 'motor', p: [2, 7], dir: 1 },
        ],
        lesson: ['Grip', 'A ball rolls back down a smooth slope. Cleats push it up instead: a lift works by pushing, not by friction.'],
      },
      {
        id: 'gm2-belts-3',
        beat: 'twist',
        name: 'Backwards',
        goalText: 'The cup is up on the ledge, back under the way in, and there is nowhere to build up high.',
        walls: [[0, 11, 16, 1], [0, 7.5, 4, 3.5], [12, 3, 0.5, 8]],
        noBuild: [[4.2, 0, 7.8, 7.6]],
        goal: { x: 0.3, y: 5.2, w: 3.5, h: 2.3, cup: true },
        parts: { conveyor: 2, motor: 2 },
        stars: { parts: 2, time: 2.8 },
        hint: 'The ball lands low. A short cleated belt running fast towards the ledge flicks it up and over into the cup.',
        solution: [
          { type: 'conveyor', a: [7, 9], b: [10, 9], cleats: true },
          { type: 'motor', p: [7, 9], dir: 1 },
        ],
        lesson: ['Reversing', 'Turn the motor the other way and the whole belt runs backwards. Direction is a setting, not a part.'],
      },
      {
        id: 'gm2-belts-4',
        beat: 'payoff',
        name: 'Escalator',
        goalText: 'The cup is past the spikes, and the ball lands at the bottom. Build a way up and over.',
        walls: [[0, 11, 16, 1], [15.6, 0, 0.4, 8.5]],
        danger: [[5, 10.5, 6, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [{ id: 'f1', type: 'ramp', a: [1, 7], b: [3, 10] }],
        parts: { conveyor: 2, motor: 2, ramp: 2 },
        stars: { parts: 2, time: 6.3 },
        hint: 'A steep belt with cleats from the bottom of the chute up past the spikes, and a motor to drive it. At the top it throws the ball on.',
        solution: [
          { type: 'conveyor', a: [4, 10], b: [9, 3], cleats: true },
          { type: 'motor', p: [4, 10], dir: 1 },
        ],
        lesson: ['Machines that lift', 'A long lift is only a belt and a motor. Pushed a little at a time, the ball climbs the whole board.'],
      },
    ],
  },
  {
    id: 'gears',
    name: 'The gear room',
    blurb: 'Gears: drive from afar, speed up, keep direction.',
    finale: 'Tick, tick, tick: the clock starts.',
    icon: 'clock',
    idea: ['gear'],
    linked: true,
    stages: [
      {
        id: 'gm2-gears-1',
        beat: 'introduce',
        name: 'Remote drive',
        goalText: 'The motor is below the belt, out of reach. Make it turn the belt.',
        danger: [[0, 10.5, 12, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [
          { id: 'belt', type: 'conveyor', a: [3, 6], b: [11, 6] },
          { id: 'm', type: 'motor', p: [11, 9], dir: -1 },
        ],
        parts: { gear: 3 },
        stars: { parts: 2, time: 5.5 },
        hint: 'Gears turn each other when their teeth touch. Put a gear on the motor and a bigger one on the belt\'s drum, so their edges meet.',
        solution: [
          { type: 'gear', p: [11, 6], teeth: 20 },
          { type: 'gear', p: [11, 9], teeth: 10 },
        ],
        lesson: ['Gears', 'Gears whose teeth touch turn each other, the opposite way round. Turning can travel to where a motor cannot go.'],
      },
      {
        id: 'gm2-gears-2',
        beat: 'develop',
        name: 'Gear up',
        goalText: 'The belt has to throw the ball over the spikes. Make it fast.',
        danger: [[0, 10.5, 11.6, 0.5]],
        noBuild: [[3.5, 5.6, 2.3, 4], [10.2, 5.6, 1.3, 4]],
        goal: { x: 11.6, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [{ id: 'm', type: 'motor', p: [8, 8], dir: -1 }],
        parts: { conveyor: 2, gear: 3 },
        stars: { parts: 3, time: 3 },
        hint: 'A belt under where the ball lands, ending above the motor. A big gear driving a small one turns it faster: put the big one on the motor.',
        solution: [
          { type: 'conveyor', a: [3, 5], b: [8, 5] },
          { type: 'gear', p: [8, 8], teeth: 20 },
          { type: 'gear', p: [8, 5], teeth: 10 },
        ],
        lesson: ['Gear ratio', 'Twenty teeth driving ten turn it twice as fast: the ratio of teeth is the ratio of speeds.'],
      },
      {
        id: 'gm2-gears-3',
        beat: 'twist',
        name: 'Same way round',
        goalText: 'The belt has to carry the ball to the right, and the motor is a long way below it.',
        danger: [[0, 10.5, 12, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [
          { id: 'belt', type: 'conveyor', a: [3, 6], b: [11, 6] },
          { id: 'm', type: 'motor', p: [11, 10], dir: 1 },
        ],
        parts: { gear: 4 },
        stars: { parts: 3, time: 3.6 },
        hint: 'Meshed gears turn opposite ways. Three in a row, motor to belt, make the belt turn the motor\'s way.',
        solution: [
          { type: 'gear', p: [11, 6], teeth: 10 },
          { type: 'gear', p: [11, 8], teeth: 10 },
          { type: 'gear', p: [11, 10], teeth: 10 },
        ],
        lesson: ['Idler gears', 'A gear in between changes nothing but the direction: two flips make the far gear turn the motor\'s way.'],
      },
      {
        id: 'gm2-gears-4',
        beat: 'payoff',
        name: 'Gear train',
        goalText: 'The motor is up in the corner, far from the belt. Build a train of gears to reach it.',
        danger: [[0, 10.5, 12.4, 0.5]],
        goal: { x: 12.4, y: 8.5, w: 3.2, h: 2.5, cup: true },
        fixed: [
          { id: 'belt', type: 'conveyor', a: [4, 8], b: [11, 6], cleats: true },
          { id: 'd', type: 'gear', p: [11, 6], teeth: 10 },
          { id: 'm', type: 'motor', p: [13, 2], dir: -1 },
        ],
        parts: { gear: 4 },
        stars: { parts: 3, time: 4 },
        hint: 'Gears in a row pass the turning along, each touching the next: up from the belt\'s gear, across, and up to the motor.',
        solution: [
          { type: 'gear', p: [11, 4], teeth: 10 },
          { type: 'gear', p: [13, 4], teeth: 10 },
          { type: 'gear', p: [13, 2], teeth: 10 },
        ],
        lesson: ['Gear trains', 'Gears in a row pass the turning along, each one the other way. A clock is a train like this, only longer.'],
      },
    ],
  },
  {
    id: 'chains',
    name: 'The chain shop',
    blurb: 'Chains: send the turning a long way, the same way round.',
    finale: 'Rattle! The chain pulls the flag up.',
    icon: 'flag',
    idea: ['chain'],
    linked: true,
    stages: [
      {
        id: 'gm2-chains-1',
        beat: 'introduce',
        name: 'Long reach',
        goalText: 'The motor is up in the corner, far from the belt.',
        danger: [[0, 10.5, 11, 0.5]],
        goal: { x: 11.5, y: 8.5, w: 4, h: 2.5, cup: true },
        fixed: [
          { id: 'belt', type: 'conveyor', a: [3, 6], b: [10, 6] },
          { id: 'dg', type: 'gear', p: [10, 6], teeth: 10 },
          { id: 'm', type: 'motor', p: [14, 2], dir: 1 },
        ],
        parts: { gear: 2, chain: 2 },
        stars: { parts: 2, time: 3.6 },
        hint: 'A chain runs between two gears. Put a gear on the motor, then chain it to the gear on the belt\'s drum.',
        solution: [
          { type: 'gear', p: [14, 2], teeth: 10 },
          { type: 'chain', a: [14, 2], b: [10, 6] },
        ],
        lesson: ['Chain drives', 'A chain carries turning across a gap, and both gears turn the same way round, like a bicycle.'],
      },
      {
        id: 'gm2-chains-2',
        beat: 'develop',
        name: 'Two belts',
        goalText: 'The ball rides one belt, then drops onto another. There is only one motor.',
        danger: [[0, 10.5, 13.4, 0.5]],
        goal: { x: 13.4, y: 8.5, w: 2.4, h: 2.5, cup: true },
        fixed: [
          { id: 'b1', type: 'conveyor', a: [3, 5], b: [8, 5] },
          { id: 'g1', type: 'gear', p: [8, 5], teeth: 10 },
          { id: 'b2', type: 'conveyor', a: [8, 8], b: [13, 8] },
          { id: 'm', type: 'motor', p: [14, 2], dir: 1 },
        ],
        parts: { gear: 3, chain: 3 },
        stars: { parts: 4, time: 4 },
        hint: 'Gears on the motor and on the lower belt\'s drum, then chains from the motor to the top belt and from the top belt to the lower one.',
        solution: [
          { type: 'gear', p: [14, 2], teeth: 10 },
          { type: 'gear', p: [8, 8], teeth: 10 },
          { type: 'chain', a: [14, 2], b: [8, 5] },
          { type: 'chain', a: [8, 5], b: [8, 8] },
        ],
        lesson: ['Sharing power', 'One motor can drive many things. Each chain passes the same turning on to one more.'],
      },
      {
        id: 'gm2-chains-3',
        beat: 'twist',
        name: 'Flip it',
        goalText: 'The motor turns the wrong way for this belt.',
        danger: [[0, 10.5, 11, 0.5]],
        goal: { x: 11.5, y: 8.5, w: 4, h: 2.5, cup: true },
        fixed: [
          { id: 'belt', type: 'conveyor', a: [3, 6], b: [10, 6] },
          { id: 'dg', type: 'gear', p: [10, 6], teeth: 10 },
          { id: 'm', type: 'motor', p: [14, 2], dir: -1 },
        ],
        parts: { gear: 3, chain: 2 },
        stars: { parts: 3, time: 3.5 },
        hint: 'A chain keeps the direction; meshed gears reverse it. A gear on the motor, a second touching it, and a chain from the second to the belt.',
        solution: [
          { type: 'gear', p: [14, 2], teeth: 10 },
          { type: 'gear', p: [14, 4], teeth: 10 },
          { type: 'chain', a: [14, 4], b: [10, 6] },
        ],
        lesson: ['Gears flip, chains do not', 'Meshed gears reverse the turning; a chain keeps it. Mix them to get the direction you need.'],
      },
      {
        id: 'gm2-chains-4',
        beat: 'payoff',
        name: 'Chain lift',
        goalText: 'The lift is built, but its motor is up in the corner.',
        walls: [[0, 11, 16, 1], [15.6, 0, 0.4, 8.5]],
        danger: [[5, 10.5, 6, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [
          { id: 'f1', type: 'ramp', a: [1, 7], b: [3, 10] },
          { id: 'belt', type: 'conveyor', a: [4, 10], b: [9, 3], cleats: true },
          { id: 'f2', type: 'ramp', a: [10, 3], b: [14, 7] },
          { id: 'm', type: 'motor', p: [13, 1], dir: 1 },
        ],
        parts: { gear: 3, chain: 2 },
        stars: { parts: 3, time: 7.3 },
        hint: 'Gears on the motor and on the top drum of the lift, then a chain between them.',
        solution: [
          { type: 'gear', p: [9, 3], teeth: 10 },
          { type: 'gear', p: [13, 1], teeth: 10 },
          { type: 'chain', a: [13, 1], b: [9, 3] },
        ],
        lesson: ['Transmission', 'Motor, gear, chain, gear, belt: power can pass through many parts before it does the work.'],
      },
    ],
  },
  {
    id: 'bounce',
    name: 'The bounce house',
    blurb: 'Bouncers: turn a fall into a throw.',
    finale: 'Boing! The jack-in-the-box pops.',
    icon: 'jack',
    idea: ['bouncer'],
    linked: true,
    stages: [
      {
        id: 'gm2-bounce-1',
        beat: 'introduce',
        name: 'Double bounce',
        goalText: 'The cup is under a roof, behind a post.',
        walls: [[0, 11, 16, 1], [9, 6.5, 7, 0.5], [6, 7, 0.5, 4]],
        danger: [[0, 10.5, 6, 0.5]],
        goal: { x: 11, y: 8.5, w: 4.5, h: 2.5, cup: true },
        parts: { bouncer: 3 },
        stars: { parts: 2, time: 2.8 },
        hint: 'A bouncer gives back most of the speed the ball brings. One high up sends it over the post; a second, low on the other side, sends it in under the roof.',
        solution: [
          { type: 'bouncer', a: [3, 4], b: [4, 4] },
          { type: 'bouncer', a: [10, 9], b: [8, 8] },
        ],
        lesson: ['Elastic collisions', 'A bouncer gives back most of the speed the ball brings: a fall becomes a throw, aimed by the tilt of the pad.'],
      },
      {
        id: 'gm2-bounce-2',
        beat: 'develop',
        name: 'Up and over',
        goalText: 'The cup is up on a shelf, higher than where the ball lands.',
        walls: [[0, 11, 16, 1], [11, 7, 5, 4]],
        danger: [[0, 10.5, 11, 0.5]],
        goal: { x: 11.6, y: 5.2, w: 3.8, h: 1.8, cup: true },
        parts: { bouncer: 3 },
        stars: { parts: 2, time: 2.7 },
        hint: 'Bounce it early, while it is still high: each bounce loses a little height, so two quick ones can step it up and across.',
        solution: [
          { type: 'bouncer', a: [3, 4], b: [5, 5] },
          { type: 'bouncer', a: [7, 7], b: [9, 7] },
        ],
        lesson: ['Energy kept', 'A ball can never bounce higher than it fell from, but a good bounce keeps most of the height, enough to climb a shelf.'],
      },
      {
        id: 'gm2-bounce-3',
        beat: 'twist',
        name: 'The pit',
        goalText: 'The cup is up on the shelf again, and the ball falls into a pit you cannot build in.',
        walls: [[0, 11, 16, 1], [11, 7, 5, 4]],
        danger: [[0, 10.5, 11, 0.5]],
        noBuild: [[2.5, 6, 5, 5]],
        goal: { x: 11.6, y: 5.2, w: 3.8, h: 1.8, cup: true },
        parts: { bouncer: 3, ramp: 2 },
        stars: { parts: 2, time: 3 },
        hint: 'Catch the ball before the pit with a ramp, and let it run onto a bouncer that throws it up to the shelf.',
        solution: [
          { type: 'ramp', a: [3, 3], b: [6, 5] },
          { type: 'bouncer', a: [9, 5], b: [6, 5] },
        ],
        lesson: ['Tools together', 'A ramp to aim, a bouncer to throw: most machines are two simple parts doing two jobs.'],
      },
      {
        id: 'gm2-bounce-4',
        beat: 'payoff',
        name: 'Bounce house',
        goalText: 'Hop the ball over the spikes to the cup. You can only build in the three gaps.',
        danger: [[0, 10.5, 13, 0.5]],
        noBuild: onlyBuildIn([[1.6, 5.4, 4, 1.2], [5.6, 7.4, 3, 1.2], [9.6, 8.4, 3, 1.2]]),
        goal: { x: 13, y: 8.5, w: 2.6, h: 2.5, cup: true },
        parts: { bouncer: 4 },
        stars: { parts: 3, time: 3.5 },
        hint: 'Three flat pads, each a little lower and further on than the last, hop the ball home.',
        solution: [
          { type: 'bouncer', a: [2, 6], b: [5, 6] },
          { type: 'bouncer', a: [6, 8], b: [8, 8] },
          { type: 'bouncer', a: [10, 9], b: [12, 9] },
        ],
        lesson: ['Chain of bounces', 'Each pad passes the ball on with a little less height. Line them up and they hop it all the way home.'],
      },
    ],
  },
  {
    id: 'signals',
    name: 'The signal box',
    blurb: 'Sensors and wires: the machine reacts to the ball.',
    finale: 'Beep beep! The lights flash.',
    icon: 'beacon',
    idea: ['wire', 'beam', 'plate'],
    linked: true,
    stages: [
      {
        id: 'gm2-signals-1',
        beat: 'introduce',
        name: 'Trapdoor',
        goalText: 'The pocket at the far end has a trapdoor floor that stays shut.',
        walls: [[0, 11, 16, 1], [11.5, 6.6, 0.4, 4.4], [15.2, 4.8, 0.4, 3.1], [14.6, 9.6, 0.4, 1.4]],
        danger: [[0, 10.5, 11.5, 0.5]],
        goal: { x: 11.95, y: 9, w: 2.6, h: 2 },
        fixed: [{ id: 'td', type: 'trapdoor', p: [15, 8], l: 3, angle: 0, side: -1 }, { id: 'r', type: 'ramp', a: [3, 4], b: [11, 6] }],
        parts: { beam: 2, wire: 2 },
        stars: { parts: 2, time: 3.5 },
        hint: 'A beam across the pocket sees the ball land; wired to the trapdoor\'s hinge, it lets the ball through.',
        solution: [
          { type: 'beam', a: [12, 7], b: [15, 7] },
          { type: 'wire', a: [12, 7], b: [15, 8] },
        ],
        lesson: ['Sensors', 'A beam notices the ball passing and sends a signal down the wire. The trapdoor waits for it, then lets go.'],
      },
      {
        id: 'gm2-signals-2',
        beat: 'develop',
        name: 'Switch it on',
        goalText: 'The motor waits for a signal. Carry the ball over the spikes.',
        danger: [[0, 10.5, 12.5, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [{ id: 'm', type: 'motor', p: [3, 8], dir: 1, switched: true }],
        parts: { conveyor: 2, beam: 2, wire: 2 },
        stars: { parts: 3, time: 5 },
        hint: 'A belt from the motor out over the spikes, a beam where the ball falls past, and a wire from the beam\'s lamp end to the motor.',
        solution: [
          { type: 'conveyor', a: [3, 8], b: [12, 8] },
          { type: 'beam', a: [4, 6], b: [8, 6] },
          { type: 'wire', a: [4, 6], b: [3, 8] },
        ],
        lesson: ['Switches', 'A motor that waits runs only while its signal is on. A short nudge is enough to set a ball rolling.'],
      },
      {
        id: 'gm2-signals-3',
        beat: 'twist',
        name: 'Hand-off',
        goalText: 'The belt waits for a signal, and the ball cannot hold a switch down by itself.',
        walls: [[0, 11, 16, 1], [10.6, 6.5, 0.3, 1.2], [13.1, 6.5, 0.3, 1.2]],
        danger: [[0, 10.5, 11.2, 0.5]],
        goal: { x: 11.2, y: 8.6, w: 3.8, h: 2.4, cup: true },
        extraItems: [{ type: 'crate', x: 12, y: 2.4, deliver: false }],
        fixed: [
          { id: 'belt', type: 'conveyor', a: [3, 9], b: [11, 9], cleats: true },
          { id: 'm', type: 'motor', p: [3, 9], dir: 1, switched: true },
          { id: 'td', type: 'trapdoor', p: [13, 3], l: 2, angle: 0, side: -1 },
          { id: 'bm', type: 'beam', a: [4, 6], b: [7, 6] },
        ],
        parts: { plate: 2, wire: 3 },
        stars: { parts: 3, time: 3.6 },
        hint: 'Let the ball open the trapdoor holding the crate (beam to hinge), put a plate in the tray under it, and wire the plate to the belt\'s motor. The crate keeps the plate pressed.',
        solution: [
          { type: 'plate', p: [12, 7] },
          { type: 'wire', a: [4, 6], b: [13, 3] },
          { type: 'wire', a: [12, 7], b: [3, 9] },
        ],
        lesson: ['Holding a signal', 'A plate is on while something rests on it. Let something that stays put hold the switch for you.'],
      },
      {
        id: 'gm2-signals-4',
        beat: 'payoff',
        name: 'Relay',
        goalText: 'Two belts wait for signals. The first one already listens to its beam.',
        danger: [[0, 10.5, 13.3, 0.5]],
        goal: { x: 13.3, y: 9.6, w: 2.5, h: 1.4, cup: true },
        fixed: [
          { id: 'b1', type: 'conveyor', a: [3, 8], b: [8, 8] },
          { id: 'm1', type: 'motor', p: [3, 8], dir: 1, switched: true },
          { id: 'bm1', type: 'beam', a: [4, 6], b: [7, 6] },
          { id: 'w0', type: 'wire', a: [4, 6], b: [3, 8] },
          { id: 'b2', type: 'conveyor', a: [9, 9], b: [13, 9], cleats: true },
          { id: 'm2', type: 'motor', p: [9, 9], dir: 1, switched: true },
        ],
        parts: { beam: 2, wire: 2 },
        stars: { parts: 2, time: 4.1 },
        hint: 'The second belt needs its own beam, where the ball comes off the first belt, wired to its motor.',
        solution: [
          { type: 'beam', a: [9, 8], b: [12, 8] },
          { type: 'wire', a: [9, 8], b: [9, 9] },
        ],
        lesson: ['Chain reaction', 'Each stage switches on the next as the ball arrives. Long machines are built from little handovers like this.'],
      },
    ],
  },
  {
    id: 'logic',
    name: 'The logic lab',
    blurb: 'NAND gates: turn signals upside down, and make a clock.',
    finale: 'Blink, blink: the sign lights up.',
    icon: 'sign',
    idea: ['nand', 'delay'],
    linked: true,
    stages: [
      {
        id: 'gm2-logic-1',
        beat: 'introduce',
        name: 'Upside down',
        goalText: 'The lamp has to be lit until the ball is home in the pocket, then go dark and stay dark.',
        ...FAR,
        signalGoal: { lamp: 'lamp', hold: 0.8, darkHold: 2 },
        fixed: [CHUTE, HOME_FAR, { id: 'n1', type: 'nand', p: [11, 3] }, { id: 'lamp', type: 'pixel', p: [14, 3], mode: 'lamp' }],
        parts: { wire: 3 },
        stars: { parts: 2, time: 4.6 },
        hint: 'A NAND is on unless all its inputs are on. Wire the pocket\'s beam into the NAND, and the NAND to the lamp.',
        solution: [
          { type: 'wire', a: [14, 8], b: [11, 3] },
          { type: 'wire', a: [11, 3], b: [14, 3] },
        ],
        lesson: ['NOT', 'A NAND with one input turns it upside down: on becomes off, off becomes on.'],
      },
      {
        id: 'gm2-logic-2',
        beat: 'develop',
        name: 'Heartbeat',
        goalText: 'Make the lamp blink three times.',
        ...FAR,
        signalGoal: { lamp: 'lamp', blinks: 3 },
        fixed: [CHUTE, { id: 'd', type: 'delay', p: [9, 5], wait: 0.5 }, { id: 'lamp', type: 'pixel', p: [14, 3], mode: 'lamp' }],
        parts: { nand: 2, wire: 4 },
        stars: { parts: 4, time: 2.6 },
        hint: 'A NAND whose output comes back to its input through the delay keeps flipping. NAND to delay, delay to NAND, NAND to the lamp.',
        solution: [
          { type: 'nand', p: [9, 2] },
          { type: 'wire', a: [9, 2], b: [9, 5] },
          { type: 'wire', a: [9, 5], b: [9, 2] },
          { type: 'wire', a: [9, 2], b: [14, 3] },
        ],
        lesson: ['Oscillators', 'A NOT that hears itself a moment late flips for ever. That is the tick inside every clock.'],
      },
      {
        id: 'gm2-logic-3',
        beat: 'twist',
        name: 'Blink when home',
        goalText: 'The clock ticks from the start. Keep the lamp dark until the ball is home, then blink three times.',
        ...FAR,
        signalGoal: { lamp: 'lamp', darkUntil: 1.5, blinks: 3 },
        fixed: [CHUTE, HOME_FAR, ...CLOCK_UP, ...LOOP_UP, { id: 'lamp', type: 'pixel', p: [14, 3], mode: 'lamp' }],
        parts: { nand: 2, wire: 4 },
        stars: { parts: 4, time: 4.6 },
        hint: 'Wire the pocket\'s beam into the clock\'s NAND: with the ball away it holds still, on. Then turn that upside down with a second NAND before the lamp.',
        solution: [
          { type: 'wire', a: [14, 8], b: [9, 2] },
          { type: 'nand', p: [12, 2] },
          { type: 'wire', a: [9, 2], b: [12, 2] },
          { type: 'wire', a: [12, 2], b: [14, 3] },
        ],
        lesson: ['Gating', 'A second input can hold a clock still until it is needed. Logic decides when things happen.'],
      },
      {
        id: 'gm2-logic-4',
        beat: 'payoff',
        name: 'Light show',
        goalText: 'The show is half built. Dark until the ball is home, then five blinks.',
        ...FAR,
        signalGoal: { lamp: 'lamp', darkUntil: 1.5, blinks: 5 },
        fixed: [
          CHUTE,
          HOME_FAR,
          ...CLOCK_UP,
          { id: 'n2', type: 'nand', p: [12, 2] },
          { id: 'f3', type: 'wire', a: [9, 2], b: [12, 2] },
          { id: 'lamp', type: 'pixel', p: [14, 3], mode: 'lamp' },
          { id: 'f4', type: 'wire', a: [12, 2], b: [14, 3] },
        ],
        parts: { wire: 4 },
        stars: { parts: 3, time: 7 },
        hint: 'The clock is missing its loop (NAND to delay and back), and nothing starts it: wire the pocket\'s beam into the clock\'s NAND.',
        solution: [
          { type: 'wire', a: [9, 2], b: [9, 5] },
          { type: 'wire', a: [9, 5], b: [9, 2] },
          { type: 'wire', a: [14, 8], b: [9, 2] },
        ],
        lesson: ['Control', 'One small signal, a whole show. Big machines are mostly logic deciding when the moving parts move.'],
      },
    ],
  },
  {
    id: 'memory',
    name: 'The memory room',
    blurb: 'Toggles: remember a moment, and put it to work.',
    finale: 'Hush. The night light stays on.',
    icon: 'moon',
    idea: ['pixel'],
    linked: true,
    stages: [
      {
        id: 'gm2-memory-1',
        beat: 'introduce',
        name: 'Remember',
        goalText: 'The ball flashes past the beam at the top, once. Keep the lamp lit afterwards.',
        ...FAR,
        signalGoal: { lamp: 'lamp', darkUntil: 0.5, hold: 2 },
        fixed: [CHUTE, TOP, { id: 'lamp', type: 'pixel', p: [13, 3], mode: 'lamp' }],
        parts: { pixel: 2, wire: 3 },
        stars: { parts: 3, time: 3.2 },
        hint: 'A pixel set to toggle flips each time its signal comes on, and stays. Top beam to a toggle, toggle to the lamp.',
        solution: [
          { type: 'pixel', p: [9, 2], mode: 'toggle' },
          { type: 'wire', a: [4, 1], b: [9, 2] },
          { type: 'wire', a: [9, 2], b: [13, 3] },
        ],
        lesson: ['Memory', 'A toggle flips on a signal and stays flipped. One moment becomes a lasting state: one bit of memory.'],
      },
      {
        id: 'gm2-memory-2',
        beat: 'develop',
        name: 'Set and reset',
        goalText: 'Light the lamp as the ball passes the top beam, and put it out when the ball comes home.',
        ...FAR,
        signalGoal: { lamp: 'lamp', darkUntil: 0.5, hold: 0.25, darkHold: 2 },
        fixed: [CHUTE, TOP, HOME_FAR, { id: 'lamp', type: 'pixel', p: [13, 3], mode: 'lamp' }],
        parts: { pixel: 2, wire: 4 },
        stars: { parts: 4, time: 4.3 },
        hint: 'A toggle has a second pin on the peg just below it: while that is on, the toggle is cleared. Top beam to the toggle, home beam to its clear pin, toggle to the lamp.',
        solution: [
          { type: 'pixel', p: [9, 2], mode: 'toggle' },
          { type: 'wire', a: [4, 1], b: [9, 2] },
          { type: 'wire', a: [14, 8], b: [9, 3] },
          { type: 'wire', a: [9, 2], b: [13, 3] },
        ],
        lesson: ['Set and reset', 'One input turns the memory on, another clears it. This flip-flop is inside every computer.'],
      },
      {
        id: 'gm2-memory-3',
        beat: 'twist',
        name: 'Lights out',
        goalText: 'The lamp starts lit. Once the ball flashes past the top beam, the lamp must go dark for good.',
        ...FAR,
        signalGoal: { lamp: 'lamp', hold: 0.5, darkHold: 2 },
        fixed: [CHUTE, TOP, { id: 'lamp', type: 'pixel', p: [13, 3], mode: 'lamp' }],
        parts: { pixel: 2, nand: 2, wire: 4 },
        stars: { parts: 5, time: 3.3 },
        hint: 'Remember the flash with a toggle, then turn the toggle upside down with a NAND before the lamp.',
        solution: [
          { type: 'pixel', p: [8, 2], mode: 'toggle' },
          { type: 'nand', p: [11, 2] },
          { type: 'wire', a: [4, 1], b: [8, 2] },
          { type: 'wire', a: [8, 2], b: [11, 2] },
          { type: 'wire', a: [11, 2], b: [13, 3] },
        ],
        lesson: ['Memory and logic', 'Memory holds what happened; logic decides what that means. Together they make every program.'],
      },
      {
        id: 'gm2-memory-4',
        beat: 'payoff',
        name: 'Night shift',
        goalText: 'The belt waits for a signal, and the ball only flashes past the beam at the top. Get it over the spikes in time.',
        timeLimit: 5,
        danger: [[0, 10.5, 12.5, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [TOP, { id: 'belt', type: 'conveyor', a: [3, 8], b: [12, 8] }, { id: 'm', type: 'motor', p: [3, 8], dir: 1, switched: true }],
        parts: { pixel: 2, wire: 3 },
        stars: { parts: 3, time: 3.6 },
        hint: 'Remember the flash with a toggle, and wire the toggle to the belt\'s motor: one flash, and the belt runs for good.',
        solution: [
          { type: 'pixel', p: [8, 4], mode: 'toggle' },
          { type: 'wire', a: [4, 1], b: [8, 4] },
          { type: 'wire', a: [8, 4], b: [3, 8] },
        ],
        lesson: ['Remembering to act', 'A flash that is remembered keeps the machine going long after it has passed.'],
      },
    ],
  },
  {
    id: 'grand',
    name: 'The grand hall',
    blurb: 'Curves and springs: the last room, and the big finish.',
    finale: 'Ta-da! The Great Machine is complete.',
    icon: 'burst',
    idea: ['curve', 'spring'],
    linked: true,
    stages: [
      {
        id: 'gm2-grand-1',
        beat: 'introduce',
        name: 'Spring and catch',
        goalText: 'The ball drops into a pit behind a tall wall, and the cup is on the far side.',
        walls: [[0, 11, 16, 1], [4.5, 7.5, 0.4, 3.5], [8.1, 4, 0.4, 7]],
        danger: [[8.5, 10.5, 4.6, 0.5]],
        noBuild: [[0, 0, 4.4, 4]],
        goal: { x: 13.1, y: 8.5, w: 2.6, h: 2.5, cup: true },
        parts: { spring: 2, curve: 2 },
        stars: { parts: 2, time: 3.6 },
        hint: 'A spring in the pit, firing up, waiting about a second, throws the ball over the wall; a curve past the top of the wall catches it as it comes down.',
        solution: [
          { type: 'spring', p: [6, 8], dir: 270, power: 2, delay: 1 },
          { type: 'curve', a: [8, 3], b: [10, 5], bend: -0.5 },
        ],
        lesson: ['Stored energy', 'A cocked spring holds energy until it is let go, then gives it all at once: enough to throw the ball higher than it fell from.'],
      },
      {
        id: 'gm2-grand-2',
        beat: 'develop',
        name: 'Signal spring',
        goalText: 'The same leap, but the bottom of the pit is spiked: the spring has to fire just as the ball falls onto it.',
        walls: [[0, 11, 16, 1], [4.5, 7.5, 0.4, 3.5], [8.1, 4, 0.4, 7]],
        danger: [[4.9, 10.6, 3.2, 0.4], [8.5, 10.5, 4.6, 0.5]],
        noBuild: [[0, 0, 4.4, 4]],
        goal: { x: 13.1, y: 8.5, w: 2.6, h: 2.5, cup: true },
        parts: { spring: 2, beam: 2, wire: 2, curve: 2 },
        stars: { parts: 4, time: 3.6 },
        hint: 'No timer is quick enough. Put a beam across the pit above the spring and wire it to the spring: it fires the moment the ball passes.',
        solution: [
          { type: 'spring', p: [6, 9], dir: 270, power: 2, delay: 0 },
          { type: 'beam', a: [5, 8], b: [8, 8] },
          { type: 'wire', a: [5, 8], b: [6, 9] },
          { type: 'curve', a: [8, 3], b: [10, 5], bend: -0.5 },
        ],
        lesson: ['Triggers', 'A sensor can fire a spring at exactly the right moment, where a timer can only guess.'],
      },
      {
        id: 'gm2-grand-3',
        beat: 'twist',
        name: 'Grand lift',
        goalText: 'The ball lands at the bottom, the motor is up in the corner, and a wall hangs over the way to the cup.',
        walls: [[0, 11, 16, 1], [11, 0, 0.5, 6.8]],
        danger: [[5, 10.5, 7.5, 0.5]],
        noBuild: [[0, 0, 4.4, 4], [4.4, 3.5, 1.5, 3], [4.4, 6.5, 0.8, 0.9], [5.8, 8.6, 2, 1.9]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [{ id: 'f1', type: 'ramp', a: [1, 7], b: [3, 10] }, { id: 'm', type: 'motor', p: [13, 1], dir: 1 }],
        parts: { conveyor: 2, gear: 3, chain: 2, curve: 2 },
        stars: { parts: 5, time: 7.2 },
        hint: 'A cleated lift from the bottom of the chute up beside the wall, driven by a chain from the motor (gears at both ends), and a curve that catches the ball off the top and dips it under the wall.',
        solution: [
          { type: 'conveyor', a: [4, 10], b: [9, 3], cleats: true },
          { type: 'gear', p: [9, 3], teeth: 10 },
          { type: 'gear', p: [13, 1], teeth: 10 },
          { type: 'chain', a: [13, 1], b: [9, 3] },
          { type: 'curve', a: [8, 5], b: [12, 8], bend: 1.5 },
        ],
        lesson: ['Transmission', 'Motor, gear, chain, gear, belt, curve: power and the ball pass through many parts before the job is done.'],
      },
      {
        id: 'gm2-grand-4',
        beat: 'payoff',
        name: 'Curtain call',
        goalText: 'The last leap. The beam is wired and waiting; the spiked pit is all that stands between you and the end.',
        walls: [[0, 11, 16, 1], [4.5, 7.5, 0.4, 3.5], [8.1, 4, 0.4, 7]],
        danger: [[4.9, 10.6, 3.2, 0.4], [8.5, 10.5, 4.6, 0.5]],
        noBuild: [[0, 0, 4.4, 4]],
        goal: { x: 13.1, y: 8.5, w: 2.6, h: 2.5, cup: true },
        fixed: [{ id: 'bm', type: 'beam', a: [5, 8], b: [8, 8] }, { id: 'w', type: 'wire', a: [5, 8], b: [6, 9] }],
        parts: { spring: 2, curve: 2 },
        stars: { parts: 2, time: 3.6 },
        hint: 'Put the spring where the wire ends, firing up, and a curve past the top of the wall to catch the ball.',
        solution: [
          { type: 'spring', p: [6, 9], dir: 270, power: 2, delay: 0 },
          { type: 'curve', a: [8, 3], b: [10, 5], bend: -0.5 },
        ],
        lesson: ['The whole machine', 'Ramps, levers, belts, gears, chains, bounces, signals, logic, memory and springs: every Rube Goldberg machine is these, handing on to each other.'],
      },
    ],
  },
];

// Put the rooms together. Every stage is written entering at the top
// left; in a linked room each stage is drawn the other way round whenever
// the ball arrives from the right, so each exit sits over the next way in,
// and the last exit of a linked room over the first way in of the next.
function linkRooms(raw) {
  let side = 'left';
  return raw.map((r) => {
    if (!r.linked) {
      side = 'left';
      return { ...r, stages: r.stages.map((d, i) => stage(r.id, i, d)) };
    }
    const stages = r.stages.map((d, i) => {
      const s = stage(r.id, i, side === 'right' ? mirrorStage(d) : d);
      const x = exitX(s);
      side = x == null || x > W / 2 ? 'right' : 'left';
      return s;
    });
    return { ...r, stages };
  });
}

export const ROOMS = linkRooms(RAW_ROOMS);

// Rooms still being built: checked by the tests, not shown in the game.
export const DRAFT_ROOMS = [];

export const STAGES = ROOMS.flatMap((r) => r.stages);
export const stageById = (id) => STAGES.find((s) => s.id === id) || null;
export const roomOf = (s) => ROOMS.find((r) => r.id === s.great.room);

/** The stage after this one in its room, or null at the end of the room. */
export function nextStage(s) {
  const r = roomOf(s);
  return r.stages[s.great.stage + 1] || null;
}

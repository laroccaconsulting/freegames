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
function stage(room, i, s) {
  return {
    id: s.id,
    chapter: -1,
    custom: true,
    great: { room, stage: i },
    w: W,
    h: H,
    timeLimit: 12,
    walls: [[0, 11, 16, 1]],
    items: [BALL, ...(s.extraItems || [])],
    ...s,
    fixed: [ENTRY, ...(s.fixed || [])],
  };
}

export const ROOMS = [
  {
    id: 'floor',
    name: 'The workshop floor',
    blurb: 'Ramps: get the ball down to the bell.',
    finale: 'Ding! The bell rings.',
    icon: '🔔',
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
      {
        id: 'gm-floor-2',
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
        stars: { parts: 2, time: 4.6 },
        hint: 'Let the ball drop off the left end of the shelf, then catch it below with a ramp running down to the right, under the shelf.',
        solution: [
          { type: 'ramp', a: [5, 2], b: [9, 3] },
          { type: 'ramp', a: [3, 6], b: [11, 8] },
        ],
        lesson: ['Planning a path', 'The ball can only go down, but down can wind back and forth. Big machines are many small slopes in a row.'],
      },
    ].map((s, i) => stage('floor', i, s)),
  },
  {
    id: 'seesaw',
    name: 'The seesaw shop',
    blurb: 'Levers: catch, tip and throw.',
    finale: 'Clang! The gong sounds.',
    icon: '🥁',
    idea: ['lever'],
    stages: [
      {
        id: 'gm-floor-3',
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
        id: 'gm-seesaw-2',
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
        id: 'gm-seesaw-3',
        beat: 'twist',
        name: 'Turnaround',
        goalText: 'The cup is back under the way in, and there are no ramps. Make a lever send the ball back.',
        walls: [[0, 11, 16, 1], [0, 6.5, 4.5, 0.5], [12, 3, 0.5, 8]],
        danger: [[5, 10.5, 7, 0.5]],
        goal: { x: 0.5, y: 8.5, w: 3.5, h: 2.5, cup: true },
        parts: { lever: 2 },
        stars: { parts: 1, time: 3 },
        hint: 'A lever tilted down to the left, where the ball lands, tips it back under the shelf.',
        solution: [{ type: 'lever', p: [6, 7], angle: -30, l1: 2, l2: 4 }],
        lesson: ['Which way it tips', 'A lever sends the ball the way its low end points. Tilt it the other way and the push goes backwards.'],
      },
      {
        id: 'gm-seesaw-4',
        beat: 'payoff',
        name: 'Cascade',
        goalText: 'Two seesaws are latched, each with a ball waiting. Set them off.',
        walls: [[0, 11, 16, 1], [7.8, 5.9, 0.6, 0.4], [10.8, 8.9, 0.6, 0.4]],
        danger: [[0, 10.5, 12, 0.5]],
        fixed: [
          { id: 's1', type: 'lever', p: [6, 5], angle: 0, l1: 1, l2: 3, latch: true },
          { id: 's2', type: 'lever', p: [9, 8], angle: 0, l1: 1, l2: 3, latch: true },
        ],
        extraItems: [
          { type: 'ball', x: 8.55, y: 4.44, deliver: false },
          { type: 'ball', x: 11.55, y: 7.44, deliver: false },
        ],
        goal: { x: 12.5, y: 8.5, w: 3.4, h: 2.5, cup: true },
        parts: { lever: 2 },
        stars: { parts: 1, time: 3.5 },
        hint: 'A lever just under the way in, tilted down to the right, drops the ball hard onto the first seesaw.',
        solution: [{ type: 'lever', p: [2, 4], angle: -30, l1: 0.5, l2: 3 }],
        lesson: ['Stored energy', 'Each waiting ball held a little stored energy. One small push let it all go: that is a chain reaction.'],
      },
    ].map((s, i) => stage('seesaw', i, s)),
  },
  {
    id: 'belts',
    name: 'The conveyor line',
    blurb: 'Belts and motors: carry, lift and run backwards.',
    finale: 'Whirr! The fan spins.',
    icon: '🌀',
    idea: ['conveyor', 'motor'],
    stages: [
      {
        id: 'gm-belts-1',
        beat: 'introduce',
        name: 'Carry it',
        goalText: 'The motor is ready. Lay a belt from its peg, over the spikes, to the cup.',
        danger: [[0, 10.5, 12, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [{ id: 'm', type: 'motor', p: [4, 8], dir: 1 }],
        parts: { conveyor: 2 },
        stars: { parts: 1, time: 3.6 },
        hint: 'Put one end of the belt on the motor\'s peg and run it level to the right, over the spikes.',
        solution: [{ type: 'conveyor', a: [4, 8], b: [12, 8] }],
        lesson: ['Conveyors', 'A motor turns the drum, the drum drives the belt, and whatever sits on the belt goes along with it.'],
      },
      {
        id: 'gm-belts-2',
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
        id: 'gm-belts-3',
        beat: 'twist',
        name: 'Backwards',
        goalText: 'The cup is back under the way in. Make a belt carry the ball the other way.',
        walls: [[0, 11, 16, 1], [0, 6.5, 4.5, 0.5], [12, 3, 0.5, 8]],
        danger: [[5, 10.5, 7, 0.5]],
        goal: { x: 0.5, y: 8.5, w: 3.5, h: 2.5, cup: true },
        parts: { conveyor: 2, motor: 2 },
        stars: { parts: 2, time: 2.5 },
        hint: 'Lay a belt where the ball lands, put a motor on a drum, and tap the motor to turn it the other way.',
        solution: [
          { type: 'conveyor', a: [5, 9], b: [8, 7] },
          { type: 'motor', p: [5, 9], dir: -1 },
        ],
        lesson: ['Reversing', 'Turn the motor the other way and the whole belt runs backwards. Direction is a setting, not a part.'],
      },
      {
        id: 'gm-belts-4',
        beat: 'payoff',
        name: 'Escalator',
        goalText: 'A long lift is already built, but nothing drives it. Give it a motor.',
        walls: [[0, 11, 16, 1], [15.6, 0, 0.4, 8.5]],
        danger: [[5, 10.5, 6, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [
          { id: 'f1', type: 'ramp', a: [1, 7], b: [3, 10] },
          { id: 'belt', type: 'conveyor', a: [4, 10], b: [9, 3], cleats: true },
          { id: 'f2', type: 'ramp', a: [10, 3], b: [14, 7] },
        ],
        parts: { motor: 2 },
        stars: { parts: 1, time: 6.3 },
        hint: 'Put a motor on either drum of the lift. If the ball just sits there, tap the motor to turn it the other way.',
        solution: [{ type: 'motor', p: [4, 10], dir: 1 }],
        lesson: ['Machines that lift', 'A long lift is only a belt and a motor. Pushed a little at a time, the ball climbs the whole board.'],
      },
    ].map((s, i) => stage('belts', i, s)),
  },
  {
    id: 'gears',
    name: 'The gear room',
    blurb: 'Gears: drive from afar, speed up, keep direction.',
    finale: 'Tick, tick, tick: the clock starts.',
    icon: '⏰',
    idea: ['gear'],
    stages: [
      {
        id: 'gm-gears-1',
        beat: 'introduce',
        name: 'Remote drive',
        goalText: 'The motor is below, out of reach of the belt. Add one gear so the motor turns the belt.',
        danger: [[0, 10.5, 12, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [
          { id: 'belt', type: 'conveyor', a: [3, 6], b: [11, 6] },
          { id: 'mg', type: 'gear', p: [11, 9], teeth: 10 },
          { id: 'm', type: 'motor', p: [11, 9], dir: -1 },
        ],
        parts: { gear: 2 },
        stars: { parts: 1, time: 5.5 },
        hint: 'Gears turn each other when their teeth touch. The motor\'s gear is 3 cells below the belt\'s end: a 20-tooth gear on the belt\'s drum reaches it.',
        solution: [{ type: 'gear', p: [11, 6], teeth: 20 }],
        lesson: ['Gears', 'Gears whose teeth touch turn each other, the opposite way round. Turning can travel to where a motor cannot go.'],
      },
      {
        id: 'gm-gears-2',
        beat: 'develop',
        name: 'Gear up',
        goalText: 'The belt has to throw the ball over the spikes. Make it fast.',
        danger: [[0, 10.5, 10.6, 0.5]],
        goal: { x: 10.6, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [
          { id: 'belt', type: 'conveyor', a: [2, 5], b: [7, 5] },
          { id: 'm', type: 'motor', p: [7, 8], dir: -1 },
        ],
        parts: { gear: 3 },
        stars: { parts: 2, time: 3 },
        hint: 'A big gear driving a small one turns it faster. Put the big gear on the motor and the small one on the belt\'s drum.',
        solution: [
          { type: 'gear', p: [7, 8], teeth: 20 },
          { type: 'gear', p: [7, 5], teeth: 10 },
        ],
        lesson: ['Gear ratio', 'Twenty teeth driving ten turn it twice as fast: the ratio of teeth is the ratio of speeds.'],
      },
      {
        id: 'gm-gears-3',
        beat: 'twist',
        name: 'Same way round',
        goalText: 'Two gears that do not touch. Join them so the belt turns the same way as the motor.',
        danger: [[0, 10.5, 12, 0.5]],
        goal: { x: 12.5, y: 8.5, w: 3, h: 2.5, cup: true },
        fixed: [
          { id: 'belt', type: 'conveyor', a: [3, 6], b: [11, 6] },
          { id: 'dg', type: 'gear', p: [11, 6], teeth: 10 },
          { id: 'mg', type: 'gear', p: [11, 10], teeth: 10 },
          { id: 'm', type: 'motor', p: [11, 10], dir: 1 },
        ],
        parts: { gear: 2 },
        stars: { parts: 1, time: 3.6 },
        hint: 'A gear in the middle touching both passes the turning on. It flips the direction twice, so the belt turns the motor\'s way.',
        solution: [{ type: 'gear', p: [11, 8], teeth: 10 }],
        lesson: ['Idler gears', 'A gear in between changes nothing but the direction: two flips make the far gear turn the motor\'s way.'],
      },
      {
        id: 'gm-gears-4',
        beat: 'payoff',
        name: 'Gear train',
        goalText: 'A whole train of gears waits for its motor. Give the motor a gear.',
        danger: [[0, 10.5, 9.5, 0.5]],
        goal: { x: 9.8, y: 8.5, w: 2.8, h: 2.5, cup: true },
        fixed: [
          { id: 'belt', type: 'conveyor', a: [3, 6], b: [9, 6] },
          { id: 'd', type: 'gear', p: [9, 6], teeth: 10 },
          { id: 't1', type: 'gear', p: [11, 6], teeth: 10 },
          { id: 't2', type: 'gear', p: [13, 6], teeth: 10 },
          { id: 'm', type: 'motor', p: [13, 4], dir: -1 },
        ],
        parts: { gear: 2 },
        stars: { parts: 1, time: 3.5 },
        hint: 'The motor sits 2 cells above the last gear of the train: a 10-tooth gear on the motor meshes with it.',
        solution: [{ type: 'gear', p: [13, 4], teeth: 10 }],
        lesson: ['Gear trains', 'Gears in a row pass the turning along, each one the other way. A clock is a train like this, only longer.'],
      },
    ].map((s, i) => stage('gears', i, s)),
  },
];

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

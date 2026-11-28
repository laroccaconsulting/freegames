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
    items: [BALL],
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
];

// Rooms still being built: checked by the tests, not shown in the game.
export const DRAFT_ROOMS = [
  {
    id: 'seesaw',
    name: 'The seesaw shop',
    blurb: 'Levers: catch, tip and throw.',
    finale: 'Clang! The gong sounds.',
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
    ].map((s, i) => stage('seesaw', i, s)),
  },
];

export const STAGES = ROOMS.flatMap((r) => r.stages);
export const stageById = (id) => STAGES.find((s) => s.id === id) || null;
export const roomOf = (s) => ROOMS.find((r) => r.id === s.great.room);

/** The stage after this one in its room, or null at the end of the room. */
export function nextStage(s) {
  const r = roomOf(s);
  return r.stages[s.great.stage + 1] || null;
}

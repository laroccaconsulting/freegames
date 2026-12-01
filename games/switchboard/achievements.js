// Switchboard's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first', title: 'Lights out', desc: 'Turn every light off.' },
  { id: 'par', title: 'Electrician', desc: 'Finish in par taps without a hint.' },
  { id: 'seven', title: 'Control room', desc: 'Finish a 7×7 board.' },
  { id: 'daily', title: 'Night shift', desc: 'Finish the daily board.' },
  { id: 'solved-25', title: 'Switched on', desc: 'Finish 25 boards.', goal: 25 },
];

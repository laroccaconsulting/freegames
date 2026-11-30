// This game's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach, for
// achievements that fill up. secret: hidden until unlocked.
export default [
  { id: 'first', title: 'Check and mate', desc: 'Solve your first puzzle.' },
  { id: 'one-10', title: 'Sharp eyes', desc: 'Solve 10 mates in one.', goal: 10 },
  { id: 'two', title: 'The quiet move', desc: 'Solve a mate in two.' },
  { id: 'hard', title: 'In a crowd', desc: 'Solve a crowded mate in two.' },
  { id: 'solved-50', title: 'Tactician', desc: 'Solve 50 puzzles.', goal: 50 },
  { id: 'daily', title: 'Daily three', desc: 'Finish a daily set.' },
  { id: 'daily-clean', title: 'Clean sheet', desc: 'Finish a daily set with no misses and no hints.' },
  { id: 'streak-7', title: 'Week of mates', desc: 'Finish the daily set 7 days in a row.', goal: 7 },
  { id: 'promote', title: 'A new queen', desc: 'Mate with a pawn promotion.', secret: true },
  { id: 'knight', title: 'Smothered', desc: 'Deliver mate with a knight.', secret: true },
];

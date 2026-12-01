// Merge's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 't128', title: 'Getting somewhere', desc: 'Make a 128 tile.' },
  { id: 't512', title: 'Half a thousand', desc: 'Make a 512 tile.' },
  { id: 't1024', title: 'Kilo', desc: 'Make a 1024 tile.' },
  { id: 't2048', title: 'The big one', desc: 'Make a 2048 tile.' },
  { id: 'daily', title: 'Daily slide', desc: 'Finish the daily game.' },
  { id: 'games-10', title: 'Slider', desc: 'Finish 10 games.', goal: 10 },
];

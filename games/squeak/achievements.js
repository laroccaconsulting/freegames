// Squeak's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-clear', title: 'Crumbs gone', desc: 'Clear a maze.' },
  { id: 'clean', title: 'Not a whisker', desc: 'Clear a maze without being caught.' },
  { id: 'all-four', title: 'Turned tables', desc: 'Send all four cats home on one piece of cheese.' },
  { id: 'maze-5', title: 'Maze 5', desc: 'Reach maze 5.', goal: 5 },
  { id: 'maze-10', title: 'Maze 10', desc: 'Reach maze 10.', goal: 10 },
  { id: 'score-20000', title: 'Fat mouse', desc: 'Score 20,000 in one game.', goal: 20000 },
  { id: 'daily', title: 'Daily maze', desc: 'Clear the daily maze.' },
  { id: 'crumbs-5000', title: 'Five thousand crumbs', desc: 'Eat 5,000 crumbs in all.', goal: 5000 },
];

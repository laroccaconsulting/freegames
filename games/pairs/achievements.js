// Pairs' achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first', title: 'Matched up', desc: 'Find every pair.' },
  { id: 'sharp', title: 'Sharp memory', desc: 'Finish in par turns or fewer.' },
  { id: 'no-repeat', title: 'Never twice', desc: 'Finish without missing on two cards you had already seen.' },
  { id: 'streak-5', title: 'On a roll', desc: 'Find 5 pairs in a row.' },
  { id: 'huge', title: 'Thirty cards', desc: 'Finish a Huge board.' },
  { id: 'daily', title: 'Daily deal', desc: 'Finish the daily board.' },
  { id: 'games-25', title: 'Card sharp', desc: 'Finish 25 boards.', goal: 25 },
];

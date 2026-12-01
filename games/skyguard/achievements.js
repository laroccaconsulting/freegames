// Skyguard's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'wave-1', title: 'Held the line', desc: 'Survive a wave.' },
  { id: 'wave-5', title: 'Night watch', desc: 'Reach wave 5.', goal: 5 },
  { id: 'wave-10', title: 'Long night', desc: 'Reach wave 10.', goal: 10 },
  { id: 'untouched', title: 'Not a scratch', desc: 'Finish a wave with all six cities standing.' },
  { id: 'chain-3', title: 'Chain reaction', desc: 'Catch three missiles in one chain of bursts.' },
  { id: 'games-20', title: 'Veteran', desc: 'Play 20 games.', goal: 20 },
];

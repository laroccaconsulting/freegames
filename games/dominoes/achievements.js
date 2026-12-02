// Dominoes' achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-round', title: 'Out first', desc: 'Win a round.' },
  { id: 'big-round', title: 'Heavy hand', desc: 'Score 30 or more in one round.' },
  { id: 'blocked', title: 'Lock-up', desc: 'Win a blocked round.' },
  { id: 'match', title: 'Match point', desc: 'Win a match.' },
  { id: 'beat-hard', title: 'Bone reader', desc: 'Win a match against the Hard computer.' },
  { id: 'shutout', title: 'Shut out', desc: 'Win a match without the computer scoring.' },
];

// Gin Rummy's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-round', title: 'First knock', desc: 'Win a hand.' },
  { id: 'gin', title: 'Gin!', desc: 'Go gin: no deadwood at all.' },
  { id: 'undercut', title: 'Undercut', desc: 'Beat the computer’s knock.' },
  { id: 'match', title: 'Match won', desc: 'Win a match.' },
  { id: 'beat-hard', title: 'Card shark', desc: 'Win a match against the Hard computer.' },
];

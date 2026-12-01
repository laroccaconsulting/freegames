// Hex's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-win', title: 'Joined up', desc: 'Beat the computer.' },
  { id: 'beat-medium', title: 'Bridge builder', desc: 'Beat the Medium computer.' },
  { id: 'beat-hard', title: 'Unbroken', desc: 'Beat the Hard computer.' },
  { id: 'hard-11', title: 'The full board', desc: 'Beat the Hard computer on 11×11.' },
  { id: 'quick', title: 'Straight across', desc: 'Win with no more than two stones over the board’s width.' },
  { id: 'wins-10', title: 'Ten connections', desc: 'Win 10 games against the computer.', goal: 10 },
  { id: 'friend', title: 'Across the table', desc: 'Finish a game against a friend.' },
];

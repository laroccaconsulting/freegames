// Ultimate Noughts' achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-win', title: 'Three in a row, twice', desc: 'Beat the computer.' },
  { id: 'beat-medium', title: 'Board to board', desc: 'Beat the Medium computer.' },
  { id: 'beat-hard', title: 'Ultimate', desc: 'Beat the Hard computer.' },
  { id: 'clean', title: 'Clean sweep', desc: 'Win without the computer taking a single small board.' },
  { id: 'wins-10', title: 'Nine boards, ten wins', desc: 'Win 10 games against the computer.', goal: 10 },
  { id: 'friend', title: 'Across the table', desc: 'Finish a game against a friend.' },
];

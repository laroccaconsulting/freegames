// Echo's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-round', title: 'Heard you', desc: 'Echo your first round.' },
  { id: 'reach-8', title: 'Good ear', desc: 'Echo a sequence of 8.', goal: 8 },
  { id: 'reach-15', title: 'Long memory', desc: 'Echo a sequence of 15.', goal: 15 },
  { id: 'reach-25', title: 'Perfect recall', desc: 'Echo a sequence of 25.', goal: 25 },
  { id: 'reverse-8', title: 'Rewind', desc: 'Echo 8 backwards.', goal: 8 },
  { id: 'nine-10', title: 'Nine pads', desc: 'Echo 10 with nine pads.', goal: 10 },
];

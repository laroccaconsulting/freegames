// This game's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach, for
// achievements that fill up. secret: hidden until unlocked.
export default [
  { id: 'first-map', title: 'Held', desc: 'Win a map.' },
  { id: 'flawless', title: 'Not one through', desc: 'Win a map without losing a life.' },
  { id: 'all-maps', title: 'Warden of the realm', desc: 'Win all six maps.' },
  { id: 'ogre', title: 'Giant slayer', desc: 'Bring down an ogre.' },
  { id: 'max-tower', title: 'Fully armed', desc: 'Upgrade a tower to its third level.' },
  { id: 'endless-25', title: 'Still standing', desc: 'Reach wave 25 in endless.' },
  { id: 'daily', title: 'Daily stand', desc: 'Play a daily stand to the end.' },
  { id: 'kills-1000', title: 'A thousand fallen', desc: 'Defeat 1,000 raiders.', goal: 1000 },
];

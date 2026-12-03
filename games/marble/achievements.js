// Marble's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first', title: 'Rolling', desc: 'Finish a course.' },
  { id: 'par', title: 'Under par', desc: 'Finish a course at or under par.' },
  { id: 'no-falls', title: 'Sure-footed', desc: 'Finish a course without falling off.' },
  { id: 'all-gems', title: 'Magpie', desc: 'Pick up every gem on a course.' },
  { id: 'daily', title: 'Daily roll', desc: 'Finish the daily course.' },
  { id: 'course-10', title: 'Ten courses', desc: 'Finish course 10.', goal: 10 },
  { id: 'course-25', title: 'Marble master', desc: 'Finish course 25.', goal: 25 },
  { id: 'stars-30', title: 'Star collector', desc: 'Hold 30 stars across your courses.', goal: 30 },
  { id: 'gems-100', title: 'Treasure', desc: 'Pick up 100 gems.', goal: 100 },
];

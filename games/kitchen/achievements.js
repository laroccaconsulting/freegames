// Kitchen's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'first-dish', title: 'Order up', desc: 'Cook your first dish.' },
  { id: 'perfect-step', title: 'Perfect!', desc: 'Score a perfect step.' },
  { id: 'gold', title: 'Gold medal', desc: 'Earn a gold medal on any dish.' },
  { id: 'score-97', title: 'Chef’s kiss', desc: 'Score 97 or more on a dish.' },
  { id: 'daily', title: 'Daily special', desc: 'Cook the daily special.' },
  { id: 'all-recipes', title: 'Whole book', desc: 'Cook every dish in the book.', goal: 12 },
  { id: 'golds-12', title: 'Head chef', desc: 'Earn gold on every dish.', goal: 12 },
  { id: 'dishes-50', title: 'Busy kitchen', desc: 'Cook 50 dishes.', goal: 50 },
];

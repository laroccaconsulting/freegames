// Twenty-One's achievements: plain data, also shown on the games list
// (scripts/build-sw.mjs copies every game's list into site/achievements.js).
// id: stable forever (it's the save key). goal: a count to reach.
export default [
  { id: 'natural', title: 'Natural', desc: 'Be dealt an ace and a ten-card.' },
  { id: 'double-win', title: 'Double up', desc: 'Win a doubled hand.' },
  { id: 'split-win', title: 'Both ways', desc: 'Split and win every hand.' },
  { id: 'five-card', title: 'Five cards', desc: 'Hold five cards without going over.' },
  { id: 'bank-2000', title: 'Up the stack', desc: 'Grow your chips to 2,000.', goal: 2000 },
  { id: 'bank-10000', title: 'High roller', desc: 'Grow your chips to 10,000.', goal: 10000 },
  { id: 'book-50', title: 'By the book', desc: 'Make the textbook play 50 times in a row.', goal: 50 },
  { id: 'hands-500', title: 'Regular', desc: 'Play 500 hands.', goal: 500 },
];

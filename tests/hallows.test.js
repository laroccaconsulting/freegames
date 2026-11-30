import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { isHallowsSeason, themeFor, saveLook, readLook, seasonFor, SEASONS } from '../template/core/hallows.js';

// A stand-in for the browser's localStorage, where the hub keeps its look.
const data = new Map();
globalThis.localStorage = {
  getItem: (k) => (data.has(k) ? data.get(k) : null),
  setItem: (k, v) => data.set(k, String(v)),
};
beforeEach(() => data.clear());

test('season runs from September to the first week of November', () => {
  assert.equal(isHallowsSeason(new Date(2026, 7, 31)), false);
  assert.equal(isHallowsSeason(new Date(2026, 8, 1)), true);
  assert.equal(isHallowsSeason(new Date(2026, 9, 31)), true);
  assert.equal(isHallowsSeason(new Date(2026, 10, 7)), true);
  assert.equal(isHallowsSeason(new Date(2026, 10, 8)), false);
});

test('Christmas runs from 24 November to 6 January, across the new year', () => {
  assert.equal(seasonFor(new Date(2026, 10, 23)), null);
  assert.equal(seasonFor(new Date(2026, 10, 24)), 'christmas');
  assert.equal(seasonFor(new Date(2026, 11, 25)), 'christmas');
  assert.equal(seasonFor(new Date(2027, 0, 6)), 'christmas');
  assert.equal(seasonFor(new Date(2027, 0, 7)), null);
  assert.equal(seasonFor(new Date(2026, 9, 31)), 'hallows');
  assert.equal(seasonFor(new Date(2026, 5, 1)), null);
  assert.equal(new Set(SEASONS.map((s) => s.id)).size, SEASONS.length);
});

test('with no choice anywhere, games follow the season', () => {
  assert.equal(themeFor(null, undefined, 'neon', new Date(2026, 9, 10)), 'hallows');
  assert.equal(themeFor(null, undefined, 'neon', new Date(2026, 11, 10)), 'christmas');
  assert.equal(themeFor(null, undefined, 'neon', new Date(2026, 5, 10)), 'neon');
  assert.equal(themeFor('calm', 5, 'neon', new Date(2026, 11, 10)), 'calm');
});

test('a Christmas hub look applies to every game, and classic sets it aside', () => {
  saveLook('christmas');
  const { at } = readLook();
  assert.equal(themeFor('calm', at - 1000, 'neon'), 'christmas');
  saveLook('classic');
  assert.equal(themeFor('christmas', 0, 'neon'), 'neon');
});

test('the hub look overrides every game until the game picks again', () => {
  saveLook('hallows');
  const { at } = readLook();
  assert.equal(themeFor(null, undefined, 'neon'), 'hallows');
  assert.equal(themeFor('calm', at - 1000, 'neon'), 'hallows');
  assert.equal(themeFor('calm', at + 1000, 'neon'), 'calm');
});

test('the classic hub look keeps a game’s own non-Hallows theme', () => {
  saveLook('classic');
  const { at } = readLook();
  assert.equal(themeFor('calm', at - 1000, 'neon'), 'calm');
  assert.equal(themeFor('hallows', at - 1000, 'neon'), 'neon');
  assert.equal(themeFor(null, undefined, 'auto'), 'auto');
  assert.equal(themeFor('hallows', at + 1000, 'neon'), 'hallows');
});

test('a broken stored look is ignored', () => {
  localStorage.setItem('freegames:look', 'not json');
  assert.equal(readLook(), null);
  assert.equal(themeFor('calm', 0, 'neon'), 'calm');
});

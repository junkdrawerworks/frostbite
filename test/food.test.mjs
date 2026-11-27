import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guessCat, status, useFirst, CATS } from '../js/food.js';
const now = new Date(2026, 10, 26);
// Each kind's months against FoodSafety.gov's Cold Food Storage Chart, freezer column (last reviewed Sep 19, 2023):
// [the chart's row, its months]. The last number of each kind is the chart's (or its upper end).
const CHART = {
  ground: ['Hamburger, ground meats and ground poultry', 4], steak: ['Fresh beef, veal, lamb, pork: steaks, chops, roasts', 12],
  bacon: ['Bacon', 1], sausage: ['Sausage, raw or fully cooked; hot dogs; luncheon meat', 2], ham: ['Ham, cooked, store-wrapped', 2],
  prosciutto: ['Prosciutto, Parma or Serrano ham, cut; country ham, cooked', 1], whole: ['Chicken or turkey, whole', 12],
  pieces: ['Chicken or turkey, pieces', 9], nuggets: ['Leftovers: chicken nuggets or patties', 3],
  fattyfish: ['Fatty fish (bluefish, catfish, mackerel, mullet, salmon, tuna)', 3], leanfish: ['Lean fish (cod, flounder, haddock, halibut, sole)', 8],
  leanfish2: ['Lean fish (pollock, ocean perch, rockfish, sea trout)', 8], shrimp: ['Shrimp, crayfish; squid', 18],
  shellfish: ['Shucked clams, mussels, oysters, scallops', 4], crab: ['Fresh crab meat; fresh lobster', 4],
  soup: ['Soups and stews, vegetable or meat added', 3], leftovers: ['Leftovers: cooked meat or poultry', 6], pizza: ['Leftovers: pizza', 2],
  casserole: ['Casseroles with eggs, after baking; quiche with filling', 3], pie: ['Pumpkin or pecan pie, after baking', 2],
  other: ['(not on the chart: Frostbite\'s own)', 12],
};
test("every kind has the chart's months", () => {
  assert.deepEqual(Object.keys(CATS), Object.keys(CHART));
  for (const [k, [row, months]] of Object.entries(CHART)) assert.equal(CATS[k][2], months, `${k}: ${row}`);
  // the chart's lower end, where it gives a range: 'use soon' starts there
  const lo = { ground: 3, steak: 4, sausage: 1, ham: 1, nuggets: 1, fattyfish: 2, leanfish: 6, leanfish2: 4, shrimp: 6, shellfish: 3, crab: 2, soup: 2, leftovers: 2, pizza: 1, casserole: 2, pie: 1, other: 6 };
  for (const [k, m] of Object.entries(lo)) assert.equal(CATS[k][1], m, k);
  // the labels say which fish and shellfish are which, as the chart does
  assert.match(CATS.fattyfish[0], /catfish.*mullet/);
  assert.match(CATS.leanfish2[0], /pollock, perch, rockfish, sea trout/);
  assert.equal(CATS.shellfish[0], 'Scallops, clams, mussels, oysters');
});
test('guesses the kind from the name', () => {
  assert.equal(guessCat('Chicken thighs'), 'pieces');
  assert.equal(guessCat('Ground beef, 1 lb'), 'ground');
  assert.equal(guessCat('Turkey chili'), 'soup');
  assert.equal(guessCat('Whole turkey'), 'whole');
  assert.equal(guessCat('Salmon fillets'), 'fattyfish');
  assert.equal(guessCat('Cod'), 'leanfish');
  assert.equal(guessCat('Pork shoulder'), 'steak');
  assert.equal(guessCat('Frozen peas'), 'other');
});
test('status against FoodSafety.gov months', () => {
  assert.deepEqual(CATS.ground.slice(1), [3, 4]);
  assert.equal(status({ cat: 'ground', added: '2026-08-02' }, now).state, 'soon');  // 3 months
  assert.equal(status({ cat: 'ground', added: '2026-10-01' }, now).state, 'ok');
  assert.equal(status({ cat: 'pieces', added: '2026-01-14' }, now).state, 'past'); // 10 months > 9
  assert.equal(status({ cat: 'steak', added: '2026-05-01' }, now).state, 'soon');  // 6 months, 4-12
  assert.equal(status({ cat: 'steak', added: '2026-05-01', keep: 5 }, now).state, 'past', 'own keep time');
  assert.equal(status({ cat: 'nonsense', added: '2026-11-01' }, now).state, 'ok');
});
test('eat first: furthest through its time', () => {
  const items = [
    { id: 'a', cat: 'pieces', added: '2026-01-14' }, { id: 'b', cat: 'ground', added: '2026-08-02' },
    { id: 'c', cat: 'steak', added: '2026-05-01' }, { id: 'd', cat: 'other', added: '2026-11-20' },
  ];
  assert.deepEqual(useFirst(items, 5, now).map(x => x.i.id), ['a', 'b', 'c']);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guessCat, status, useFirst, byTime, CATS } from '../js/food.js';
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
// Month by month from the day it was frozen (o fine, S use soon, P past its best), on Nov 27 2026.
const on = new Date(2026, 10, 27);
const monthsBack = m => { const d = new Date(2026, 10 - m, 27); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const daysBack = n => { const d = new Date(2026, 10, 27 - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const run = (cat, keep) => Array.from({ length: 15 }, (_, m) => ({ ok: 'o', soon: 'S', past: 'P' })[status({ cat, keep, added: monthsBack(m) }, on).state]).join('');
test('chicken, turkey and bacon get a use-soon month before their time on the chart', () => {
  assert.equal(run('pieces'), 'ooooooooSPPPPPP');   // 9 months: use soon from 8
  assert.equal(run('whole'), 'oooooooooooSPPP');    // 12 months: from 11
  assert.equal(run('ground'), 'oooSPPPPPPPPPPP');   // a range keeps its own: 3 to 4
  assert.equal(run('steak'), 'ooooSSSSSSSSPPP');
  // bacon's one month (and prosciutto's): use soon from day 21
  for (const cat of ['bacon', 'prosciutto']) assert.deepEqual([0, 20, 21, 30, 31].map(n => status({ cat, added: daysBack(n) }, on).state), ['ok', 'ok', 'soon', 'soon', 'past'], cat);
  // a time of its own as short as the kind's first month gets one too
  assert.equal(run('steak', 4), 'oooSPPPPPPPPPPP');
  assert.equal(run('steak', '6'), 'ooooSSPPPPPPPPP', 'typed in the sheet as text');
  for (const k of Object.keys(CATS)) assert.match(run(k) + [0, 21].map(n => status({ cat: k, added: daysBack(n) }, on).state).join(), /S|soon/, `${k} goes from fine to past its best`);
  // Eat these first lists the chicken a month before its 9, beside a ribeye with 8 months left
  const items = [{ id: 'thighs', cat: 'pieces', added: '2026-03-04' }, { id: 'turkey', cat: 'whole', added: '2025-12-01' }, { id: 'ribeye', cat: 'steak', added: '2026-07-20' }];
  assert.deepEqual(useFirst(items, 6, on).map(x => x.i.id).sort(), ['ribeye', 'thighs', 'turkey']);
});
test('a day is read as written, and counted on the calendar', () => {
  assert.equal(status({ cat: 'pieces', added: '0026-11-20' }, on).months, 24000, 'year 26 stays 26');
  assert.equal(status({ cat: 'pieces', added: 'last spring' }, on).days, null);
  assert.equal(status({ cat: 'pieces', added: '2026-01' }, on).months, 10, "'2026-01' is the 1st");
  // across the spring clock change (Mar 8, 2026 in the US), Mar 1 to Mar 15 is 14 days, not 13
  assert.equal(status({ cat: 'bacon', added: '2026-03-01' }, new Date(2026, 2, 15, 12)).days, 14);
});
test('one order: past best first, then furthest through its time in days, then frozen longer ago, then by name', () => {
  // four things each at exactly their time, added in this order; two ribeyes the same day; a name in capitals
  const items = [
    { id: 'b', name: 'Bacon', cat: 'bacon', added: '2026-10-27' }, { id: 'g', name: 'Ground beef', cat: 'ground', added: '2026-07-27' },
    { id: 'c', name: 'Chicken thighs', cat: 'pieces', added: '2026-02-27' }, { id: 't', name: 'Whole turkey', cat: 'whole', added: '2025-11-27' },
    { id: 'r', name: 'ribeye', cat: 'steak', added: '2026-07-20' }, { id: 'R', name: 'Ribeye', cat: 'steak', added: '2026-07-20' },
    { id: 'o', name: 'Older ribeye', cat: 'steak', added: '2026-07-19', keep: 12 },
  ];
  // by days: bacon 31 of 30.44, ground beef 123 of 121.76, the turkey 365 of 365.28, chicken 273 of 273.96
  assert.deepEqual(useFirst(items, 9, on).map(x => x.i.id), ['b', 'g', 't', 'c', 'o', 'R', 'r']);
  assert.deepEqual(useFirst([...items].reverse(), 9, on).map(x => x.i.id), ['b', 'g', 't', 'c', 'o', 'R', 'r'], 'the order they were added in makes no difference');
  // past best before use soon even when use soon is further through by days (Feb has 28 days: 1 month in 28 days)
  const feb = new Date(2027, 2, 1);
  assert.deepEqual(useFirst([{ id: 'soon', cat: 'ground', added: '2026-11-05' }, { id: 'past', cat: 'bacon', added: '2027-02-01' }], 9, feb).map(x => x.s.state), ['past', 'soon']);
  // a shelf lists the rest after them, the same way
  const shelf = [{ id: 'x', name: 'Peas', cat: 'other', added: '2026-11-20' }, ...items, { id: 'n', name: 'No date', cat: 'other' }].map(i => ({ i, s: status(i, on) })).sort(byTime);
  assert.deepEqual(shelf.map(x => x.i.id), ['b', 'g', 't', 'c', 'o', 'R', 'r', 'x', 'n']);
});
test("a day still to come is never due, and Best within of 0 or less is the kind's usual", () => {
  assert.deepEqual(useFirst([{ id: 'f', cat: 'bacon', added: '2027-11-20' }, { id: 'g', cat: 'pieces', added: '2026-12-01', keep: 1 }], 9, on), []);
  for (const keep of [0, -2, '0', '', null]) assert.deepEqual(status({ cat: 'steak', added: '2026-11-20', keep }, on).left, 12, String(keep));
});

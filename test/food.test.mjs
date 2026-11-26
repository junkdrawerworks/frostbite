import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guessCat, status, useFirst, CATS } from '../js/food.js';
const now = new Date(2026, 10, 26);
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

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLLS, look } from '../js/attention.js';
import { SAMPLE } from '../js/sample.js';

// Switchboard's read(coll): the collection's records as the ledger lists them, deleted ones left out.
const reader = data => coll => (data[coll] || []).filter(d => !d._deleted);
const sample = reader(Object.fromEntries(COLLS.map(c => [c, SAMPLE['frostbite.' + c]])));
const now = new Date(2026, 10, 26);

test('reads the three collections Frostbite keeps', () => {
  assert.deepEqual(COLLS, ['freezers', 'zones', 'items']);
});

test("Needs a look counts what Eat these first lists: past best, then to use soon", () => {
  assert.deepEqual(look(sample, now), [{ text: 'Freezer: 2 past best, 2 to use soon', href: './' }]);
  const one = reader({ items: [{ id: 'a', name: 'Bacon', zone: 'z', added: '2026-11-01', cat: 'bacon' }], zones: [], freezers: [] });
  assert.deepEqual(look(one, now), [{ text: 'Freezer: 1 to use soon', href: './' }], 'bacon from day 21 is to use soon');
  const past = reader({ items: [{ id: 'a', name: 'Bacon', zone: 'z', added: '2026-09-01', cat: 'bacon' }], zones: [], freezers: [] });
  assert.deepEqual(look(past, now), [{ text: 'Freezer: 1 past best', href: './' }]);
});

test('nothing due, nothing said; an empty freezer list too', () => {
  const fresh = reader({ items: [{ id: 'a', name: 'Peas', zone: 'z', added: '2026-11-20', cat: 'other' }], zones: [], freezers: [] });
  assert.deepEqual(look(fresh, now), []);
  assert.deepEqual(look(reader({}), now), []);
});

test("a freezer to empty by a day says what's left in the home page's words; an emptied one says nothing", () => {
  const data = {
    freezers: [{ id: 'chest', name: 'Chest freezer', emptyBy: '2027-03-08' }, { id: 'old', name: 'Old freezer', emptyBy: '2027-01-01' }],
    zones: [{ id: 'top', name: 'Top basket', freezer: 'chest' }, { id: 'o', name: 'Shelf', freezer: 'old' }],
    items: [{ id: 'a', name: 'Peas', zone: 'top', qty: 3, added: '2026-11-20', cat: 'other' }, { id: 'b', name: 'Corn', zone: 'top', added: '2026-11-20', cat: 'other' },
      { id: 'c', name: 'Gone', zone: 'o', added: '2026-11-20', cat: 'other', _deleted: true }],
  };
  assert.deepEqual(look(reader(data), now), [{ text: 'Chest freezer: empty by Mar\u00a08. 4\u00a0things left, 15\u00a0weeks: about 1\u00a0every 3\u00a0weeks.', href: './' }]);
});

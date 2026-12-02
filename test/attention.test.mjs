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

test("Find anything is Frostbite's own search: the name and the note, in Eat these first's order, with freezer and shelf", async () => {
  const { things } = await import('../js/attention.js');
  const { found } = await import('../js/kit/find.js');
  const { status, byTime } = await import('../js/food.js');
  const all = things(sample, now);
  assert.equal(all.length, SAMPLE['frostbite.items'].length);
  assert.deepEqual(all.find(t => t.name.startsWith('Chicken')), { name: 'Chicken thighs × 3', where: 'Chest freezer · Top basket', href: '#chest-basket', texts: ['Chicken thighs', undefined] });
  // what Switchboard finds is what Frostbite's box finds, in the same order (app.js findFood)
  const items = SAMPLE['frostbite.items'], zones = new Map(SAMPLE['frostbite.zones'].map(z => [z.id, z]));
  for (const q of ['chi', 'quart', 'Pork shoulder', 'pizza dough', 'turkey  chili', 'zzz', '']) {
    const own = items.filter(i => found(q, i.name, i.note)).map(i => ({ i, s: status(i, now) })).sort(byTime).map(x => x.i.name);
    assert.deepEqual(all.filter(t => found(q, ...t.texts)).map(t => t.name.replace(/ × \d+$/, '')), own, q);
  }
  assert.equal(all.find(t => t.name.startsWith('Turkey chili')).where, 'Chest freezer · ' + zones.get('chest-bottom').name);
  assert.deepEqual(things(reader({ items: [{ id: 'x', name: 'Stray', added: '2026-11-01' }] }), now), [{ name: 'Stray', where: '', href: './', texts: ['Stray', undefined] }], 'a thing on no shelf');
});

test('Check a tag: a shelf sticker names the shelf and its freezer', async () => {
  const { tags } = await import('../js/attention.js');
  assert.deepEqual(tags(sample)['chest-basket'], { name: 'Top basket', where: 'Chest freezer' });
  assert.deepEqual(Object.keys(tags(sample)).sort(), ['chest-basket', 'chest-bottom', 'kitchen-bin', 'kitchen-door']);
  assert.deepEqual(tags(reader({})), {});
});

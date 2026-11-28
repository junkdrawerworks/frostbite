// What Switchboard's front page says about Frostbite. Switchboard imports this file from frostbite.junkdrawer.works and
// hands it the records it has read from the ledger (read only, with the key it holds), so its lines follow Frostbite's
// own rules in food.js, its search's words and order, and the names of its shelves. No DOM and no ledger here:
// unit-tested in test/attention.test.mjs.
// read(coll): that collection's records, deleted ones left out. A link is relative to Frostbite's address.
import { status, byTime, emptyBy } from './food.js';

export const COLLS = ['freezers', 'zones', 'items'];

// Needs a look: [{ text, href }], [] when nothing does. What's past its best or to use soon, counted as Eat these first
// lists them ('Freezer: 2 past best, 2 to use soon'), then each freezer with an Empty by day and something still in it,
// in the home page's words ('Chest freezer: empty by Mar 15. 8 things left, 15 weeks: about 1 a week.').
export function look(read, now = new Date()) {
  const items = read('items'), zones = new Map(read('zones').map(z => [z.id, z]));
  const n = { past: 0, soon: 0 };
  for (const i of items) { const s = status(i, now).state; if (s in n) n[s]++; }
  const out = [];
  if (n.past || n.soon) out.push({ text: 'Freezer: ' + [n.past ? `${n.past} past best` : '', n.soon ? `${n.soon} to use soon` : ''].filter(Boolean).join(', '), href: './' });
  for (const f of [...read('freezers')].sort((a, b) => String(a.name).localeCompare(String(b.name)))) {
    if (!f.emptyBy) continue;
    const left = items.filter(i => zones.get(i.zone)?.freezer === f.id).reduce((t, i) => t + (Number(i.qty) || 1), 0);
    const e = left > 0 ? emptyBy(f.emptyBy, left, now) : null;
    if (e) out.push({ text: `${f.name}: ${e.head} ${e.text}`, href: './' });
  }
  return out;
}

// Find anything: every thing in every freezer, in Eat these first's order as Frostbite's own search lists them, each
// with its freezer and shelf ('Chest freezer · Top basket'), opening its shelf. texts: what Frostbite's search looks in
// (the name and the note), which Switchboard matches with the kit's find.js, as Frostbite does.
export function things(read, now = new Date()) {
  const zones = new Map(read('zones').map(z => [z.id, z])), freezers = new Map(read('freezers').map(f => [f.id, f]));
  const place = id => { const z = zones.get(id); return [freezers.get(z?.freezer)?.name, z?.name].filter(Boolean).join(' \u00b7 '); };
  return read('items').map(i => ({ i, s: status(i, now) })).sort(byTime).map(({ i }) => ({
    name: String(i.name ?? '') + (i.qty > 1 ? ` \u00d7 ${i.qty}` : ''), where: place(i.zone), href: i.zone ? '#' + i.zone : './', texts: [i.name, i.note] }));
}

// Check a tag: what each sticker is for, { id: { name, where } }. A shelf's sticker: the shelf, in its freezer.
export function tags(read) {
  const freezers = new Map(read('freezers').map(f => [f.id, f]));
  return Object.fromEntries(read('zones').map(z => [z.id, { name: String(z.name ?? z.id), where: freezers.get(z.freezer)?.name || '' }]));
}

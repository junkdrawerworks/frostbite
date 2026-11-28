// What Switchboard's front page says about Frostbite. Switchboard imports this file from frostbite.junkdrawer.works and
// hands it the records it has read from the ledger (read only, with the key it holds), so its lines follow Frostbite's
// own rules in food.js. No DOM and no ledger here: unit-tested in test/attention.test.mjs.
// read(coll): that collection's records, deleted ones left out. A link is relative to Frostbite's address.
import { status, emptyBy } from './food.js';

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

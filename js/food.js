// How long frozen food keeps its quality, from FoodSafety.gov's Cold Food Storage Chart, freezer column (0 °F; last
// reviewed Sep 19, 2023): https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts. Frozen food stays
// safe indefinitely; these months are for quality. [label, first month to use it soon, month it's past its best]
// The key is what each item saves: never rename one. dispatch/frostbite_slip.py has the same months (a test compares).
// Where the chart gives one number, 'use soon' starts a month before it (a day count for bacon's one month: status()).

export const CATS = {
  ground: ['Ground meat or poultry', 3, 4],                          // Hamburger, ground meats and ground poultry: 3-4
  steak: ['Steaks, chops, roasts', 4, 12],                           // Beef, veal, lamb, pork: steaks, chops, roasts: 4-12
  bacon: ['Bacon', 1, 1],                                            // Bacon: 1
  sausage: ['Sausage, hot dogs, deli meat', 1, 2],                   // Sausage, raw or cooked; hot dogs; luncheon meat: 1-2
  ham: ['Ham, cooked', 1, 2],                                        // Ham, cooked, store-wrapped, whole or sliced: 1-2
  prosciutto: ['Prosciutto, country ham', 1, 1],                     // Prosciutto, Parma or Serrano ham, cut; country ham, cooked: 1
  whole: ['Whole chicken or turkey', 11, 12],                        // Chicken or turkey, whole: 1 year
  pieces: ['Chicken or turkey pieces', 8, 9],                         // Chicken or turkey, pieces: 9
  nuggets: ['Chicken nuggets or patties', 1, 3],                     // Leftovers: chicken nuggets or patties: 1-3
  fattyfish: ['Fatty fish (salmon, tuna, mackerel, catfish, mullet)', 2, 3], // Fatty fish (bluefish, catfish, mackerel, mullet, salmon, tuna): 2-3
  leanfish: ['Lean fish (cod, flounder, haddock, halibut, sole)', 6, 8],     // Lean fish (cod, flounder, haddock, halibut, sole): 6-8
  leanfish2: ['Lean fish (pollock, perch, rockfish, sea trout)', 4, 8],      // Lean fish (pollock, ocean perch, rockfish, sea trout): 4-8
  shrimp: ['Shrimp, crayfish, squid', 6, 18],                        // Shrimp, crayfish; squid: 6-18
  shellfish: ['Scallops, clams, mussels, oysters', 3, 4],            // Shucked clams, mussels, oysters, scallops: 3-4
  crab: ['Crab meat, lobster', 2, 4],                                // Fresh crab meat; fresh lobster: 2-4
  soup: ['Soups, stews, chili', 2, 3],                               // Soups and stews, vegetable or meat added: 2-3
  leftovers: ['Cooked meat or leftovers', 2, 6],                     // Leftovers: cooked meat or poultry: 2-6
  pizza: ['Pizza', 1, 2],                                            // Leftovers: pizza: 1-2
  casserole: ['Casseroles, quiche', 2, 3],                           // Casseroles with eggs, after baking; quiche with filling: 2-3
  pie: ['Pumpkin or pecan pie', 1, 2],                               // Pumpkin or pecan pie, after baking: 1-2
  other: ['Anything else (not on the chart)', 6, 12],                // not on the chart: Frostbite's own
};

// Dishes first, so "turkey chili" is a soup, not turkey; then whole birds, then ingredients.
const GUESS = [
  [/soup|stew|chili|broth|stock|curry|sauce/, 'soup'], [/pizza/, 'pizza'], [/casserole|lasagna|enchilada|bake/, 'casserole'],
  [/leftover|cooked|pulled|roast(ed)? (pork|beef|chicken)/, 'leftovers'],
  [/whole (chicken|turkey)|^turkey$/, 'whole'], [/ground|mince|burger|meatball/, 'ground'], [/bacon/, 'bacon'],
  [/sausage|brat|kielbasa|chorizo|hot ?dog|salami|deli/, 'sausage'], [/\bham\b/, 'ham'],
  [/chicken|turkey|thigh|breast|wing|drumstick|duck/, 'pieces'],
  [/salmon|tuna|mackerel|trout|sardine|bluefish/, 'fattyfish'], [/cod|tilapia|haddock|flounder|pollock|halibut|sole|perch|fish/, 'leanfish'],
  [/shrimp|prawn|squid|calamari/, 'shrimp'], [/scallop|clam|mussel|oyster|crab|lobster/, 'shellfish'],
  [/steak|chop|roast|brisket|rib|tenderloin|lamb|pork|beef|veal/, 'steak'],
];
export function guessCat(name) {
  const n = String(name || '').toLowerCase();
  for (const [re, c] of GUESS) if (re.test(n)) return c;
  return 'other';
}

// A day as written (YYYY-MM-DD; '2026-01' is the 1st) as a day number, or null for no date or one that can't be read.
// Counted on the calendar, not the clock, so a change to or from daylight saving time never loses a day, and the year
// is as written ('0026' is 26). frostbite_slip.py reads a day the same way.
const DAY = /^\s*([0-9]{1,4})-([0-9]{1,2})(?:-([0-9]{1,2}))?/;
function dayNo(s) {
  const p = DAY.exec(String(s ?? ''));
  if (!p || +p[1] < 1) return null;
  const t = new Date(0);
  t.setUTCFullYear(+p[1], (+p[2] || 1) - 1, +p[3] || 1);
  return t.getTime() / 864e5;
}
const ymd = n => { const t = new Date(n * 864e5); return [t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()]; };
const todayNo = now => { const t = new Date(0); t.setUTCFullYear(now.getFullYear(), now.getMonth(), now.getDate()); return t.getTime() / 864e5; };
// How long it's been frozen: whole days, and whole months by the calendar (Jan 14 to Nov 13 is 9, to Nov 14 is 10).
export function frozenFor(day, now = new Date()) {
  const a = dayNo(day);
  if (a == null) return null;
  const t = todayNo(now), [y, m, d] = ymd(a), [ty, tm, td] = ymd(t);
  return { days: t - a, months: (ty - y) * 12 + (tm - m) - (td < d ? 1 : 0) };
}

// 'ok', 'soon' or 'past', how far through its time it is (0..1+, in days: a month is 30.44), and the months left
// before it's past its best.
// 'Use soon' starts at the kind's month; when that is the end itself (one number on the chart, or a time of its own as
// short), a month before the end; and for a one-month time, from day 21.
export function status(item, now = new Date()) {
  const [, soon, past] = CATS[item.cat] || CATS.other;
  const keep = Number(item.keep) > 0 ? Number(item.keep) : past;
  const f = frozenFor(item.added, now);
  if (!f) return { state: 'ok', frac: 0, left: keep, months: 0, days: null };
  const m = f.months, use = keep > soon ? soon : keep - 1;
  const state = m >= keep ? 'past' : (keep <= 1 ? f.days >= 21 : m >= use) ? 'soon' : 'ok';
  return { state, frac: f.days / (keep * 30.44), left: keep - m, months: m, days: f.days };
}

// One order for Eat these first, a shelf's list and the Dispatch slip (frostbite_slip.py sorts the same way): past its
// best, then use soon, then the rest; in each, furthest through its time, then the one frozen longer ago, then by name.
const RANK = { past: 0, soon: 1, ok: 2 };
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
export function byTime(a, b) {
  return RANK[a.s.state] - RANK[b.s.state] || b.s.frac - a.s.frac || (b.s.days ?? -Infinity) - (a.s.days ?? -Infinity)
    || cmp(String(a.i.name ?? '').toLowerCase(), String(b.i.name ?? '').toLowerCase()) || cmp(String(a.i.id ?? ''), String(b.i.id ?? ''));
}

// The items to eat first: past best, then use soon, each furthest through its time first.
export function useFirst(items, n = 5, now = new Date()) {
  return items.map(i => ({ i, s: status(i, now) })).filter(x => x.s.state !== 'ok').sort(byTime).slice(0, n);
}

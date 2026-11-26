// How long frozen food keeps its quality, from FoodSafety.gov's cold storage chart (0 °F). Frozen food stays safe
// indefinitely; these months are for quality. [label, first month to use it soon, month it's past its best]
import { monthsSince } from './kit/ui.js';

export const CATS = {
  ground: ['Ground meat or poultry', 3, 4],
  steak: ['Steaks, chops, roasts', 4, 12],
  bacon: ['Bacon', 1, 1],
  sausage: ['Sausage, hot dogs, deli meat', 1, 2],
  ham: ['Ham, cooked', 1, 2],
  whole: ['Whole chicken or turkey', 12, 12],
  pieces: ['Chicken or turkey pieces', 9, 9],
  fattyfish: ['Fatty fish (salmon, tuna)', 2, 3],
  leanfish: ['Lean fish (cod, tilapia)', 6, 8],
  shrimp: ['Shrimp, squid', 6, 18],
  shellfish: ['Scallops, clams, crab', 3, 4],
  soup: ['Soups, stews, chili', 2, 3],
  leftovers: ['Cooked meat or leftovers', 2, 6],
  pizza: ['Pizza', 1, 2],
  casserole: ['Casseroles', 2, 3],
  other: ['Anything else (not on the chart)', 6, 12],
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

// 'ok', 'soon' or 'past', how far through its time it is (0..1+), and the months left before it's past its best.
export function status(item, now = new Date()) {
  const [, soon, past] = CATS[item.cat] || CATS.other;
  const keep = item.keep > 0 ? item.keep : past;
  const use = item.keep > 0 ? Math.min(soon, keep) : soon;
  const m = monthsSince(item.added, now);
  if (m == null) return { state: 'ok', frac: 0, left: keep, months: 0 };
  return { state: m >= keep ? 'past' : m >= use ? 'soon' : 'ok', frac: m / keep, left: keep - m, months: m };
}

// The items to eat first: furthest through their time, past-best ones first.
export function useFirst(items, n = 5, now = new Date()) {
  return items.map(i => ({ i, s: status(i, now) })).filter(x => x.s.state !== 'ok').sort((a, b) => b.s.frac - a.s.frac).slice(0, n);
}

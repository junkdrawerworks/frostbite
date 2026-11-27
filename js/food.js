// How long frozen food keeps its quality, from FoodSafety.gov's Cold Food Storage Chart, freezer column (0 °F; last
// reviewed Sep 19, 2023): https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts. Frozen food stays
// safe indefinitely; these months are for quality. [label, first month to use it soon, month it's past its best]
// The key is what each item saves: never rename one. dispatch/frostbite_slip.py has the same months (a test compares).
import { monthsSince } from './kit/ui.js';

export const CATS = {
  ground: ['Ground meat or poultry', 3, 4],                          // Hamburger, ground meats and ground poultry: 3-4
  steak: ['Steaks, chops, roasts', 4, 12],                           // Beef, veal, lamb, pork: steaks, chops, roasts: 4-12
  bacon: ['Bacon', 1, 1],                                            // Bacon: 1
  sausage: ['Sausage, hot dogs, deli meat', 1, 2],                   // Sausage, raw or cooked; hot dogs; luncheon meat: 1-2
  ham: ['Ham, cooked', 1, 2],                                        // Ham, cooked, store-wrapped, whole or sliced: 1-2
  prosciutto: ['Prosciutto, country ham', 1, 1],                     // Prosciutto, Parma or Serrano ham, cut; country ham, cooked: 1
  whole: ['Whole chicken or turkey', 12, 12],                        // Chicken or turkey, whole: 1 year
  pieces: ['Chicken or turkey pieces', 9, 9],                        // Chicken or turkey, pieces: 9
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

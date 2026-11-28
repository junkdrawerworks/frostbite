import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guessCat, status, useFirst, byTime, emptyBy, CATS, SHORT } from '../js/food.js';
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
  mayosalad: ['Egg, chicken, ham, tuna & macaroni salads: does not freeze well (no time on the chart; Frostbite\'s month, as bacon\'s)', 1],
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
  assert.deepEqual(Object.keys(SHORT), Object.keys(CATS), 'each kind has its few words for the toast');
});
// 293 names people put in a freezer, each with the FoodSafety.gov chart row it belongs to (freezer column, last reviewed
// Sep 19, 2023) and the kinds that are right for it; names not on the chart are 'other'. Every guess is right, and none
// keeps longer than the chart says. [name, right kinds, chart row, chart months [lo, hi] or null]
const G = (names, ok, row, m) => names.map(n => [n, ok, row, m]);
const N = [
  ...G(['Ground beef', 'Ground turkey', 'Ground chicken', 'Ground pork', 'Ground lamb', 'Ground bison', 'Hamburger patties', 'Turkey burgers',
    'Lean ground beef 93/7', 'Beef mince', 'Ground veal', 'Smash burger patties', 'Meatballs, raw', 'Uncooked meatballs'], ['ground'], 'Hamburger, ground meats and ground poultry', [3, 4]),
  ...G(['Ribeye steaks', 'NY strip steaks', 'Sirloin', 'Filet mignon', 'Flank steak', 'Skirt steak', 'Pork chops', 'Lamb chops', 'Pork shoulder',
    'Pork butt', 'Chuck roast', 'Brisket', 'Beef short ribs', 'Baby back ribs', 'Spare ribs', 'Pork tenderloin', 'Beef tenderloin', 'Leg of lamb',
    'Rack of lamb', 'Veal cutlets', 'Pork loin', 'Tri-tip', 'Stew meat', 'Beef stew meat', 'Prime rib roast', 'T-bone', 'Porterhouse', 'Pork belly',
    'Osso buco', 'Venison steaks'], ['steak'], 'Fresh beef, veal, lamb, pork: steaks, chops, roasts', [4, 12]),
  ...G(['Bacon', 'Thick-cut bacon', 'Turkey bacon'], ['bacon'], 'Bacon', [1, 1]),
  ...G(['Italian sausage', 'Breakfast sausage links', 'Bratwurst', 'Kielbasa', 'Chorizo', 'Hot dogs', 'Beef franks', 'Andouille', 'Pepperoni',
    'Salami', 'Deli turkey', 'Bologna', 'Lunch meat', 'Summer sausage', 'Chicken sausage', 'Sausage patties',
    'Sliced turkey', 'Sliced chicken', 'Sliced turkey breast', 'Turkey slices', 'Sliced roast beef', 'Sliced smoked turkey'], ['sausage'], 'Hot dogs / luncheon meat (opened or deli sliced) / sausage', [1, 2]),
  ...G(['Spiral ham', 'Ham steak', 'Sliced ham'], ['ham'], 'Ham, cooked, store-wrapped', [1, 2]),
  ...G(['Prosciutto', 'Country ham'], ['prosciutto'], 'Prosciutto, Parma or Serrano ham, cut; country ham, cooked', [1, 1]),
  ...G(['Whole chicken', 'Whole turkey', 'Turkey', '14 lb turkey', 'Butterball turkey', 'Thanksgiving turkey', 'Roaster chicken', 'Cornish hens'], ['whole'], 'Chicken or turkey, whole', [12, 12]),
  ...G(['Chicken thighs', 'Chicken breasts', 'Boneless skinless chicken breast', 'Chicken wings', 'Drumsticks', 'Chicken tenderloins', 'Turkey breast',
    'Turkey legs', 'Chicken leg quarters', 'Split chicken breasts', 'Chicken cutlets', 'Turkey wings'], ['pieces'], 'Chicken or turkey, pieces', [9, 9]),
  ...G(['Salmon fillets', 'Salmon', 'Tuna steaks', 'Ahi tuna', 'Mackerel', 'Catfish fillets', 'Catfish', 'Bluefish', 'Mullet', 'Sardines', 'Herring'],
    ['fattyfish'], 'Fatty fish (bluefish, catfish, mackerel, mullet, salmon, tuna, etc.)', [2, 3]),
  ...G(['Cod', 'Cod fillets', 'Tilapia', 'Haddock', 'Flounder', 'Halibut', 'Sole'], ['leanfish'], 'Lean fish (cod, flounder, haddock, halibut, sole, etc.)', [6, 8]),
  ...G(['Pollock', 'Ocean perch', 'Rockfish', 'Sea trout'], ['leanfish2'], 'Lean fish (pollock, ocean perch, rockfish, sea trout)', [4, 8]),
  ...G(['Shrimp', 'Jumbo shrimp', 'Raw shrimp', 'Prawns', 'Squid', 'Calamari', 'Crawfish tails', 'Crayfish'], ['shrimp'], 'Shrimp, crayfish / squid', [6, 18]),
  ...G(['Scallops', 'Sea scallops', 'Bay scallops', 'Clams', 'Mussels', 'Oysters'], ['shellfish'], 'Shucked clams, mussels, oysters, scallops', [3, 4]),
  ...G(['Crab meat', 'Crab legs', 'Lobster tails', 'King crab legs'], ['crab'], 'Fresh crab meat; fresh lobster', [2, 4]),
  ...G(['Chicken soup', 'Beef stew', 'Turkey chili', 'Chili', 'Chicken noodle soup', 'Split pea soup', 'Minestrone', 'Clam chowder', 'Corn chowder',
    'Lentil soup', 'Black bean soup', 'Tortilla soup', 'French onion soup', 'Butternut squash soup', 'Gumbo', 'Pho broth', 'Bone broth',
    'Chicken stock', 'Beef broth', 'Pozole', 'Goulash', 'Tomato bisque', 'Lobster bisque', 'Wonton soup', 'Chicken and dumplings', 'Leftover chili'],
    ['soup'], 'Soups and stews, vegetable or meat added', [2, 3]),
  ...G(['Leftover turkey', 'Rotisserie chicken', 'Shredded chicken', 'Pulled pork', 'Grilled chicken', 'Cooked chicken breast', 'Carnitas', 'Taco meat',
    'Meatloaf', 'Sloppy joe meat', 'Pot roast leftovers', 'Roast beef', 'Smoked brisket', 'Fried chicken', 'Cooked meatballs', 'Swedish meatballs',
    'Teriyaki chicken', 'Orange chicken', 'Kung pao chicken', 'Chicken fajitas', 'Beef and broccoli', 'Barbacoa', 'Birria', 'Jerk chicken',
    'Chicken shawarma', 'Gyro meat', 'Thanksgiving leftovers', 'Cooked ground beef'], ['leftovers'], 'Leftovers: cooked meat or poultry', [2, 6]),
  ...G(['Chicken tikka masala', 'Butter chicken', 'Chicken curry', 'Beef stroganoff', 'Chicken alfredo', 'Chicken parm', 'Bolognese sauce',
    'Spaghetti sauce with meat'], ['leftovers', 'soup', 'casserole'], 'Leftovers / soups and stews (a cooked dish)', [2, 6]),
  ...G(['Chicken nuggets', 'Chicken tenders, breaded', 'Chicken patties', 'Chicken strips', 'Popcorn chicken', 'Dino nuggets'], ['nuggets'], 'Leftovers: chicken nuggets or patties', [1, 3]),
  ...G(['Frozen pizza', 'Leftover pizza', 'Pizza slices', 'French bread pizza'], ['pizza'], 'Pizza', [1, 2]),
  ...G(['Lasagna', 'Baked ziti', 'Tuna casserole', 'Green bean casserole', 'Enchiladas', 'Chicken enchiladas', 'Breakfast casserole', 'Quiche',
    'Egg bake', "Shepherd's pie", 'Chicken pot pie', 'Stuffed shells', 'Manicotti', 'Mac and cheese'], ['casserole', 'leftovers'], 'Casseroles with eggs / quiche, after baking', [2, 3]),
  ...G(['Pumpkin pie', 'Pecan pie'], ['pie'], 'Pumpkin or pecan pie, after baking', [1, 2]),
  ...G(['Chicken salad', 'Egg salad', 'Ham salad', 'Tuna salad', 'Macaroni salad', 'Potato salad'], ['mayosalad'], 'Egg, chicken, ham, tuna & macaroni salads: does not freeze well', null),
  ...G(['Frozen peas', 'Peas', 'Corn', 'Green beans', 'Broccoli', 'Spinach', 'Chopped spinach', 'Chopped onions', 'Mixed vegetables', 'Edamame',
    'Roasted red peppers', 'Roasted vegetables', 'Hash browns', 'French fries', 'Tater tots', 'Cauliflower rice', 'Blueberries', 'Strawberries',
    'Mango chunks', 'Bananas for smoothies', 'Ice cream', 'Popsicles', 'Frozen yogurt', 'Bread', 'Sourdough loaf', 'Bagels', 'Tortillas',
    'Hamburger buns', 'Hot dog buns', 'Dinner rolls', 'Croissants', 'English muffins', 'Waffles', 'Pancakes', 'Pie crust', 'Puff pastry',
    'Cookie dough', 'Pizza dough', 'Butter', 'Shredded cheese', 'Parmesan', 'Pesto cubes', 'Pesto', 'Tomato paste', 'Ginger', 'Fresh herbs',
    'Pierogies', 'Ravioli', 'Tortellini', 'Potstickers', 'Pork dumplings', 'Pork buns', 'Egg rolls', 'Burritos', 'Beef tamales', 'Beef empanadas',
    'Samosas', 'Naan', 'Coffee beans', 'Ground coffee', 'Ground flaxseed', 'Almond flour', 'Walnuts', 'Banana bread', 'Muffins', 'Brownies',
    'Birthday cake', 'Veggie burgers', 'Tofu', 'Cooked rice', 'Applesauce', 'Orange juice concentrate', 'Whipped topping', 'Breast milk',
    'Ice packs', 'Raw dog food', 'Egg whites'], ['other'], '(not on the chart)', null),
];
test('guesses the kind of 305 freezer names, none longer than the chart', () => {
  assert.equal(N.length, 305);
  const wrong = N.filter(([name, ok]) => !ok.includes(guessCat(name))).map(([name, ok]) => `${name}: ${guessCat(name)}, not ${ok.join(' or ')}`);
  assert.deepEqual(wrong, []);
  const longer = N.filter(([name, , , m]) => m && CATS[guessCat(name)][2] > m[1]).map(([name, , row]) => `${name}: ${row}`);
  assert.deepEqual(longer, []);
  // what triage found filed wrong
  for (const [name, cat] of [['Chicken tikka masala', 'leftovers'], ['Butter chicken', 'leftovers'], ['Rotisserie chicken', 'leftovers'], ['Chicken nuggets', 'nuggets'],
    ['Chicken pot pie', 'casserole'], ['14 lb turkey', 'whole'], ['Chopped spinach', 'other'], ['Pork dumplings', 'other'], ['Roasted vegetables', 'other'],
    ['Beef tamales', 'other'], ['Hamburger buns', 'other'], ['Ground coffee', 'other'], ['Veggie burgers', 'other'], ['Uncooked meatballs', 'ground'], ['Stew meat', 'steak'],
    ['Shepherd\u2019s pie', 'casserole'], ['Turkey (14 lb)', 'whole'], ['Jam\u00f3n serrano', 'prosciutto'], ['Cooked rice', 'other'],
    // a processed meat marked cooked has its own, shorter chart row, not cooked meat's
    ['Fully cooked sausage links', 'sausage'], ['Precooked bacon', 'bacon'], ['Cooked ham', 'ham'], ['Leftover ham', 'ham'], ['Fully cooked chicken nuggets', 'nuggets'],
    // salads with mayonnaise don't freeze well: not the chicken, tuna, ham or potato in them
    ['Chicken salad', 'mayosalad'], ['Tuna salad', 'mayosalad'], ['Ham salad', 'mayosalad'], ['Leftover egg salad', 'mayosalad'], ['Potato salads', 'mayosalad'],
    ['Tuna casserole', 'casserole'], ['Chicken breasts', 'pieces']])
    assert.equal(guessCat(name), cat, name);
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
  for (const cat of ['bacon', 'prosciutto', 'mayosalad']) assert.deepEqual([0, 20, 21, 30, 31].map(n => status({ cat, added: daysBack(n) }, on).state), ['ok', 'ok', 'soon', 'soon', 'past'], cat);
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
test('a freezer to empty by a day: what is left and how fast to go, and everything in it to eat first', () => {
  const nov28 = new Date(2026, 10, 28), line = (by, n) => { const e = emptyBy(by, n, nov28); return e && `${e.head} ${e.text}`.replace(/\u00a0/g, ' '); };
  assert.deepEqual(emptyBy('2027-03-15', 3, nov28), { head: 'empty by Mar\u00a015.', text: '3\u00a0things left, 15\u00a0weeks: about 1\u00a0every 5\u00a0weeks.' }, 'a number wraps away from its word');
  assert.equal(line('2027-03-15', 8), 'empty by Mar 15. 8 things left, 15 weeks: about 1 a week.');
  assert.equal(line('2027-03-15', 30), 'empty by Mar 15. 30 things left, 15 weeks: about 2 a week.', 'rounded up, to finish in time');
  assert.equal(line('2027-03-15', 3), 'empty by Mar 15. 3 things left, 15 weeks: about 1 every 5 weeks.');
  // the pace from the days themselves, not the weeks rounded: 102 days is "15 weeks", and 2 a week would take 105 days
  assert.equal(line('2027-03-10', 30), 'empty by Mar 10. 30 things left, 15 weeks: about 3 a week.', 'a pace that finishes after the day');
  assert.equal(line('2026-12-16', 8), 'empty by Dec 16. 8 things left, 3 weeks: about 4 a week.', '18 days: 3 a week takes 18.7');
  // eaten steadily at the pace from today, everything is gone by the day, for any number of things up to 200 days out
  for (let days = 2; days <= 200; days++) for (let left = 1; left <= 60; left++) {
    const e = emptyBy(new Date(2026, 10, 28 + days).toLocaleDateString('en-CA'), left, nov28), m = /about (\d+) a (day|week)|about 1 every (\d+) (day|week)s/.exec(e.text.replace(/\u00a0/g, ' '));
    if (!m) continue;
    const per = (m[2] || m[4]) === 'week' ? 7 : 1, takes = m[1] ? left / Number(m[1]) * per : left * Number(m[3]) * per;
    assert.ok(takes <= days + 1e-9, `${days} days, ${left} things: "${e.text}" takes ${takes.toFixed(1)} days`);
  }
  assert.equal(line('2026-12-12', 1), 'empty by Dec 12. 1 thing left, 2 weeks: about 1 every 2 weeks.');
  assert.equal(line('2026-12-07', 8), 'empty by Dec 7. 8 things left, 9 days: about 1 a day.', 'days under two weeks');
  assert.equal(line('2026-11-29', 8), 'empty by Nov 29. 8 things left, 1 day to go.');
  assert.equal(line('2026-11-28', 8), 'empty by today. 8 things left.');
  assert.equal(line('2026-11-01', 3), 'was to be empty by Nov 1. 3 things left.');
  assert.equal(line('2027-03-15', 0), 'empty by Mar 15. Nothing left in it.');
  assert.equal(line('2028-03-15', 8), 'empty by Mar 15, 2028. 8 things left, 68 weeks: about 1 every 8 weeks.', 'the year, when it is that far');
  for (const by of ['', null, 'soon', '0000-03-15']) assert.equal(emptyBy(by, 8, nov28), null, String(by));
  // Eat these first: what's due, then the rest of the freezer to empty, each in the one order
  const items = [{ id: 'peas', cat: 'other', added: '2026-11-01', zone: 'chest' }, { id: 'beef', cat: 'ground', added: '2026-08-02', zone: 'chest' },
    { id: 'chops', cat: 'steak', added: '2026-10-01', zone: 'chest' }, { id: 'ice', cat: 'other', added: '2026-11-20', zone: 'kitchen' }, { id: 'bacon', cat: 'bacon', added: '2026-09-01', zone: 'kitchen' }];
  assert.deepEqual(useFirst(items, 9, nov28).map(x => x.i.id), ['bacon', 'beef']);
  assert.deepEqual(useFirst(items, 9, nov28, i => i.zone === 'chest').map(x => x.i.id), ['bacon', 'beef', 'chops', 'peas']);
});

// How long frozen food keeps its quality, from FoodSafety.gov's Cold Food Storage Chart, freezer column (0 °F; last
// reviewed Sep 19, 2023): https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts. Frozen food stays
// safe indefinitely; these months are for quality. [label, first month to use it soon, month it's past its best]
// The key is what each item saves: never rename one. dispatch/frostbite_slip.py has the same months (a test compares).
// Where the chart gives one number, 'use soon' starts a month before it (a day count for bacon's one month: status()).
// Salads with mayonnaise (egg, chicken, ham, tuna, macaroni) "do not freeze well" on the chart, which gives no time:
// Frostbite gives them a month, as bacon's, so they come up to eat soon from day 21.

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
  mayosalad: ['Mayo salads (don\'t freeze well)', 1, 1],            // Egg, chicken, ham, tuna & macaroni salads: does not freeze well (no time; Frostbite's month)
  other: ['Anything else (not on the chart)', 6, 12],                // not on the chart: Frostbite's own
};

// Each kind in a few words, for the toast after adding: 'Chicken tikka masala added: cooked meat, best within 6 months.'
export const SHORT = {
  ground: 'ground meat', steak: 'steak, chop or roast', bacon: 'bacon', sausage: 'sausage or deli meat', ham: 'cooked ham',
  prosciutto: 'prosciutto or country ham', whole: 'whole bird', pieces: 'chicken or turkey pieces', nuggets: 'nuggets or patties',
  fattyfish: 'fatty fish', leanfish: 'lean fish', leanfish2: 'lean fish', shrimp: 'shrimp or squid', shellfish: 'shellfish',
  crab: 'crab or lobster', soup: 'soup or stew', leftovers: 'cooked meat', pizza: 'pizza', casserole: 'casserole', pie: 'pie',
  mayosalad: 'mayo salad', other: 'not on the chart',
};

// The kind from the name, for 'Guess from the name': ordered rules on whole words, first match wins. Mayo salads first
// ("chicken salad" isn't chicken pieces, "tuna salad" isn't fish, "potato salad" isn't a vegetable), then dishes ("turkey
// chili" is a soup, "chicken pot pie" a casserole, "rotisserie chicken" cooked meat), then fish, then what isn't meat
// at all ("hamburger buns", "pork dumplings", "chopped spinach", "ground coffee"), then nuggets, prosciutto, sausage,
// bacon and ham (the chart's own rows for them cover their cooked kinds: "fully cooked sausage" is sausage, 1 to 2
// months, not cooked meat's 6), then cooked or left over, then the other meats, a whole bird before its pieces.
// test/food.test.mjs holds 305 freezer names, each with its chart row.
const W = words => new RegExp(`\\b(?:${words})\\b`);
const MEATY = W("beef|pork|lamb|veal|venison|bison|elk|goat|chicken|turkey|duck|sausages?|bacon|hams?|steaks?|chops?|ribs?|brisket|roast|hot ?dogs?|corn dogs?|franks?|meats?|meatballs?|(ham|cheese)?burgers?|chuck|sirloin|kielbasa|chorizo|pepperoni");
const COOKED_MEAT = 'chicken|turkey|pork|beef|brisket|duck|lamb|ribs|steaks?|meat';
const PIECE = W('breasts?|thighs?|wings?|legs?|drumsticks?|drumettes?|quarters?|tenderloins?|cutlets?|halves|tenders|necks?|giblets|livers?|gizzards?');
const GUESS = [
  [W('(chicken|egg|ham|tuna|macaroni|potato) salads?'), 'mayosalad'],
  [W('stew(ing)? (meat|beef)|stew beef'), 'steak'],                     // raw beef for a stew, not a stew
  [W("soups?|stews?|chili|chowders?|bisques?|gumbo|broth|stock|pho|ramen|minestrone|pozole|posole|goulash|curry|curries|sauces?|bolognese|ragu|marinara|chicken (and|&|n) dumplings"), 'soup'],
  [W('(pumpkin|pecan) pies?'), 'pie'],
  [W("casseroles?|lasagnas?|lasagne|enchiladas?|bakes?|baked ziti|ziti|quiches?|pot pies?|shepherd'?s pies?|cottage pies?|mac (and|&|n) cheese|macaroni (and|&) cheese|stuffed (shells|peppers|cabbage)|manicotti|moussaka|stratas?|frittatas?"), 'casserole'],
  [/\bpizzas?\b(?! (dough|crust)s?\b)/, 'pizza'],
  // sliced turkey, chicken or roast beef is the deli's: the chart's luncheon meat, opened or deli sliced, 1 to 2 months
  // (raw slices for a stir fry would keep longer; the shorter time only warns sooner, and Kind can say otherwise)
  [W('sliced (smoked |roast(ed)? |oven roasted |honey )?(turkey|chicken|roast beef)( breasts?)?|(turkey|chicken|roast beef)( breast)? slices'), 'sausage'],
  [W(`tikka|masala|korma|vindaloo|butter chicken|stroganoff|alfredo|(chicken|veal|eggplant) parm(esan|igiana)?|fajitas?|shawarma|gyros?|meatloaf|taco meat|tacos|carnitas|barbacoa|birria|sloppy joes?|teriyaki|kung pao|general tso'?s?|orange chicken|sesame chicken|lemon chicken|jerk|beef (and|&|n) broccoli|(chicken|pork|beef|shrimp) fried rice|swedish meatballs|rotisserie|(shredded|pulled|grilled|fried|smoked|roasted|roast|bbq|barbecued?|braised|baked) (${COOKED_MEAT})|(chicken|turkey|beef|pork|steak|sausage|ham) (and|&|n|with) (rice|potatoes|veggies|vegetables|broccoli|noodles|gravy|beans|peppers)`), 'leftovers'],
  [W('pollock|ocean perch|perch|rockfish|sea trout|redfish'), 'leanfish2'],
  [W('salmon|lox|tuna|ahi|mackerel|bluefish|catfish|mullet|sardines?|herring|anchov(y|ies)|trout|black cod|sablefish'), 'fattyfish'],
  [W('shrimps?|prawns?|squid|calamari|crawfish|crayfish|crawdads?|langoustines?'), 'shrimp'],
  [W('crabs?|crabmeat|lobsters?'), 'crab'],
  [W('scallops?|clams?|mussels?|oysters?|shellfish|cockles?'), 'shellfish'],
  [W('cod|codfish|flounder|haddock|halibut|sole|tilapia|fish'), 'leanfish'],
  // not meat, whatever's in it: bread and dough and what's wrapped in it, coffee, flour, nuts, meat-free
  [W("breads?|buns?|rolls?|dough|crusts?|pastry|pastries|tortillas?|wraps?|naan|pitas?|bagels?|croissants?|muffins?|waffles?|pancakes?|biscuits?|cakes?|cupcakes?|cookies?|brownies?|scones?|dumplings?|potstickers?|gyoza|wontons?|pierogi(es|s)?|ravioli|tortellini|gnocchi|tamales?|empanadas?|samosas?|burritos?|coffee|espresso|flour|flax(seed)?|nuts?|walnuts|almonds?|pecans|cashews|veggie|vegan|vegetarian|plant based|meatless|tofu|tempeh|seitan|ice cream|ice pops?|popsicles?|ice packs?|ice|dog food|cat food|pet food"), 'other'],
  // vegetables, fruit, rice, dairy: not meat unless a meat is named too
  [n => !MEATY.test(n) && W('rice|vegetables?|veg|beans?|peas|corn|spinach|kale|broccoli|cauliflower|carrots?|onions?|peppers?|potato(es)?|fries|tots|hash browns?|squash|zucchini|mushrooms?|okra|edamame|herbs|basil|ginger|garlic|fruit|berries|blueberries|strawberries|raspberries|blackberries|cherries|mango|pineapple|bananas?|peaches|apples?|juice|yogurt|sorbet|gelato|butter|cheese|milk|cream|whipped|eggs?|egg whites').test(n), 'other'],
  [/\bnuggets?\b|\bpopcorn chicken\b|\b(chicken|turkey) (tenders|strips|fingers|fries|bites)\b|\bchicken (patties|patty)\b|\bbreaded (chicken|turkey)\b|\b(chicken|country) fried steak\b/, 'nuggets'],
  [W('prosciutto|parma ham|serrano|jamon|country ham'), 'prosciutto'],
  [W('sausages?|brats?|bratwursts?|wursts?|kielbasa|chorizo|hot ?dogs?|corn dogs?|franks?|frankfurters?|wieners?|salami|pepperoni|andouille|bologna|baloney|mortadella|lunch ?meats?|luncheon meats?|deli|cold cuts|links'), 'sausage'],
  [W('bacon|pancetta'), 'bacon'],
  [W('hams?'), 'ham'],
  [W('leftovers?|cooked|precooked|fully cooked'), 'leftovers'],   // "uncooked" isn't "cooked"
  [n => W('ground|minced?').test(n) && MEATY.test(n) || W('(ham|cheese)?burgers?|meatballs?|mince|kofta').test(n), 'ground'],
  [n => !PIECE.test(n) && /\bwhole (chicken|turkey|hen|bird)s?\b|\b(chicken|turkey) whole\b|^turkeys?$|\b[0-9]+(\.[0-9]+)? ?(lb|lbs|pounds?|kg) (whole )?turkey\b|\bturkey [0-9]+(\.[0-9]+)? ?(lb|lbs|pounds?|kg)\b|\b(thanksgiving|christmas|holiday|butterball|jennie o) turkey\b|\bcornish (game )?hens?\b|\broasters?( chickens?)?\b|\broasting chickens?\b|\bfryer chickens?\b|\bspatchcock(ed)? (chicken|turkey)\b/.test(n), 'whole'],
  [W('chickens?|turkeys?|duck|goose|quail|pheasant|hens?|poultry'), 'pieces'],
  [W('steaks?|chops?|roasts?|brisket|ribs?|ribeyes?|rib eyes?|tenderloins?|sirloin|strip|filets?|t bone|porterhouse|tri tip|osso buco|loin|belly|butt|shoulder|shanks?|oxtail|flank|skirt|hanger|chuck|cutlets?|prime rib|london broil|carne asada|kabobs?|kebabs?|lamb|pork|beef|veal|venison|bison|elk|goat'), 'steak'],
  [W('breasts?|thighs?|wings?|drumsticks?|drumettes?|leg quarters?|legs?'), 'pieces'],
];
export function guessCat(name) {
  const n = String(name ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9'&.]+/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [rule, c] of GUESS) if (typeof rule === 'function' ? rule(n) : rule.test(n)) return c;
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
  if (!f) return { state: 'ok', frac: 0, left: keep, months: 0, days: null, keep };
  const m = f.months, use = keep > soon ? soon : keep - 1;
  const state = m >= keep ? 'past' : (keep <= 1 ? f.days >= 21 : m >= use) ? 'soon' : 'ok';
  return { state, frac: f.days / (keep * 30.44), left: keep - m, months: m, days: f.days, keep };
}

// One order for Eat these first, a shelf's list and the Dispatch slip (frostbite_slip.py sorts the same way): past its
// best, then use soon, then the rest; in each, furthest through its time, then the one frozen longer ago, then by name.
const RANK = { past: 0, soon: 1, ok: 2 };
const cmp = (a, b) => a < b ? -1 : a > b ? 1 : 0;
export function byTime(a, b) {
  return RANK[a.s.state] - RANK[b.s.state] || b.s.frac - a.s.frac || (b.s.days ?? -Infinity) - (a.s.days ?? -Infinity)
    || cmp(String(a.i.name ?? '').toLowerCase(), String(b.i.name ?? '').toLowerCase()) || cmp(String(a.i.id ?? ''), String(b.i.id ?? ''));
}

// The items to eat first: past best, then use soon, each furthest through its time first. all(item): true for one listed
// whatever its state (everything in a freezer with an empty-by day), after those, in the same order.
export function useFirst(items, n = 5, now = new Date(), all = () => false) {
  return items.map(i => ({ i, s: status(i, now) })).filter(x => x.s.state !== 'ok' || all(x.i)).sort(byTime).slice(0, n);
}

// A freezer to empty by a day (a move, a defrost): the home page's line, after the freezer's name. left: how many things
// are in it. 'Chest freezer: empty by Mar 15. 8 things left, 15 weeks: about 1 a week.' { head, text }, or null for a day
// that can't be read. Weeks from two weeks out, days nearer; the pace, eaten steadily from today, finishes by the day,
// and a slow one says '1 every 3 weeks'; a number never wraps away from the word after it. frostbite_slip.py's line is
// 'FREEZER: 8 LEFT BY MAR 15'.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const glued = ({ head, text }) => ({ head: head.replace(/([A-Z][a-z]{2}) (?=[0-9])/, '$1\u00a0'), text: text.replace(/([0-9]) (?=\S)/g, '$1\u00a0') });
export function emptyBy(by, left, now = new Date()) {
  const e = emptyLine(by, left, now);
  return e && glued(e);
}
function emptyLine(by, left, now) {
  const end = dayNo(by);
  if (end == null) return null;
  const days = end - todayNo(now), [y, m, d] = ymd(end);
  const date = `${MON[m]} ${d}${Math.abs(days) < 330 ? '' : `, ${y}`}`, things = left === 1 ? '1 thing' : `${left} things`;
  if (!(left > 0)) return { head: `empty by ${date}.`, text: 'Nothing left in it.' };
  if (days < 0) return { head: `was to be empty by ${date}.`, text: `${things} left.` };
  if (days === 0) return { head: 'empty by today.', text: `${things} left.` };
  if (days === 1) return { head: `empty by ${date}.`, text: `${things} left, 1 day to go.` };
  const [n, unit] = days >= 14 ? [Math.round(days / 7), 'week'] : [days, 'day'];
  // the pace from the time itself, not the weeks rounded (102 days reads "15 weeks", and 2 a week would take 105)
  const per = unit === 'week' ? days / 7 : days;
  const pace = left <= per / 2 ? `about 1 every ${Math.floor(per / left)} ${unit}s` : `about ${Math.ceil(left / per)} a ${unit}`;
  return { head: `empty by ${date}.`, text: `${things} left, ${n} ${unit}${n === 1 ? '' : 's'}: ${pace}.` };
}

// Frostbite: a sticker on each freezer shelf or bin. Tap it to see what's in there and how long it's been frozen,
// add what you put in, and take out what you use. The oldest things come up first, here and on the Dispatch slip.
import { $, $$, h, mount, toast, undoToast, announce, sayFound, sayLedger, sheet, confirmSheet, route, go, dayText, ageText, agoText, daysSince, today, buzz, held, sampleLink, onRoute } from './kit/ui.js';
import { Ledger, watchConnectLinks, refusal, refusedLine, STILL_LOADING } from './kit/ledger.js';
import { tagUrl, uniqueSlug, newId } from './kit/tags.js';
import { nfcPanel } from './kit/panel.js';
import { found, words } from './kit/find.js';
import { CATS, SHORT, guessCat, status, useFirst, byTime, emptyBy } from './food.js';
import { SAMPLE } from './sample.js';

const demo = new URLSearchParams(location.search).has('demo');
watchConnectLinks('frostbite', toast);
const ledger = new Ledger('frostbite', { demo: demo ? SAMPLE : null });
const app = $('#app');
const freezers = () => ledger.docs('freezers').sort((a, b) => a.name.localeCompare(b.name));
const zones = () => ledger.docs('zones').sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || a.name.localeCompare(b.name));
const items = () => ledger.docs('items');
const zone = id => ledger.doc('zones', id);
const inZone = id => items().filter(i => i.zone === id).map(i => ({ i, s: status(i) })).sort(byTime).map(x => x.i);
const months = n => n == 1 ? '1 month' : `${n} months`;
const CHIP = { ok: ['ok', ''], soon: ['warn', 'use soon'], past: ['bad', 'past best'] };
// How long it's been in, for a row ('frozen today', 'in for 3 days', its number never wrapped away from 'mo'), and when
// it went in, for a sentence.
const inFor = day => { const d = daysSince(day); return d == null ? '' : d < 1 ? 'frozen today' : `in for ${ageText(day).replace(' ', '\u00a0')}`; };
const frozenOn = day => { const d = daysSince(day); return d == null ? 'No freezing date.' : d <= 1 ? `Frozen ${agoText(day)}.` : `Frozen ${dayText(day)}, ${agoText(day)}.`; };
// A new freezer or shelf waits until this phone has heard from the ledger (before that its copy can't say which names
// are taken, and a save would replace the one another device has under that name), and asks for the latest first.
const COLLS = ['freezers', 'zones', 'items'];
const fresh = then => e => held(e.currentTarget, ledger.catchUp(COLLS)).then(then);
// The day it went in: not after today, and not before 2000 (Chrome on a laptop keeps a year typed as 26 as 0026). Add
// and Save keep the sheet open, with what was typed, until it's right. (The sheet just opened is the last one.)
const FIRST_DAY = '2000-01-01';
function dayField() {
  const input = $$('dialog.sheet').at(-1).querySelector('[name=added]');
  input.max = today(); input.min = FIRST_DAY;
  const check = () => input.setCustomValidity(input.value > today() ? 'That date is in the future.' : input.value && input.value < FIRST_DAY ? 'Check the year.' : '');
  input.addEventListener('input', check); check();
}
const placeOf = z => { const zz = zone(z); const f = zz && ledger.doc('freezers', zz.freezer); return [f?.name, zz?.name].filter(Boolean).join(' · '); };

function itemRow(it, showPlace = false) {
  const s = status(it);
  return h('li', {}, h('button', { type: 'button', class: 'row', 'data-key': 'item:' + it.id + (showPlace ? ':p' : ''), onclick: () => itemSheet(it) },
    h('span', { class: 'main' }, h('span', { class: 't' }, it.name + (it.qty > 1 ? ` × ${it.qty}` : '')),
      h('span', { class: 's' }, [showPlace ? placeOf(it.zone) : null, inFor(it.added), (CATS[it.cat] || CATS.other)[0]].filter(Boolean).join(' · '))),
    s.state !== 'ok' ? h('span', { class: 'chip ' + CHIP[s.state][0] }, CHIP[s.state][1]) : h('span', { class: 'meta' }, s.left > 0 ? `${s.left} mo left` : '')));
}

// Do I have…: while something is typed, the home page is the food it finds in every freezer, by name or note (the kit's
// search, as Larder's), in Eat these first's order, each with its freezer and shelf; emptied, the home page as it was.
// It stays typed while the app is open, so a thing tapped and taken out comes back to the same answers.
let query = '';
const findFood = q => items().filter(i => found(q, i.name, i.note)).map(i => ({ i, s: status(i) })).sort(byTime).map(x => x.i);
// A freezer with an Empty by day (a move, a defrost): the home page opens with what's left in it and how fast to go
// ('Chest freezer: empty by Mar 15. 8 things left, 15 weeks: about 1 a week.'), and Eat these first lists all of it.
const thingsIn = id => items().filter(i => zone(i.zone)?.freezer === id).reduce((t, i) => t + (Number(i.qty) || 1), 0);
const emptying = () => freezers().map(f => ({ f, e: f.emptyBy ? emptyBy(f.emptyBy, thingsIn(f.id)) : null })).filter(x => x.e);
// Eat these first shows six; 'and 18 more due' opens the rest in place (until the app is opened again, so Back lands where it was).
let allDue = false;
function renderHome() {
  const ends = emptying(), all = new Set(zones().filter(z => ends.some(x => x.f.id === z.freezer)).map(z => z.id));
  const due = useFirst(items(), Infinity, undefined, i => all.has(i.zone)), first = allDue ? due : due.slice(0, 6), wait = ledger.notReady('freezers', 'zones');
  const more = () => { allDue = true; render(); $$('.due .row')[6]?.focus(); };
  const hits = h('ul', { class: 'list found' }), home = h('div', { class: 'home' }, homeParts(due, first, wait, more, all.size > 0));
  const show = () => {
    const q = query.trim(), list = q ? findFood(q) : [];
    home.hidden = !!q; hits.hidden = !q;
    mount(hits, !q ? [] : list.length ? list.map(i => itemRow(i, true)) : h('li', { class: 'empty' }, `No "${q}" in any freezer.`));
    return list.length;
  };
  // what it found is said once typing stops (the list under the box isn't read out at every letter)
  const search = items().length || query ? h('input', { class: 'search', type: 'search', placeholder: 'Do I have…', value: query, 'aria-label': 'Search the freezers',
    oninput: e => { query = e.target.value; const n = show(); if (query.trim()) sayFound(n, `No "${query.trim()}" in any freezer.`); else announce(''); } }) : null;
  show();
  return [ends.map(({ f, e }) => h('div', { class: 'notice warn empty-by' }, h('p', {}, h('b', {}, `${f.name}: ${e.head}`), ' ', e.text))), search, hits, home];
}
// listsAll: Eat these first lists a freezer to empty, fresh food too, so what's under the six is 'and 3 more', not 'more due'
function homeParts(due, first, wait, more, listsAll) {
  const rest = due.length - first.length;
  return [
    due.length ? h('section', { class: 'due' }, h('h2', {}, 'Eat these first'), h('ul', { class: 'list' }, first.map(x => itemRow(x.i, true))),
      rest > 0 ? h('p', { class: 'more' }, h('button', { type: 'button', class: 'linkish', onclick: more }, listsAll ? `and ${rest} more` : `and ${rest} more due`)) : null) : null,
    // the heading asks the ledger for the latest first, as New does: Delete looks at its shelves as the sheet has them,
    // and a freezer another device has deleted says so instead of opening (its Save would bring it back, shelves gone)
    freezers().map(f => h('section', {}, h('h2', {}, h('button', { type: 'button', class: 'fz', onclick: fresh(() => {
      const now = ledger.doc('freezers', f.id);
      if (!now) { toast(`${f.name} was deleted on another phone or laptop.`, 'bad'); render(); return; }
      editFreezer(now);
    }) }, h('span', { class: 't' }, f.name), ' ', h('span', { class: 'edit' }, 'Edit'))), f.place ? h('p', { class: 'muted' }, f.place) : null,
      h('ul', { class: 'list' }, zones().filter(z => z.freezer === f.id).map(z => {
        const n = inZone(z.id).reduce((t, i) => t + (i.qty || 1), 0);
        return h('li', {}, h('a', { class: 'row', href: '#' + z.id }, h('span', { class: 'main' }, h('span', { class: 't' }, z.name), h('span', { class: 's' }, n ? `${n} thing${n > 1 ? 's' : ''}` : 'empty')), h('span', { class: 'meta' }, '›')));
      })),
      h('div', { class: 'btns' }, h('button', { type: 'button', class: 'btn ghost', disabled: !!wait, onclick: fresh(() => editZone(null, f.id)) }, `Add a shelf to ${f.name}`)))),
    !freezers().length || wait ? h('p', { class: 'empty' }, wait || 'No freezers yet. Add one, then a sticker for each shelf or bin in it.') : null,
    h('div', { class: 'btns' }, h('button', { type: 'button', class: 'btn', disabled: !!wait, onclick: fresh(() => editFreezer(null)) }, 'Add a freezer')),
    h('p', { class: 'muted small' }, 'Times are FoodSafety.gov\'s for quality at 0 °F. Food kept frozen stays safe; it just loses flavour and texture.'),
  ];
}

function renderZone(z) {
  const f = ledger.doc('freezers', z.freezer);
  const list = inZone(z.id);
  return [
    h('p', { class: 'crumb' }, h('a', { href: '#' }, '‹ All freezers')),
    h('div', { class: 'tape-wrap' }, h('span', { class: 'tape-cap' }, f?.name || 'Freezer'), h('h2', { class: 'tape' }, z.name)),
    h('div', { class: 'btns stack' }, h('button', { type: 'button', class: 'btn big', onclick: () => addItem(z) }, 'Put something in')),
    list.length ? h('ul', { class: 'list' }, list.map(i => itemRow(i))) : h('p', { class: 'empty' }, 'Empty.'),
    h('div', { class: 'btns' }, h('button', { type: 'button', class: 'btn ghost', onclick: () => editZone(z) }, 'Rename or move')),
    nfcPanel(tagUrl('f', z.id), { note: 'Inside the freezer on a plastic bin or shelf front, stuck on at room temperature and pressed hard. On the metal outside, use an anti-metal tag.',
      sample: !!ledger.demo, tagged: z.tagged, onWritten: () => { ledger.put('zones', { ...(zone(z.id) || z), tagged: today() }); render(); } }),
  ];
}

// Names put in before, with the kind each last went in as: every item this page has seen, eaten ones too (the ledger
// keeps an eaten thing's record, and this page keeps what it saw before one was taken out here). Keyed the search's
// way, so "chicken thighs" is "Chicken thighs". What's suggested under What, and the kind a name gets when Kind is left
// on Guess from the name (a name filed by hand under another kind keeps it next time).
const pastNames = new Map();
const nameKey = n => words(n).join(' ');
function learnNames() {
  for (const d of Object.values(ledger.m('items').docs)) {
    const k = typeof d?.name === 'string' ? nameKey(d.name) : '', at = d?._updated || 0;
    if (k && !(pastNames.get(k)?.at > at)) pastNames.set(k, { name: d.name.trim(), cat: d.cat, at });
  }
  return pastNames;
}
const lastKind = name => { const p = pastNames.get(nameKey(name)); return p && CATS[p.cat] ? p.cat : null; };

// Put something in. Add and another saves it and opens the sheet again for the next thing, with the same day and shelf
// and a line saying what went in (a toast would be under the sheet), so a basket from the shop is one sheet after another.
async function addItem(z, last = null) {
  const names = [...learnNames().values()].sort((a, b) => a.name.localeCompare(b.name));
  const dl = h('datalist', { id: 'past-names' }, names.map(n => h('option', { value: n.name, label: CATS[n.cat] ? CATS[n.cat][0] : null })));
  const kindOf = v => v.cat || lastKind(v.name) || guessCat(v.name);
  const id = newId(6), made = v => ({ id, name: v.name, zone: z.id, qty: Math.max(1, parseInt(v.qty, 10) || 1), added: v.added || today(), cat: kindOf(v), note: v.note });
  const open = sheet({ title: 'Into ' + z.name, ok: 'Add', body: dl, autofocus: true, check: v => refusedLine(made(v)), fields: [
    { name: 'name', label: 'What', required: true, list: 'past-names', placeholder: 'Chicken thighs' },
    { name: 'qty', label: 'How many', type: 'number', value: 1, inputmode: 'numeric', min: 1 },
    { name: 'added', label: 'Frozen on', type: 'date', value: last?.added || today() },
    { name: 'cat', label: 'Kind (sets how long it keeps)', type: 'select', value: '', options: [['', 'Guess from the name'], ...Object.entries(CATS).map(([k, v]) => [k, `${v[0]} (${v[2]} mo)`])] },
    { name: 'note', label: 'Note', placeholder: 'Marinated; 2 lb' },
  ] });
  dayField();
  // the kind shows under Kind as the name is typed, while Kind is left on Guess from the name: the one it went in as
  // last time, or the guess
  const dlg = $$('dialog.sheet').at(-1), form = dlg.querySelector('form'), name = dlg.querySelector('[name=name]'), kind = dlg.querySelector('[name=cat]');
  const guess = h('small', { class: 'guess', 'aria-live': 'polite', hidden: true });
  kind.after(guess);
  const showGuess = () => {
    const before = lastKind(name.value), k = before || guessCat(name.value), on = !kind.value && !!name.value.trim();
    guess.hidden = !on; guess.textContent = on ? `${before ? 'Last time' : 'Guess'}: ${CATS[k][0]}, ${CATS[k][2]} mo` : '';
  };
  name.addEventListener('input', showGuess); kind.addEventListener('change', showGuess);
  // Add and another: Add's checks and save, then this sheet again. Add stays the button Enter presses.
  const add = form.querySelector('button[type=submit]');
  let again = false, viaMore = false;
  add.addEventListener('click', () => { if (viaMore) viaMore = false; else again = false; });
  add.before(h('button', { type: 'button', class: 'btn ghost more', onclick: () => {
    again = true;
    if (form.requestSubmit) form.requestSubmit(add); else { viaMore = true; add.click(); }
  } }, 'Add and another'));
  if (last) { const said = h('p', { class: 'msg ok added', role: 'status' }); form.prepend(said); setTimeout(() => { said.textContent = last.said; }, 60); }
  const v = await open;
  if (!v || v.__danger || !v.name) return;
  const { cat, added } = ledger.put('items', made(v));
  const said = `${v.name} added: ${SHORT[cat]}, best within ${months(CATS[cat][2])}.`;
  buzz(50); render();
  if (again) return addItem(z, { added, said });
  toast(said);
}

// The last one of something (one left, and nothing else in the freezers by that name) can go on the shopping list as
// it's used up: an entry in Larder's list (larder.queue), which Home Assistant picks up by its words within five
// minutes, sent with this app's other writes. It has no item (it isn't one of Larder's shelves or jars). The tick is
// remembered per name on this device (frostbite.shop; the sample keeps it only while it's open).
const fold = name => String(name || '').trim().toLowerCase();
const SHOP = 'frostbite.shop';
let shopHere = {};
const shopNames = () => { if (demo) return shopHere; try { return JSON.parse(localStorage.getItem(SHOP) || '{}') || {}; } catch { return {}; } };
function rememberShop(name, on) {
  const all = { ...shopNames() };
  if (on) all[fold(name)] = true; else delete all[fold(name)];
  if (demo) shopHere = all; else try { localStorage.setItem(SHOP, JSON.stringify(all)); } catch {}
}
const lastOne = it => (it.qty || 1) <= 1 && !items().some(i => i.id !== it.id && fold(i.name) === fold(it.name));
function onShoppingList(name) {
  const now = Date.now(), doc = { id: 'f' + newId(6), text: String(name).trim(), why: 'out', from: 'frostbite', at: now, synced: false };
  if (!doc.text || refusal(doc)) return false;
  ledger.queue({ op: 'put', app: 'larder', coll: 'queue', id: doc.id, doc: { ...doc, _updated: now } });
  return true;
}

async function itemSheet(it) {
  const s = status(it), last = lastOne(it);
  const box = last ? h('input', { type: 'checkbox', name: 'shop', checked: !!shopNames()[fold(it.name)] }) : null;
  const v = await sheet({ title: it.name, ok: it.qty > 1 ? 'Took one out' : 'Used it up', other: 'Edit',
    body: h('div', {}, h('p', {}, `${it.qty || 1} in ${placeOf(it.zone)}. ${frozenOn(it.added)}`),
      h('p', { class: 'muted' }, `${(CATS[it.cat] || CATS.other)[0]}: best within ${months(s.keep)}. ${s.state === 'past' ? 'Past its best: eat it soon.' : s.state === 'soon' ? 'Use it soon.' : `${months(s.left)} to go.`}`),
      it.note ? h('p', {}, it.note) : null,
      box ? h('label', { class: 'pick shop' }, box, h('span', {}, 'Put it on the shopping list')) : null) });
  if (!v) return;
  if (v.__other) return editItem(it);
  // Undo, for a few seconds, puts it back as it was, and takes the shopping list entry back while Home Assistant
  // hasn't got it (the item comes back either way)
  let listed = false;
  const rec = ledger.undoable(() => {
    listed = !!box?.checked && onShoppingList(it.name);
    if ((it.qty || 1) > 1) ledger.put('items', { ...it, qty: it.qty - 1 }); else ledger.del('items', it.id);
  });
  if (box) rememberShop(it.name, box.checked);
  buzz(40); render();
  undoToast(it.qty > 1 ? `${it.qty - 1} left.` : listed ? 'Gone, and on the shopping list. Home Assistant picks it up within five minutes.' : 'Gone.', ledger, rec,
    { render, said: failed => failed.every(f => f.app === 'larder') ? 'Undone, but Home Assistant has it on the shopping list already: tick it off there.' : '' });
}

// A kind Frostbite doesn't know (typed into the sheet by hand, or none at all) is offered as it is and kept on Save,
// rather than the list's first kind, Ground meat at 4 months, taking its place.
const kinds = cat => {
  const all = Object.entries(CATS).map(([k, v]) => [k, `${v[0]} (${v[2]} mo)`]);
  return CATS[cat] ? all : [...all, [cat ?? '', `${cat || 'No kind given'} (as Anything else, ${CATS.other[2]} mo)`]];
};
async function editItem(it) {
  const made = v => ({ ...it, name: v.name, qty: Math.max(1, parseInt(v.qty, 10) || 1), added: v.added, cat: v.cat, keep: Number(v.keep) >= 1 ? Number(v.keep) : null, zone: v.zone, note: v.note });
  const open = sheet({ title: 'Edit ' + it.name, danger: 'Delete', check: v => refusedLine(made(v)), fields: [
    { name: 'name', label: 'What', value: it.name, required: true },
    { name: 'qty', label: 'How many', type: 'number', value: it.qty || 1, inputmode: 'numeric' },
    { name: 'added', label: 'Frozen on', type: 'date', value: it.added },
    { name: 'cat', label: 'Kind', type: 'select', value: it.cat ?? '', options: kinds(it.cat) },
    { name: 'keep', label: 'Best within (months), if not the usual', type: 'number', value: it.keep > 0 ? it.keep : '', inputmode: 'numeric', min: 1 },
    { name: 'zone', label: 'Shelf', type: 'select', value: it.zone, options: zones().map(z => [z.id, placeOf(z.id)]) },
    { name: 'note', label: 'Note', value: it.note },
  ] });
  dayField();
  const v = await open;
  if (!v) return;
  if (v.__danger) {
    if (await confirmSheet(`Delete ${it.name}?`, 'For something thrown out or entered by mistake.', 'Delete', { danger: true })) {
      const rec = ledger.undoable(() => ledger.del('items', it.id));
      render(); undoToast('Deleted.', ledger, rec, { render });
    }
    render(); return;
  }
  ledger.put('items', made(v));
  render();
}

// A freezer: rename it, or delete it once its shelves are empty (they go with it). Resolves to the freezer saved, or null.
async function editFreezer(f, note = null) {
  const made = v => ({ ...(f || {}), id: f?.id || uniqueSlug(v.name, new Set(freezers().map(x => x.id))), ...v });
  // a new freezer waits for the ledger (its name could be one another device has), with the sheet kept open
  const check = v => !f && !ledger.synced('freezers') ? STILL_LOADING : refusedLine(made(v));
  const open = sheet({ title: f ? f.name : 'New freezer', danger: f ? 'Delete' : null, check, body: note ? h('p', { class: 'muted' }, note) : null, fields: [
    { name: 'name', label: 'Name', value: f?.name, required: true, placeholder: 'Garage chest freezer' },
    { name: 'place', label: 'Where', value: f?.place },
    { name: 'emptyBy', label: 'Empty by (optional)', type: 'date', value: f?.emptyBy, hint: 'For a move or a defrost: the home page counts down what\'s left in it, and Eat these first lists all of it.' } ] });
  const by = $$('dialog.sheet').at(-1).querySelector('[name=emptyBy]'), byYear = () => by.setCustomValidity(by.value && by.value < FIRST_DAY ? 'Check the year.' : '');
  by.min = FIRST_DAY; by.addEventListener('input', byYear); byYear();
  const v = await open;
  if (!v) return null;
  if (v.__danger) {
    const shelves = zones().filter(z => z.freezer === f.id), n = shelves.length;
    if (shelves.some(z => inZone(z.id).length)) { toast('Move or use up what\'s in its shelves first.', 'bad'); return null; }
    if (await confirmSheet(`Delete ${f.name}?`, !n ? 'It has no shelves.' : n === 1 ? 'Its shelf goes with it, and its sticker will open "not found".' : `Its ${n} shelves go with it, and their stickers will open "not found".`, 'Delete', { danger: true })) {
      const rec = ledger.undoable(() => { for (const z of shelves) ledger.del('zones', z.id); ledger.del('freezers', f.id); });
      render(); undoToast(`${f.name} deleted.`, ledger, rec, { render });
    }
    return null;
  }
  if (!v.name) return null;
  const saved = ledger.put('freezers', made(v));
  render();
  return saved;
}

async function editZone(z, freezerId = z?.freezer, presetId = null) {
  if (!freezers().length) {   // a fresh sticker before any freezer: the freezer first, then its shelf
    const f = await editFreezer(null, 'First the freezer this shelf is in. The shelf comes next.');
    if (!f) return;
    freezerId = f.id;
  }
  const made = v => ({ ...(z || {}), id: z?.id || presetId || uniqueSlug(`${freezers().find(f => f.id === v.freezer)?.name || ''} ${v.name}`, new Set(zones().map(x => x.id))),
    name: v.name, freezer: v.freezer, order: Number(v.order) || 99 });
  const check = v => !z && !ledger.synced('zones') ? STILL_LOADING : refusedLine(made(v));
  const v = await sheet({ title: z ? z.name : 'New shelf or bin', danger: z ? 'Delete' : null, check, fields: [
    { name: 'name', label: 'Name', value: z?.name, required: true, placeholder: 'Top basket' },
    { name: 'freezer', label: 'In', type: 'select', value: freezerId || freezers()[0].id, options: freezers().map(f => [f.id, f.name]) },
    { name: 'order', label: 'Order', type: 'number', value: z?.order ?? zones().length + 1, inputmode: 'numeric' } ] });
  if (!v) return;
  if (v.__danger) {
    if (inZone(z.id).length) { toast('Move or use up what\'s in it first.', 'bad'); return; }
    if (await confirmSheet(`Delete ${z.name}?`, 'Its sticker will open "not found".', 'Delete', { danger: true })) {
      const rec = ledger.undoable(() => ledger.del('zones', z.id));
      go('#'); undoToast(`${z.name} deleted.`, ledger, rec, { render, undone: () => go('#' + z.id) });
    }
    return;
  }
  // another device made this sticker's shelf while the sheet was open (the list came in meanwhile): keep theirs
  if (!z && presetId && zone(presetId)) { toast(`There's already a shelf here: ${zone(presetId).name}.`, 'bad'); go('#' + presetId); render(); return; }
  const { id } = ledger.put('zones', made(v));
  go('#' + id); render();
}

function render() {
  const r = route();
  if (!ledger.connected) {
    mount(app, h('div', { class: 'card' }, h('h2', {}, 'Connect first'),
      h('p', {}, 'Frostbite keeps its lists in your Switchboard ledger. Open Switchboard and press Connect beside Frostbite.'),
      h('div', { class: 'btns' }, h('a', { class: 'btn', href: 'https://tag.junkdrawer.works/#apps' }, 'Open Switchboard'), h('a', { class: 'btn ghost', href: '?demo' }, 'Try the sample'))));
    return;
  }
  let body;
  if (r.view === 'item') {
    const z = zone(r.id), wait = ledger.notReady('freezers', 'zones'), badId = refusal({ id: r.id });
    body = z ? renderZone(z) : [h('p', { class: 'crumb' }, h('a', { href: '#' }, '‹ All freezers')), h('p', { class: 'empty' }, wait || (badId ? `"${r.id}" can't be a shelf's id: letters, digits and dashes only.` : 'This sticker isn\'t a shelf yet.')),
      !wait && !badId ? h('div', { class: 'btns' }, h('button', { type: 'button', class: 'btn', onclick: fresh(() => zone(r.id) ? render() : editZone(null, null, r.id)) }, 'Make it a shelf')) : null];
  } else body = renderHome();
  learnNames();   // what this page shows now, before anything in it is taken out
  mount(app, body);
  const st = $('#sync'); st.className = 'sync ' + ledger.state; st.textContent = ledger.statusText();
  if (ledger.demo && !$('.sample-out')) st.after(sampleLink());
  document.title = r.view === 'item' && zone(r.id) ? `${zone(r.id).name} · Frostbite` : 'Frostbite';
}
onRoute(render);
ledger.on(() => { const st = $('#sync'); if (st) { st.className = 'sync ' + ledger.state; st.textContent = ledger.statusText(); } });
// The ledger's line said aloud only when it goes wrong, and when it's saved again after that
sayLedger(ledger);
render();
ledger.keepUp(COLLS, render);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__frostbite = { ledger, render };

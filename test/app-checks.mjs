// Frostbite's own checks, run by test/e2e.mjs on a phone-sized page.
const fakeNfc = () => { window.__nfc = { writes: [] }; window.NDEFReader = class { async write(m) { window.__nfc.writes.push(m.records[0].data); } async scan() {} }; };
export async function appChecks({ page, ctx, base, assert, problems }) {
  assert.match(await page.locator('#app').innerText(), /connect first/i);
  await page.addInitScript(fakeNfc);
  await page.addInitScript(() => { const D = Date, t = D.parse('2026-11-26T12:00:00'); window.Date = class extends D { constructor(...a) { super(...(a.length ? a : [t])); } static now() { return t; } }; });
  await page.goto(base + '?demo');
  await page.waitForSelector('h2 >> text=Eat these first');
  assert.match(await page.locator('section').first().innerText(), /Chicken thighs/);
  await page.click('a.row >> text=Top basket');
  await page.waitForSelector('.tape >> text=Top basket');
  await page.click('text=Put something in');
  // the guess shows under Kind as the name is typed, and the toast names the kind
  assert.equal(await page.locator('dialog .guess').isHidden(), true, 'a guess before anything is typed');
  await page.fill('#f-name', 'Chicken tikka masala');
  assert.equal(await page.locator('dialog .guess').textContent(), 'Guess: Cooked meat or leftovers, 6 mo');
  await page.selectOption('#f-cat', 'pieces');
  assert.equal(await page.locator('dialog .guess').isHidden(), true, 'the guess stays up when a kind is chosen');
  await page.selectOption('#f-cat', '');
  await page.fill('#f-name', 'Shrimp, 2 lb');
  assert.equal(await page.locator('dialog .guess').textContent(), 'Guess: Shrimp, crayfish, squid, 18 mo');
  await page.click('dialog >> button[type=submit]');
  await page.waitForSelector('.toast.show >> text=Shrimp, 2 lb added: shrimp or squid, best within 18 months.');
  await page.waitForSelector('.row >> text=Shrimp, 2 lb');
  assert.equal(await page.evaluate(() => window.__frostbite.ledger.docs('items').find(i => i.name === 'Shrimp, 2 lb').cat), 'shrimp');
  // put in today reads that way (not "today in" or "today ago"); older things say how long they've been in
  assert.match(await page.locator('.row', { hasText: 'Shrimp, 2 lb' }).locator('.s').textContent(), /^frozen today · /);
  assert.match(await page.locator('.row', { hasText: 'Chicken thighs' }).locator('.s').textContent(), /^in for 10\u00a0mo · /, 'a number wraps with its "mo"');
  await dateChecks({ page, assert });
  await page.click('.row >> text=Shrimp, 2 lb');
  await page.waitForSelector('dialog >> text=1 in Chest freezer · Top basket. Frozen today.');
  // Edit sits beside Used it up as a plain button, not a red one (it changes nothing by itself)
  assert.equal(await page.locator('dialog button', { hasText: 'Edit' }).getAttribute('class'), 'btn ghost');
  await page.click('dialog >> text=Edit');
  await page.waitForSelector('dialog h2 >> text=Edit Shrimp, 2 lb');
  await page.click('dialog >> text=Cancel');
  await page.click('.row >> text=Chicken thighs');
  await page.click('dialog >> text=Took one out');
  await page.waitForSelector('.row >> text=Chicken thighs × 2');
  await page.click('text=Write sticker');
  await page.waitForFunction(() => window.__nfc.writes[0] === 'https://tag.junkdrawer.works/f/chest-basket');
  await page.waitForFunction(() => /^Written [A-Z][a-z]{2} \d{1,2}, \d{4}\.$/.test(document.querySelector('.nfc .state')?.textContent || ''));
  assert.equal(await page.locator('.nfc > .msg:last-child').textContent(), 'Written. Tap it with the phone to check it opens this page.');
  await page.goto(base + '?demo#new-bin');
  await page.click('text=Make it a shelf');
  await page.fill('#f-name', 'Ice cream bin');
  await page.click('dialog >> button[type=submit]');
  await page.waitForSelector('.tape >> text=Ice cream bin');
  assert.equal(await page.evaluate(() => !!window.__frostbite.ledger.doc('zones', 'new-bin')), true);
  await oddKindChecks({ page, assert });
  await moreDue({ page, assert });
  await freezerChecks({ page, assert });
  await searchChecks({ page, base, assert });
  await basketChecks({ page, base, assert });
  await emptyByChecks({ page, base, assert });
  await connectChecks({ page, ctx, base, assert, problems });
  await secondDevice({ ctx, base, assert });
  await freezerCatchUp({ ctx, base, assert });
  // Back from a shelf 40 rows down lands where the list was
  const { backKeepsPlace } = await import('./kit-checks.mjs');
  // every link, button and card header on the sample's screens is a 44 px target
  await (await import('./kit-checks.mjs')).targetsAudit({ browser: ctx.browser(), base, assert, hashes: ['', '#chest-basket', '#nope'] });
  await backKeepsPlace({ browser: ctx.browser(), base, assert, app: 'frostbite', colls: { items: [], freezers: [{ id: 'chest', name: 'Chest freezer' }],
    zones: Array.from({ length: 50 }, (_, i) => ({ id: `chest-${i + 1}`, name: `Basket ${i + 1}`, freezer: 'chest', order: i + 1 })) } });
  await stickerTaken({ ctx, base, assert });
  await firstSticker({ ctx, base, assert });
  await shopChecks({ ctx, base, assert });
  await undoChecks({ ctx, base, assert });
  // a screen reader's place: the shelf's name is a heading and takes the focus; Took one out keeps it on the thing's row
  await (await import('./kit-checks.mjs')).focusChecks({ browser: ctx.browser(), base, assert, row: 'a.row[href="#chest-basket"]', name: 'Top basket',
    press: async p => { await p.locator('button.row', { hasText: 'Chicken thighs' }).focus(); await p.keyboard.press('Enter'); await p.click('dialog[open] >> text=Took one out'); },
    kept: 'button.row[data-key="item:i1"]' });
  // a field is named by its label alone, and its hint is its description
  await (await import('./kit-checks.mjs')).sheetNames({ browser: ctx.browser(), base, assert, open: ['h2 .fz >> nth=0'],
    fields: [['Empty by (optional)', 'For a move or a defrost: the home page counts down what\'s left in it, and Eat these first lists all of it.'], ['Name', '']] });
  await tookOutKeys({ ctx, base, assert });
  // names a screen reader reads: no arrow drawn for the eye, every picture named
  await (await import('./kit-checks.mjs')).nameChecks({ browser: ctx.browser(), base, assert, hashes: ['', '#chest-basket'], want: [['link', 'All freezers']] });
  // the phone's text at 150% and 200%: names read whole, nothing runs off the screen
  await (await import('./kit-checks.mjs')).zoomChecks({ browser: ctx.browser(), base, assert, hashes: ['', '#chest-basket'], sheet: { hash: '#chest-basket', open: ['button.row >> nth=0'] } });
  // what a screen reader is handed: a press's toast, not the screen; a search said once typing stops
  await (await import('./kit-checks.mjs')).liveChecks({ browser: ctx.browser(), base, assert, path: '#chest-basket', search: null,
    press: async p => { await p.click('.row >> text=Chicken thighs'); await p.click('dialog[open] >> text=Took one out'); } });
  await (await import('./kit-checks.mjs')).liveChecks({ browser: ctx.browser(), base, assert, search: '.search', words: 'chicken' });
}

// Took one out from the keyboard: the sheet, which has no fields, opens on its title (it opened on its first button,
// Edit, so Enter edited the thing instead of taking one out), and names itself and says how many are in.
async function tookOutKeys({ ctx, base, assert }) {
  const desk = await ctx.browser().newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  try {
    const p = await desk.newPage();
    await p.goto(base + '?demo#chest-basket');
    await p.locator('button.row', { hasText: 'Chicken thighs' }).focus();
    await p.keyboard.press('Enter');
    await p.getByRole('dialog', { name: 'Chicken thighs' }).waitFor();
    assert.deepEqual(await p.evaluate(() => [document.activeElement.tagName, document.activeElement.textContent]), ['H2', 'Chicken thighs'], 'Took one out opened on a button');
    await p.keyboard.press('Enter');
    assert.equal(await p.locator('dialog[open]').count(), 1, 'Enter on the title pressed a button');
  } finally { await desk.close(); }
}

// Undo, in the toast for a few seconds after Took one out, Used it up and Delete: each goes back as it was on the sheet
// too; the shopping list entry is taken back only while Home Assistant hasn't got it; a change another phone made since
// is never undone (the page shows that phone's); a press made with no connection is undone without sending anything.
async function undoChecks({ ctx, base, assert }) {
  const { DemoLedger } = await import(new URL('../js/kit/ledger.js', import.meta.url));
  const google = new DemoLedger({ 'frostbite.freezers': [{ id: 'chest', name: 'Chest freezer' }],
    'frostbite.zones': [{ id: 'chest-basket', name: 'Top basket', freezer: 'chest' }, { id: 'chest-spare', name: 'Spare bin', freezer: 'chest' }],
    'frostbite.items': [{ id: 'a1', name: 'Pork shoulder', zone: 'chest-basket', qty: 1, added: '2026-05-01', cat: 'steak' },
      { id: 'a2', name: 'Chicken thighs', zone: 'chest-basket', qty: 3, added: '2026-06-01', cat: 'pieces' },
      { id: 'a3', name: 'Salmon fillets', zone: 'chest-basket', qty: 2, added: '2026-10-10', cat: 'fattyfish' }] });
  const phone = await ctx.browser().newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  try {
    let down = false;   // no connection: Playwright's route would still answer, as no real sheet can
    await phone.route('https://script.google.com/**', route => down ? route.abort('internetdisconnected')
      : route.fulfill({ contentType: 'application/json', body: JSON.stringify(google.handle(JSON.parse(route.request().postData() || '{}'))) }));
    await phone.addInitScript(() => { try { localStorage.getItem('frostbite.ledger') || localStorage.setItem('frostbite.ledger',
      JSON.stringify({ url: 'https://script.google.com/macros/s/AKfyTEST/exec', key: 'k'.repeat(40) })); } catch {} });
    const p = await phone.newPage();
    const saved = () => p.waitForFunction(() => /^(Up to date|Saved)$/.test(document.querySelector('#sync').textContent) && !window.__frostbite.ledger.pending);
    const undo = async said => { await p.click('#toast.show .toast-act'); await p.waitForSelector(`#toast.show >> text=${said}`); };
    const item = id => google.store['frostbite.items'][id];
    await p.goto(base + '#chest-basket');
    await p.waitForSelector('.row >> text=Pork shoulder');
    // Took one out, answered by the sheet, then Undo
    await p.click('.row >> text=Chicken thighs');
    await p.click('dialog[open] >> text=Took one out');
    await p.waitForSelector('#toast.show >> text=2 left.');
    assert.equal(await p.locator('#toast.show .toast-act').textContent(), 'Undo');
    await saved();
    assert.equal(item('a2').qty, 2);
    await undo('Undone.');
    await p.waitForSelector('.row >> text=Chicken thighs × 3');
    await saved();
    assert.equal(item('a2').qty, 3, 'the sheet still has two');
    // the last one, on the shopping list; Home Assistant takes the entry before Undo: the pork comes back, the entry stays
    await p.click('.row >> text=Pork shoulder');
    await p.locator('dialog[open] label.shop input').check();
    await p.click('dialog[open] >> text=Used it up');
    await saved();
    const [entry] = Object.values(google.store['larder.queue']);
    google.write('larder.queue', { ...entry, synced: true });
    await undo('Undone, but Home Assistant has it on the shopping list already: tick it off there.');
    await p.waitForSelector('.row >> text=Pork shoulder');
    await saved();
    assert.deepEqual([item('a1')._deleted, google.store['larder.queue'][entry.id].synced, google.store['larder.queue'][entry.id]._deleted], [undefined, true, undefined]);
    // Used it up again, and Undo before Home Assistant: the entry goes too
    await p.click('.row >> text=Pork shoulder');
    await p.click('dialog[open] >> text=Used it up');
    await saved();
    const second = Object.values(google.store['larder.queue']).find(q => q.id !== entry.id);
    await undo('Undone.');
    await saved();
    assert.deepEqual([item('a1')._deleted, google.store['larder.queue'][second.id]._deleted], [undefined, true]);
    // another phone changed it after the press: not undone, and this page shows that phone's
    await p.click('.row >> text=Salmon fillets');
    await p.click('dialog[open] >> text=Took one out');
    await saved();
    google.write('frostbite.items', { ...item('a3'), qty: 5, note: 'from the shop' });
    await undo('Not undone: it was changed on another phone or laptop since.');
    await p.waitForSelector('.row >> text=Salmon fillets × 5');
    assert.equal(item('a3').qty, 5);
    // Delete a shelf: home, and Undo brings it back and goes back to it
    await p.goto(base + '#chest-spare');
    await p.click('text=Rename or move');
    await p.click('dialog[open] button.danger');
    await p.click('dialog[open] button[type=submit]');
    await p.waitForSelector('#toast.show >> text=Spare bin deleted.');
    await saved();
    assert.equal(google.store['frostbite.zones']['chest-spare']._deleted, true);
    await undo('Undone.');
    await p.waitForSelector('.tape >> text=Spare bin');
    assert.equal(await p.evaluate(() => location.hash), '#chest-spare');
    await saved();
    assert.equal(google.store['frostbite.zones']['chest-spare']._deleted, undefined);
    // with no connection: Used it up, Undo, and nothing reaches the sheet when the connection comes back
    await p.goto(base + '#chest-basket');
    await p.waitForSelector('.row >> text=Chicken thighs × 3');
    const before = google.t;
    await phone.setOffline(true); down = true;
    await p.click('.row >> text=Pork shoulder');
    await p.click('dialog[open] >> text=Used it up');
    await p.waitForFunction(() => window.__frostbite.ledger.state === 'offline');
    // the status line is said when it goes wrong (not at every Saving and Saved), and when it's right again
    await p.waitForFunction(() => /^Offline — 2 waiting$/.test(document.querySelector('#said').textContent));   // the thing and its list entry
    await undo('Undone.');
    await p.waitForSelector('.row >> text=Pork shoulder');
    assert.equal(await p.evaluate(() => window.__frostbite.ledger.pending), 0, 'the undone press still waits to go');
    await phone.setOffline(false); down = false;
    await p.evaluate(() => window.__frostbite.ledger.sync(['freezers', 'zones', 'items']));
    await p.waitForFunction(() => document.querySelector('#said').textContent === 'Up to date');
    assert.deepEqual([google.t, item('a1')._deleted], [before, undefined], 'an undone press reached the sheet');
  } finally { await phone.close(); }
}

// Used it up, the last one: a tick box puts it on Larder's shopping list (an entry of Larder's shape, no item, which Home
// Assistant picks up by its words), remembered per name; not offered while one is left or another is in by that name.
// Connected, the entry goes to the ledger with this app's other writes.
async function shopChecks({ ctx, base, assert }) {
  const { DemoLedger } = await import(new URL('../js/kit/ledger.js', import.meta.url));
  const google = new DemoLedger({ 'frostbite.freezers': [{ id: 'chest', name: 'Chest freezer' }], 'frostbite.zones': [{ id: 'chest-basket', name: 'Top basket', freezer: 'chest' }],
    'frostbite.items': [{ id: 'a1', name: 'Pork shoulder', zone: 'chest-basket', qty: 1, added: '2026-05-01', cat: 'steak' },
      { id: 'a2', name: 'Chicken thighs', zone: 'chest-basket', qty: 1, added: '2026-06-01', cat: 'pieces' },
      { id: 'a3', name: 'chicken thighs ', zone: 'chest-basket', qty: 1, added: '2026-07-01', cat: 'pieces' },
      { id: 'a4', name: 'Salmon fillets', zone: 'chest-basket', qty: 2, added: '2026-10-10', cat: 'fattyfish' }] });
  const phone = await ctx.browser().newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  try {
    await phone.route('https://script.google.com/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(google.handle(JSON.parse(route.request().postData() || '{}'))) }));
    await phone.addInitScript(() => { try { localStorage.getItem('frostbite.ledger') || localStorage.setItem('frostbite.ledger',
      JSON.stringify({ url: 'https://script.google.com/macros/s/AKfyTEST/exec', key: 'k'.repeat(40) })); } catch {} });
    const p = await phone.newPage();
    await p.goto(base + '#chest-basket');
    await p.waitForSelector('.row >> text=Pork shoulder');
    const box = () => p.locator('dialog[open] label.shop input');
    // one left, two in, or another by the same name: no box
    for (const name of ['Salmon fillets × 2', 'Chicken thighs']) {
      await p.locator('.row', { hasText: name }).first().click();
      await p.getByRole('dialog').waitFor();
      assert.equal(await box().count(), 0, `"${name}" offered the shopping list with more of it in`);
      await p.click('dialog[open] >> text=Cancel');
    }
    // the last one: unticked the first time; ticked, Used it up puts it on Larder's list
    await p.click('.row >> text=Pork shoulder');
    assert.equal(await p.locator('dialog[open] label.shop').innerText(), 'Put it on the shopping list');
    assert.equal(await box().isChecked(), false);
    await box().check();
    await p.click('dialog[open] >> text=Used it up');
    await p.waitForSelector('.toast.show >> text=Gone, and on the shopping list. Home Assistant picks it up within five minutes.');
    await p.waitForFunction(() => /^(Up to date|Saved)$/.test(document.querySelector('#sync').textContent));
    const q = Object.values(google.store['larder.queue'] || {});
    assert.deepEqual(q.map(x => [x.text, x.why, x.from, x.synced, 'item' in x]), [['Pork shoulder', 'out', 'frostbite', false, false]]);
    assert.ok(q[0].at > 0 && /^f[a-z0-9]{6}$/.test(q[0].id));
    assert.equal(google.store['frostbite.items'].a1._deleted, true);
    // remembered for that name: the next pork shoulder's last one comes ticked; unticked, nothing goes and it's forgotten
    await p.evaluate(() => { window.__frostbite.ledger.put('items', { id: 'a5', name: 'pork shoulder', zone: 'chest-basket', qty: 1, added: '2026-11-01', cat: 'steak' }); window.__frostbite.render(); });
    await p.click('.row >> text=pork shoulder');
    assert.equal(await box().isChecked(), true, 'the tick wasn\'t remembered for the name');
    await box().uncheck();
    await p.click('dialog[open] >> text=Used it up');
    await p.waitForSelector('.toast.show >> text=Gone.');
    await p.waitForFunction(() => /^(Up to date|Saved)$/.test(document.querySelector('#sync').textContent));
    assert.equal(Object.values(google.store['larder.queue']).length, 1, 'unticked, it went on the list');
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('frostbite.shop'))), {});
    // the last chicken thighs, once the other is used up: offered
    await p.locator('.row', { hasText: 'Chicken thighs' }).first().click();
    await p.click('dialog[open] >> text=Used it up');
    await p.locator('.row', { hasText: 'hicken thighs' }).first().click();
    assert.equal(await box().count(), 1, 'the last chicken thighs had no box');
    await p.click('dialog[open] >> text=Cancel');
  } finally { await phone.close(); }
}

// Connected to an empty ledger, the first sticker tapped before any freezer: Make it a shelf asks for the freezer, then
// the shelf, and the shelf gets the sticker's id.
async function firstSticker({ ctx, base, assert }) {
  const { DemoLedger } = await import(new URL('../js/kit/ledger.js', import.meta.url));
  const google = new DemoLedger({});
  const phone = await ctx.browser().newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block' });
  try {
    await phone.route('https://script.google.com/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(google.handle(JSON.parse(route.request().postData() || '{}'))) }));
    await phone.addInitScript(() => { try { localStorage.getItem('frostbite.ledger') || localStorage.setItem('frostbite.ledger',
      JSON.stringify({ url: 'https://script.google.com/macros/s/AKfyTEST/exec', key: 'k'.repeat(40) })); } catch {} });
    const p = await phone.newPage();
    await p.goto(base + '#bin-a');
    await p.click('text=Make it a shelf');
    await p.waitForSelector('dialog[open] h2 >> text=New freezer');
    assert.match(await p.locator('dialog[open]').innerText(), /First the freezer this shelf is in\. The shelf comes next\./);
    await p.fill('#f-name', 'Garage chest freezer');
    await p.click('dialog[open] >> button[type=submit]');
    await p.waitForSelector('dialog[open] h2 >> text=New shelf or bin');
    assert.equal(await p.inputValue('#f-freezer'), 'garage-chest-freezer');
    await p.fill('#f-name', 'Top basket');
    await p.click('dialog[open] >> button[type=submit]');
    await p.waitForSelector('.tape >> text=Top basket');
    await p.waitForFunction(() => window.__frostbite.ledger.pending === 0);
    assert.equal(google.store['frostbite.zones']['bin-a'].freezer, 'garage-chest-freezer');
    assert.equal(google.store['frostbite.freezers']['garage-chest-freezer'].name, 'Garage chest freezer');
  } finally { await phone.close(); }
}

// A phone whose copy of the lists is from earlier, before the laptop made the shelf for sticker chest-top: Make it a
// shelf keeps the laptop's shelf, whether the list comes in while it catches up (1 s a list) or while the sheet is open.
async function stickerTaken({ ctx, base, assert }) {
  const { DemoLedger } = await import(new URL('../js/kit/ledger.js', import.meta.url));
  const top = { id: 'chest-top', name: 'Top basket', freezer: 'chest', order: 1 };
  for (const when of ['catching up', 'sheet open']) {
    const google = new DemoLedger({ 'frostbite.freezers': [{ id: 'chest', name: 'Chest freezer' }] });
    if (when === 'catching up') google.write('frostbite.zones', top);
    const phone = await ctx.browser().newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block' });
    const errors = [];
    phone.on('page', p => p.on('pageerror', e => errors.push(e.message)));
    try {
      await phone.route('https://script.google.com/**', async route => {
        const body = JSON.parse(route.request().postData() || '{}');
        if (body.op === 'list') await new Promise(r => setTimeout(r, 1000));
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify(google.handle(body)) });
      });
      await phone.addInitScript(() => { try { if (!localStorage.getItem('frostbite.ledger')) {
        localStorage.setItem('frostbite.ledger', JSON.stringify({ url: 'https://script.google.com/macros/s/AKfyTEST/exec', key: 'k'.repeat(40) }));
        localStorage.setItem('frostbite.m.freezers', JSON.stringify({ docs: { chest: { id: 'chest', name: 'Chest freezer', _updated: 1 } }, since: 0, listed: true }));
        for (const c of ['zones', 'items']) localStorage.setItem('frostbite.m.' + c, JSON.stringify({ docs: {}, since: 0, listed: true }));
      } } catch {} });
      const p = await phone.newPage();
      await p.goto(base + '#chest-top');
      if (when === 'sheet open') {   // the page has heard from the ledger; then the laptop makes the shelf
        await p.waitForFunction(() => window.__frostbite.ledger.listedAt > 0, null, { timeout: 15000 });
        google.write('frostbite.zones', top);
      }
      await p.click('text=Make it a shelf');
      await p.waitForSelector('dialog[open], .tape', { timeout: 15000 });
      if (when === 'sheet open') await p.evaluate(() => window.__frostbite.ledger.sync(['freezers', 'zones', 'items']));
      if (await p.locator('dialog[open]').count()) {
        await p.fill('#f-name', 'Typed');
        await p.click('dialog[open] >> button[type=submit]');
        if (when === 'sheet open') await p.waitForSelector(".toast.show >> text=There's already a shelf here: Top basket.");
      }
      await p.waitForSelector('.tape');
      await p.waitForFunction(() => window.__frostbite.ledger.pending === 0);
      const { _updated, ...now } = google.store['frostbite.zones']['chest-top'];
      assert.deepEqual(now, top, `${when}: Make it a shelf replaced the laptop's shelf`);
      assert.equal(await p.locator('.tape').textContent(), 'Top basket');
      assert.deepEqual(errors, [], 'errors on the phone');
    } finally { await phone.close(); }
  }
}

// On a shelf (the sample's, on 26 Nov 2026): a Frozen on day a year ahead, or a year typed as 26 (Chrome on a laptop
// keeps 0026), keeps the sheet open with what was typed and says why; Best within takes 1 or more, and an emptied one is
// the kind's usual.
async function dateChecks({ page, assert }) {
  const refused = async (why, what) => {
    await page.click('dialog[open] >> button[type=submit]');
    assert.equal(await page.locator('dialog[open]').count(), 1, `${what}: the sheet closed`);
    assert.equal(await page.locator('dialog[open] [name=added]').evaluate(e => e.validationMessage), why, what);
  };
  await page.click('text=Put something in');
  assert.equal(await page.getAttribute('#f-added', 'max'), '2026-11-26');
  await page.fill('#f-name', 'Pork chops');
  await page.fill('#f-added', '2027-11-20');
  await refused('That date is in the future.', 'a year ahead');
  await page.fill('#f-added', '0026-11-20');
  await refused('Check the year.', 'year 26');
  assert.equal(await page.inputValue('#f-name'), 'Pork chops', 'what was typed is kept');
  await page.fill('#f-added', '2026-11-20');
  await page.click('dialog[open] >> button[type=submit]');
  await page.waitForSelector('.row >> text=Pork chops');
  const chops = () => page.evaluate(() => window.__frostbite.ledger.docs('items').find(i => i.name === 'Pork chops'));
  assert.equal((await chops()).added, '2026-11-20');
  await page.click('.row >> text=Pork chops');
  await page.click('dialog >> text=Edit');
  await page.fill('#f-added', '2026-12-20');
  await refused('That date is in the future.', 'Edit, a month ahead');
  await page.fill('#f-added', '2026-11-19');
  await page.fill('#f-keep', '-2');
  await page.click('dialog[open] >> button[type=submit]');
  assert.equal(await page.locator('dialog[open]').count(), 1, 'Best within -2 was saved');
  await page.fill('#f-keep', '');
  await page.click('dialog[open] >> button[type=submit]');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  assert.deepEqual([(await chops()).added, (await chops()).keep], ['2026-11-19', null]);
  await page.evaluate(() => { const { ledger, render } = window.__frostbite; ledger.del('items', ledger.docs('items').find(i => i.name === 'Pork chops').id); render(); });
}

// After a long stock-take, 24 things are due: Eat these first shows six and says how many more, which open in place;
// and a one-month kind reads "1 month", not "1 months".
// An item whose kind was typed into the sheet by hand (or left out): Edit offers it as it is, and a Save keeps it.
async function oddKindChecks({ page, assert }) {
  await page.evaluate(() => { const { ledger } = window.__frostbite;
    ledger.put('items', { id: 'odd1', name: 'Mystery tub', zone: 'chest-bottom', qty: 1, added: '2026-11-01', cat: 'icecream' });
    ledger.put('items', { id: 'odd2', name: 'Unlabelled bag', zone: 'chest-bottom', qty: 1, added: '2026-11-01' });
    location.hash = '#chest-bottom'; });
  for (const [name, id, cat, label] of [['Mystery tub', 'odd1', 'icecream', 'icecream (as Anything else, 12 mo)'], ['Unlabelled bag', 'odd2', undefined, 'No kind given (as Anything else, 12 mo)']]) {
    await page.click(`.row >> text=${name}`);
    await page.click('dialog[open] >> text=Edit');
    await page.waitForSelector(`dialog[open] h2 >> text=Edit ${name}`);
    assert.deepEqual(await page.locator('dialog[open] #f-cat').evaluate(s => [s.value, s.selectedOptions[0].textContent]), [cat ?? '', label], `Edit shows another kind for ${name}`);
    await page.fill('dialog[open] [name=note]', 'Top of the pile');
    await page.click('dialog[open] button[type=submit]');
    await page.waitForFunction(id => window.__frostbite.ledger.doc('items', id).note === 'Top of the pile', id);
    assert.equal(await page.evaluate(id => window.__frostbite.ledger.doc('items', id).cat, id), cat ?? '', `a note saved on ${name} changed its kind`);
  }
  await page.evaluate(() => { const { ledger, render } = window.__frostbite; ledger.del('items', 'odd1'); ledger.del('items', 'odd2'); render(); });
}

async function moreDue({ page, assert }) {
  await page.evaluate(() => {
    const { ledger } = window.__frostbite;
    for (let i = 1; i <= 20; i++) ledger.put('items', { id: 'old' + i, name: `Old roast ${String(i).padStart(2, '0')}`, zone: 'chest-bottom', qty: 1, added: `2025-0${1 + i % 9}-01`, cat: 'steak' });
    ledger.put('items', { id: 'bacon', name: 'Bacon', zone: 'kitchen-door', qty: 1, added: '2026-11-20', cat: 'bacon' });
    location.hash = '';
  });
  await page.waitForSelector('.due');
  const due = await page.evaluate(() => window.__frostbite.ledger.docs('items').length);
  assert.equal(await page.locator('.due .row').count(), 6);
  assert.equal(await page.locator('.due .more button').textContent(), 'and 18 more due');
  await page.click('.due >> text=and 18 more due');
  assert.equal(await page.locator('.due .row').count(), 24, 'the rest opened in place');
  assert.equal(await page.locator('.due .more').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement === document.querySelectorAll('.due .row')[6]), true, 'focus on the first of the rest');
  assert.ok(due > 24);
  // a shelf opened from below the whole list, and Back: the list is still open and the page where it was
  await page.locator('a.row', { hasText: 'Bottom, left' }).scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  assert.ok(before > 300, `the shelf is at the top of the page (scrollY ${before})`);
  await page.click('a.row >> text=Bottom, left');
  await page.waitForSelector('.tape >> text=Bottom, left');
  await page.goBack();
  await page.waitForSelector('.due');
  await page.waitForTimeout(250);
  assert.equal(await page.locator('.due .row').count(), 24, 'Back closed the list of what\'s due');
  const after = await page.evaluate(() => scrollY);
  assert.ok(Math.abs(after - before) <= 2, `Back landed at scrollY ${after}, not ${before}`);
  await page.evaluate(() => { location.hash = '#kitchen-door'; });
  await page.click('.row >> text=Bacon');
  await page.waitForSelector('dialog >> text=Bacon: best within 1 month. 1 month to go.');
  await page.click('dialog >> text=Cancel');
  await page.evaluate(() => { const { ledger, render } = window.__frostbite; for (const i of ledger.docs('items')) if (/^old|^bacon$/.test(i.id)) ledger.del('items', i.id); render(); });
}

// A freezer's heading opens its sheet: Rename keeps its shelves under it; Delete waits until its shelves are empty, then
// takes them with it.
async function freezerChecks({ page, assert }) {
  await page.evaluate(() => { location.hash = ''; });
  await page.click('h2 .fz >> text=Chest freezer');
  await page.waitForSelector('dialog h2 >> text=Chest freezer');
  await page.fill('#f-name', 'Garage chest freezer');
  await page.click('dialog[open] >> button[type=submit]');
  await page.waitForSelector('h2 .fz >> text=Garage chest freezer');
  assert.equal(await page.locator('section', { has: page.locator('h2 .fz', { hasText: 'Garage chest freezer' }) }).locator('a.row').count(), 3, 'its shelves moved with it');
  assert.match(await page.locator('.due .row', { hasText: 'Chicken thighs' }).locator('.s').textContent(), /^Garage chest freezer · Top basket/);
  // shelves with food in them: not yet
  await page.click('h2 .fz >> text=Garage chest freezer');
  await page.click('dialog[open] >> text=Delete');
  await page.waitForSelector(".toast.show >> text=Move or use up what's in its shelves first.");
  assert.equal(await page.locator('h2 .fz', { hasText: 'Garage chest freezer' }).count(), 1);
  // a freezer typed wrong, with an empty shelf: both go
  await page.evaluate(() => { const { ledger, render } = window.__frostbite; ledger.put('freezers', { id: 'typo', name: 'Garage chset freezer' }); ledger.put('zones', { id: 'typo-top', name: 'Top', freezer: 'typo', order: 9 }); render(); });
  await page.click('h2 .fz >> text=Garage chset freezer');
  await page.click('dialog[open] >> text=Delete');
  await page.waitForSelector('dialog[open] >> text=Its shelf goes with it, and its sticker will open "not found".');
  await page.click('dialog[open] >> button[type=submit]');
  await page.waitForFunction(() => !document.querySelector('h2 .fz')?.textContent.includes('chset') && ![...document.querySelectorAll('h2 .fz')].some(b => b.textContent.includes('chset')));
  assert.deepEqual(await page.evaluate(() => [window.__frostbite.ledger.doc('freezers', 'typo'), window.__frostbite.ledger.doc('zones', 'typo-top')]), [null, null]);
}

// Do I have… (the sample, on 26 Nov 2026): every freezer's food by name or note, in Eat these first's order, each with
// its freezer and shelf; a phone's curly apostrophe finds a straight one; nothing found says so; a thing taken out from
// the answers leaves them as they were typed, and an emptied box shows the home page again.
async function searchChecks({ page, base, assert }) {
  await page.goto('about:blank');
  await page.goto(base + '?demo');
  await page.waitForSelector('h2 >> text=Eat these first');
  await page.evaluate(() => { const { ledger, render } = window.__frostbite;
    ledger.put('items', { id: 'lasagna', name: 'Mom’s lasagna', zone: 'kitchen-bin', qty: 1, added: '2026-11-10', cat: 'casserole', note: 'For the snow day' }); render(); });
  const rows = () => page.locator('.found .row').evaluateAll(rs => rs.map(r => [r.querySelector('.t').textContent, r.querySelector('.s').textContent, (r.querySelector('.chip') || r.querySelector('.meta'))?.textContent || '']));
  const search = page.locator('input.search');
  assert.equal(await search.getAttribute('placeholder'), 'Do I have…');
  assert.ok((await search.boundingBox()).y < (await page.locator('h2', { hasText: 'Eat these first' }).boundingBox()).y, 'the box isn\'t above Eat these first');
  await search.fill('chicken');
  assert.deepEqual(await rows(), [['Chicken thighs × 3', 'Chest freezer · Top basket · in for 10 mo · Chicken or turkey pieces', 'past best']]);
  assert.equal(await page.locator('.home').isHidden(), true, 'Eat these first and the freezers stay up under the answers');
  await search.fill('QUART');
  assert.deepEqual((await rows()).map(r => r[0]), ['Turkey chili × 2'], 'a note');
  await search.fill('p');
  assert.deepEqual((await rows()).map(r => r[0]), ['Pork shoulder', 'Frozen peas', 'Pizza dough × 2'], 'not in Eat these first\'s order');
  await search.fill("mom's snow");
  assert.deepEqual((await rows()).map(r => r[0]), ['Mom’s lasagna'], "a straight apostrophe finds a phone's curly one, and a word from the note");
  await search.fill('saffron');
  assert.equal(await page.locator('.found .empty').textContent(), 'No "saffron" in any freezer.');
  // one taken out from the answers: they stay, with one fewer
  await search.fill('chicken');
  await page.click('.found .row >> text=Chicken thighs');
  await page.click('dialog[open] >> text=Took one out');
  await page.waitForSelector('.found .row >> text=Chicken thighs × 2');
  assert.equal(await page.inputValue('input.search'), 'chicken');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the answers run off the side at 390 px');
  await search.fill('');
  assert.equal(await page.locator('.home').isVisible(), true);
  assert.equal(await page.locator('.found').isHidden(), true);
  assert.equal(await page.locator('.due .row').count(), 4);
}

// After a shop (the sample, on 26 Nov 2026): Add and another saves and opens the sheet again on the same shelf with the
// same day and a line saying what went in; Add (and Enter) closes it. A name used before is suggested under What with
// its kind, even once it's eaten, and goes in as the kind it was given by hand last time; a new name is still guessed.
async function basketChecks({ page, base, assert }) {
  await page.goto('about:blank');
  await page.goto(base + '?demo#kitchen-bin');
  await page.waitForSelector('.tape >> text=Bottom drawer');
  await page.click('text=Put something in');
  assert.deepEqual(await page.locator('dialog[open] .sheet-bar button').allTextContents(), ['Cancel', 'Add and another', 'Add']);
  await page.fill('#f-name', 'Venison sausage');
  await page.selectOption('#f-cat', 'steak');
  await page.fill('#f-added', '2026-11-21');
  await page.click('dialog[open] >> text=Add and another');
  await page.waitForSelector('dialog[open] .added >> text=Venison sausage added: steak, chop or roast, best within 12 months.');
  assert.equal(await page.locator('dialog[open]').count(), 1);
  assert.equal(await page.locator('dialog[open] h2').textContent(), 'Into Bottom drawer');
  assert.deepEqual([await page.inputValue('#f-name'), await page.inputValue('#f-qty'), await page.inputValue('#f-added'), await page.inputValue('#f-cat'), await page.inputValue('#f-note')],
    ['', '1', '2026-11-21', '', ''], 'the sheet opened again with the last thing in it, or without the day');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'f-name', 'the next name isn\'t ready to type');
  await page.fill('#f-name', 'Chicken salad');
  assert.equal(await page.locator('dialog[open] .guess').textContent(), "Guess: Mayo salads (don't freeze well), 1 mo");
  await page.click('dialog[open] >> text=Add and another');
  await page.waitForSelector('dialog[open] .added >> text=Chicken salad added: mayo salad, best within 1 month.');
  // a refused Add and another, then Enter: Add, and the sheet closes
  await page.fill('#f-name', 'Peas');
  await page.fill('#f-added', '2027-01-02');
  await page.click('dialog[open] >> text=Add and another');
  assert.equal(await page.locator('dialog[open] [name=added]').evaluate(e => e.validationMessage), 'That date is in the future.');
  await page.fill('#f-added', '2026-11-21');
  await page.press('#f-name', 'Enter');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  await page.waitForSelector('.toast.show >> text=Peas added: not on the chart, best within 12 months.');
  const mine = () => page.evaluate(() => window.__frostbite.ledger.docs('items').filter(i => /venison|chicken salad|^peas$/i.test(i.name)).map(i => [i.name, i.zone, i.added, i.cat]).sort());
  assert.deepEqual(await mine(), [['Chicken salad', 'kitchen-bin', '2026-11-21', 'mayosalad'], ['Peas', 'kitchen-bin', '2026-11-21', 'other'], ['Venison sausage', 'kitchen-bin', '2026-11-21', 'steak']]);
  // the venison sausage eaten: still suggested, with its kind, and in again as a steak, not the guess (sausage)
  await page.click('.row >> text=Venison sausage');
  await page.click('dialog[open] >> text=Used it up');
  await page.waitForSelector('.toast.show >> text=Gone.');
  await page.click('text=Put something in');
  assert.equal(await page.locator('#past-names option[value="Venison sausage"]').evaluate(o => o.label), 'Steaks, chops, roasts');
  assert.ok(await page.locator('#past-names option[value="Salmon fillets"]').count(), 'what\'s in the freezer now is suggested too');
  await page.fill('#f-name', 'venison  sausage');
  assert.equal(await page.locator('dialog[open] .guess').textContent(), 'Last time: Steaks, chops, roasts, 12 mo');
  await page.fill('#f-name', 'Venison sausage links');
  assert.equal(await page.locator('dialog[open] .guess').textContent(), 'Guess: Sausage, hot dogs, deli meat, 2 mo', 'another name');
  await page.fill('#f-name', 'venison sausage');
  await page.click('dialog[open] button[type=submit]');
  await page.waitForSelector('.toast.show >> text=venison sausage added: steak, chop or roast, best within 12 months.');
  // Cancel on a sheet opened again adds nothing more
  await page.click('text=Put something in');
  await page.fill('#f-name', 'Corn');
  await page.click('dialog[open] >> text=Add and another');
  await page.waitForSelector('dialog[open] .added >> text=Corn added');
  await page.click('dialog[open] >> text=Cancel');
  assert.deepEqual(await page.evaluate(() => window.__frostbite.ledger.docs('items').filter(i => /^corn$/i.test(i.name)).length), 1);
}

// A freezer to empty by a day (the sample, on 26 Nov 2026): Empty by in its sheet opens the home page with what's left
// and how fast to go, and Eat these first lists everything in it; a year typed as 27 is refused; cleared, all as before.
async function emptyByChecks({ page, base, assert }) {
  await page.goto('about:blank');
  await page.goto(base + '?demo');
  await page.waitForSelector('h2 >> text=Eat these first');
  assert.equal(await page.locator('.due .row').count(), 4);
  await page.click('h2 .fz >> text=Kitchen freezer');
  await page.waitForSelector('dialog[open] h2 >> text=Kitchen freezer');
  assert.equal(await page.locator('dialog[open] label[for=f-emptyBy]').textContent(), 'Empty by (optional)');
  await page.fill('#f-emptyBy', '0027-03-15');
  await page.click('dialog[open] button[type=submit]');
  assert.equal(await page.locator('dialog[open] [name=emptyBy]').evaluate(e => e.validationMessage), 'Check the year.');
  await page.fill('#f-emptyBy', '2027-03-15');
  await page.click('dialog[open] button[type=submit]');
  await page.waitForSelector('.empty-by');
  // 109 days (16 weeks) to Mar 15; the salmon (4), the peas and the pizza dough (2)
  const said = async () => (await page.locator('.empty-by').innerText()).replace(/\u00a0/g, ' ');
  assert.equal(await said(), 'Kitchen freezer: empty by Mar 15. 7 things left, 16 weeks: about 1 every 2 weeks.');
  assert.equal(await page.evaluate(() => window.__frostbite.ledger.doc('freezers', 'kitchen').emptyBy), '2027-03-15');
  assert.ok((await page.locator('.empty-by').boundingBox()).y < (await page.locator('input.search').boundingBox()).y, 'the home page doesn\'t open with it');
  assert.equal(await page.locator('.due .row').count(), 6);
  // what's under the six isn't all due now (the freezer's fresh food is listed too): "and 1 more", not "more due"
  assert.equal(await page.locator('.due .more button').textContent(), 'and 1 more');
  await page.click('.due .more button');
  assert.deepEqual(await page.locator('.due .row .t').allTextContents(),
    ['Turkey chili × 2', 'Chicken thighs × 3', 'Ground beef, 1 lb × 2', 'Pork shoulder', 'Salmon fillets × 4', 'Frozen peas', 'Pizza dough × 2'], 'the kitchen freezer\'s food isn\'t all in Eat these first');
  // one eaten: one fewer left
  await page.evaluate(() => { const { ledger, render } = window.__frostbite; ledger.del('items', 'i6'); render(); });
  assert.match(await said(), /^Kitchen freezer: empty by Mar 15\. 6 things left, 16 weeks: about 1 every 2 weeks\.$/);
  // cleared: the home page as it was
  await page.click('h2 .fz >> text=Kitchen freezer');
  assert.equal(await page.inputValue('#f-emptyBy'), '2027-03-15');
  await page.fill('#f-emptyBy', '');
  await page.click('dialog[open] button[type=submit]');
  await page.waitForFunction(() => !document.querySelector('.empty-by') && !document.querySelector('dialog[open]'));
  assert.equal(await page.locator('.due .row').count(), 4);
}

// A phone that listed a while ago: another device has since put something on the freezer's only shelf. The freezer's
// heading asks the ledger first, so Delete sees the food and won't take the shelf with it.
async function freezerCatchUp({ ctx, base, assert }) {
  const { DemoLedger } = await import(new URL('../js/kit/ledger.js', import.meta.url));
  const google = new DemoLedger({ 'frostbite.freezers': [{ id: 'chest', name: 'Chest freezer' }], 'frostbite.zones': [{ id: 'chest-top', name: 'Top basket', freezer: 'chest', order: 1 }] });
  const phone = await ctx.browser().newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  try {
    await phone.route('https://script.google.com/**', route => route.fulfill({ contentType: 'application/json', body: JSON.stringify(google.handle(JSON.parse(route.request().postData() || '{}'))) }));
    await phone.addInitScript(() => { try { localStorage.getItem('frostbite.ledger') || localStorage.setItem('frostbite.ledger',
      JSON.stringify({ url: 'https://script.google.com/macros/s/AKfyTEST/exec', key: 'k'.repeat(40) })); } catch {} });
    const p = await phone.newPage();
    await p.goto(base);
    await p.waitForSelector('a.row >> text=empty');
    google.handle({ op: 'put', app: 'frostbite', coll: 'items', id: 'k3m9pq', doc: { name: 'Beef stew', zone: 'chest-top', qty: 1, added: '2026-11-20', cat: 'soup' } });
    await p.evaluate(() => { window.__frostbite.ledger.listedAt = Date.now() - 60000; });   // the last list over 30 s ago
    await p.click('h2 .fz >> text=Chest freezer');
    await p.waitForSelector('dialog[open] h2 >> text=Chest freezer');
    await p.click('dialog[open] >> text=Delete');
    await p.waitForSelector(".toast.show >> text=Move or use up what's in its shelves first.", { timeout: 4000 });
    assert.equal(await p.locator('dialog[open]').count(), 0, 'Delete asked to take a shelf with food in it');
    assert.ok(google.store['frostbite.zones']['chest-top'] && !google.store['frostbite.zones']['chest-top']._deleted, 'the shelf with the stew went');
    // then another device empties the shelf and deletes the freezer: the heading says so, rather than opening the old
    // freezer's sheet over "No freezers yet", whose Save would bring it back with no shelves
    for (const [coll, id] of [['items', 'k3m9pq'], ['zones', 'chest-top'], ['freezers', 'chest']]) google.handle({ op: 'del', app: 'frostbite', coll, id });
    await p.evaluate(() => { window.__frostbite.ledger.listedAt = Date.now() - 60000; });
    await p.click('h2 .fz >> text=Chest freezer');
    await p.waitForSelector('.toast.show >> text=Chest freezer was deleted on another phone or laptop.', { timeout: 4000 });
    assert.equal(await p.locator('dialog[open]').count(), 0, 'the deleted freezer\'s sheet opened');
    assert.equal(google.store['frostbite.freezers'].chest._deleted, true, 'the deleted freezer came back');
    await p.waitForSelector('.empty >> text=No freezers yet');
  } finally { await phone.close(); }
}

// The laptop, connected while Google takes 3 s to answer its first list (a cold start), with the phone's freezer on the
// sheet: Add a freezer waits for the list, and a second 'Garage chest freezer' then gets an id of its own instead of
// replacing the phone's.
async function secondDevice({ ctx, base, assert }) {
  const { DemoLedger } = await import(new URL('../js/kit/ledger.js', import.meta.url));
  const chest = { id: 'garage-chest-freezer', name: 'Garage chest freezer', place: 'Garage, by the door' };
  const google = new DemoLedger({ 'frostbite.freezers': [chest] });
  const laptop = await ctx.browser().newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  const errors = [];
  laptop.on('page', p => p.on('pageerror', e => errors.push(e.message)));
  try {
    await laptop.route('https://script.google.com/**', async route => {
      const body = JSON.parse(route.request().postData() || '{}');
      if (body.op === 'list') await new Promise(r => setTimeout(r, 3000));
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify(google.handle(body)) });
    });
    await laptop.addInitScript(() => { try { localStorage.getItem('frostbite.ledger') || localStorage.setItem('frostbite.ledger',
      JSON.stringify({ url: 'https://script.google.com/macros/s/AKfyTEST/exec', key: 'k'.repeat(40) })); } catch {} });
    const p = await laptop.newPage();
    await p.goto(base);
    await p.waitForSelector('.empty >> text=Loading…');
    const add = p.locator('button', { hasText: 'Add a freezer' });
    assert.equal(await add.isDisabled(), true, 'Add a freezer offered before the ledger answered');
    await p.waitForSelector('h2 >> text=Garage chest freezer', { timeout: 10000 });
    assert.equal(await add.isDisabled(), false);
    await add.click();
    await p.fill('#f-name', 'Garage chest freezer');
    await p.click('dialog >> button[type=submit]');
    await p.waitForFunction(() => !/Saving/.test(document.querySelector('#sync').textContent) && window.__frostbite.ledger.docs('freezers').length === 2);
    const { _updated, ...was } = google.store['frostbite.freezers']['garage-chest-freezer'];
    assert.deepEqual(was, chest, "the phone's freezer was replaced");
    assert.equal(google.store['frostbite.freezers']['garage-chest-freezer-2'].name, 'Garage chest freezer');
    // a sheet opened, then the copy forgotten before Save (a new ledger in another tab, say): it isn't saved from
    // nothing, and the sheet stays open with what was typed, for a freezer and for a shelf
    for (const [button, coll, typed] of [['Add a freezer', 'freezers', 'Basement upright'], ['Add a shelf to Garage chest freezer', 'zones', 'Top basket']]) {
      await p.goto(base);
      await p.locator('button', { hasText: button }).first().click();
      await p.waitForSelector('dialog[open]');
      await p.evaluate(c => { const m = window.__frostbite.ledger.m(c); m.since = 0; m.listed = false; }, coll);
      await p.fill('#f-name', typed);
      await p.click('dialog >> button[type=submit]');
      await p.waitForSelector('dialog[open] .sheet-msg >> text=Still loading from the ledger. Try again in a moment.');
      assert.equal(await p.inputValue('dialog[open] #f-name'), typed, `${button}: the refused Save lost what was typed`);
      assert.equal(Object.values(google.store['frostbite.' + coll] || {}).some(d => d.name === typed), false, `${button}: saved before the ledger answered`);
    }
    assert.deepEqual(errors, [], 'errors on the laptop');
  } finally { await laptop.close(); }
}

// Connect links opened in a tab already on Frostbite, with two pretend ledgers (the kit's own DemoLedger behind two
// script.google.com addresses). Every request to Google is answered here; the route stays, refusing, afterwards.
async function connectChecks({ page, ctx, base, assert, problems }) {
  const from = problems.length;
  const { DemoLedger, connectLink } = await import(new URL('../js/kit/ledger.js', import.meta.url));
  const sheets = { TRIAL: new DemoLedger({ 'frostbite.freezers': [{ id: 'trial', name: 'Trial freezer' }] }),
    REAL: new DemoLedger({ 'frostbite.freezers': [{ id: 'chest', name: 'Garage chest freezer' }] }) };
  const exec = id => `https://script.google.com/macros/s/${id}/exec`;
  let up = true;
  await ctx.route('https://script.google.com/**', route => {
    const sheet = sheets[/\/s\/(\w+)\//.exec(route.request().url())?.[1]];
    if (!up || !sheet) return route.abort('internetdisconnected');
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(sheet.handle(JSON.parse(route.request().postData() || '{}'))) });
  });
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.goto('about:blank');
  await page.goto(base);
  await page.waitForSelector('text=Connect first');
  // pasted into the same tab: it connects, says so, and the key doesn't stay in the address
  await page.goto(connectLink(base, exec('TRIAL'), 'k'.repeat(40)));
  await page.waitForSelector('.toast.show >> text=Connected to your ledger.');
  assert.equal(new URL(page.url()).hash, '');
  await page.waitForSelector('h2 >> text=Trial freezer');
  // a change waiting for the trial ledger, then the real one: the trial's records and waiting change go
  up = false;
  await page.evaluate(() => window.__frostbite.ledger.put('freezers', { id: 'spare', name: 'Spare freezer' }));
  await page.waitForFunction(() => /1 waiting/.test(document.querySelector('#sync').textContent));
  up = true;
  await page.goto(connectLink(base, exec('REAL'), 'k'.repeat(40)));
  await page.waitForSelector('.toast.show >> text=Connected to your ledger. 1 change waiting for the old one was dropped.');
  await page.waitForSelector('h2 >> text=Garage chest freezer');
  assert.equal(await page.locator('text=Trial freezer').count(), 0);
  assert.equal(await page.evaluate(() => window.__frostbite.ledger.pending), 0);
  assert.equal(sheets.REAL.store['frostbite.freezers'].spare, undefined, 'the trial change never reaches the real ledger');
  // a link cut short
  await page.goto(base + '#connect=eyJ1IjoiaHR0cHM6');
  await page.waitForSelector(".toast.show >> text=That connect link didn't work. Press Connect in Switchboard again.");
  assert.equal(new URL(page.url()).hash, '');
  up = false;
  await page.evaluate(() => localStorage.clear());
  await page.goto(base);
  for (let i = problems.length - 1; i >= from; i--) if (/script\.google\.com|Failed to load resource: net::ERR_INTERNET_DISCONNECTED/.test(problems[i])) problems.splice(i, 1);
}

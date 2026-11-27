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
  await page.fill('#f-name', 'Shrimp, 2 lb');
  await page.click('dialog >> button[type=submit]');
  await page.waitForSelector('.row >> text=Shrimp, 2 lb');
  assert.equal(await page.evaluate(() => window.__frostbite.ledger.docs('items').find(i => i.name === 'Shrimp, 2 lb').cat), 'shrimp');
  // put in today reads that way (not "today in" or "today ago"); older things say how long they've been in
  assert.match(await page.locator('.row', { hasText: 'Shrimp, 2 lb' }).locator('.s').textContent(), /^frozen today · /);
  assert.match(await page.locator('.row', { hasText: 'Chicken thighs' }).locator('.s').textContent(), /^in for 10 mo · /);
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
  await connectChecks({ page, ctx, base, assert, problems });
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

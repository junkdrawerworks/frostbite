// Frostbite's own checks, run by test/e2e.mjs on a phone-sized page.
const fakeNfc = () => { window.__nfc = { writes: [] }; window.NDEFReader = class { async write(m) { window.__nfc.writes.push(m.records[0].data); } async scan() {} }; };
export async function appChecks({ page, base, assert }) {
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
  await page.click('.row >> text=Chicken thighs');
  await page.click('dialog >> text=Took one out');
  await page.waitForSelector('.row >> text=Chicken thighs × 2');
  await page.click('text=Write sticker');
  await page.waitForFunction(() => window.__nfc.writes[0] === 'https://tag.junkdrawer.works/f/chest-basket');
  await page.goto(base + '?demo#new-bin');
  await page.click('text=Make it a shelf');
  await page.fill('#f-name', 'Ice cream bin');
  await page.click('dialog >> button[type=submit]');
  await page.waitForSelector('.tape >> text=Ice cream bin');
  assert.equal(await page.evaluate(() => !!window.__frostbite.ledger.doc('zones', 'new-bin')), true);
}

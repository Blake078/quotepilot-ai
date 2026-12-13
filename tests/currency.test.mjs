// Browser tests. Runs when Playwright is available and is skipped otherwise.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* not installed */ }

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

async function withApp(run) {
  const server = http.createServer(async (req, res) => {
    const name = req.url === '/' ? 'index.html' : req.url.slice(1);
    try {
      const body = await readFile(new URL(`../public/${name}`, import.meta.url));
      res.writeHead(200, { 'content-type': types[name.slice(name.lastIndexOf('.'))] });
      res.end(body);
    } catch { res.writeHead(404).end(); }
  }).listen(0);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/^https:/, (route) => route.abort());
    await page.route('**/api/extract-enquiry', (route) => route.fulfill({ json: {
      missingInformation: [],
      items: [
        { description: 'Terminals', quantity: 3, specifications: '', productId: 'p5', missing: [] }, // USD 390
        { description: 'Printers', quantity: 2, specifications: '', productId: 'p7', missing: [] }, // ZAR 2400
        { description: 'Cabling', quantity: 1, specifications: '', productId: null, missing: [] }
      ]
    } }));
    const base = `http://localhost:${server.address().port}/`;
    const row = (n) => page.locator('#lines .line-item').nth(n);
    const app = {
      page, base, row,
      prices: () => page.$$eval('#lines .f-price', (els) => els.map((e) => e.value)),
      currency: (code) => page.selectOption('#modal [name=currency]', code),
      quotes: () => page.evaluate(() => JSON.parse(localStorage.getItem('quotepilot.v1')).quotes),
      async aiDraft() {
        await page.goto(`${base}#/ai`);
        await page.fill('#ai-input', 'Please quote for terminals and printers');
        await page.click('[data-form=enquiry] button[type=submit]');
        await page.click('[data-action=ai-draft]');
      }
    };
    await run(app);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
  }
}

const browserTest = (name, run) => test(name, { skip: !chromium }, () => withApp(run));

browserTest('changing currency in an AI draft never carries an amount across', async ({ page, row, prices, currency, aiDraft }) => {
  await aiDraft();
  assert.deepEqual(await prices(), ['390', '', '']);
  await row(2).locator('.f-price').fill('75');
  await page.selectOption('#modal [name=discountType]', 'amount');
  await page.fill('#modal [name=discount]', '50');

  await currency('ZAR');
  assert.deepEqual(await prices(), ['', '2400', '']);
  assert.equal(await page.inputValue('#modal [name=discount]'), '0');
  assert.match(await page.textContent('#modal .totals'), /incomplete/);
  assert.match(await row(0).textContent(), /in USD, not ZAR/);

  await currency('EUR');
  assert.deepEqual(await prices(), ['', '', '']);
  await currency('USD');
  assert.deepEqual(await prices(), ['390', '', '75']);
  assert.equal(await page.inputValue('#modal [name=discount]'), '50');
});

browserTest('a retyped line never takes the old product’s price (custom installation labour)', async ({ row, currency, aiDraft }) => {
  await aiDraft();
  await row(0).locator('.f-desc').fill('Custom installation labour');
  assert.equal(await row(0).getAttribute('data-product'), null);
  assert.match(await row(0).textContent(), /Description changed: check this price/);
  await row(0).locator('.f-price').fill('20');
  await currency('ZAR');
  assert.equal(await row(0).locator('.f-price').inputValue(), '');
  await currency('USD');
  assert.equal(await row(0).locator('.f-price').inputValue(), '20');
});

browserTest('a manually typed price survives a currency round trip', async ({ row, currency, aiDraft }) => {
  await aiDraft();
  await row(0).locator('.f-price').fill('350');
  await currency('ZAR');
  await row(0).locator('.f-price').fill('6000');
  await currency('USD');
  assert.equal(await row(0).locator('.f-price').inputValue(), '350');
  await currency('ZAR');
  assert.equal(await row(0).locator('.f-price').inputValue(), '6000');
});

browserTest('a line added from the catalogue is unlinked when retyped', async ({ page, base, row, currency }) => {
  await page.goto(`${base}#/quotations`);
  await page.click('[data-action=new-quote]');
  await page.selectOption('#catalogue', 'p5');
  assert.equal(await row(0).getAttribute('data-product'), 'p5');
  await row(0).locator('.f-desc').fill('Custom installation labour');
  assert.equal(await row(0).getAttribute('data-product'), null);
  await currency('ZAR');
  assert.equal(await row(0).locator('.f-price').inputValue(), '');
});

browserTest('editing a saved ZAR quotation never turns its amounts into USD', async ({ page, base, row, prices, currency, quotes }) => {
  await page.goto(`${base}#/quotations`);
  await page.click('[data-action=new-quote]');
  await currency('ZAR');
  await page.fill('#lines .f-desc', 'Custom installation labour');
  await page.fill('#lines .f-qty', '3');
  await page.fill('#lines .f-price', '100');
  await page.click('#modal button[type=submit]');
  const saved = (await quotes())[0];
  assert.deepEqual(saved.items, [{ desc: 'Custom installation labour', qty: 3, price: 100 }]);

  const openEditor = async () => {
    await page.goto(`${base}#/quotations`);
    await page.click(`#view [data-action=view-quote][data-id="${saved.id}"]`);
    await page.click('#modal [data-action=edit-quote]');
  };
  await openEditor();
  await currency('USD');
  assert.deepEqual(await prices(), ['']);
  await page.click('#modal button[type=submit]'); // blocked: price missing
  await page.click('[data-action=preview-draft]');
  assert.match(await page.textContent('#modal .form-error'), /missing prices/);
  assert.deepEqual((await quotes())[0], saved);

  await currency('ZAR');
  assert.deepEqual(await prices(), ['100']);
  await currency('USD');
  await row(0).locator('.f-price').fill('6');
  await page.click('#modal button[type=submit]');
  const updated = (await quotes())[0];
  assert.equal(updated.currency, 'USD');
  assert.deepEqual(updated.items, [{ desc: 'Custom installation labour', qty: 3, price: 6 }]);
  assert.deepEqual(Object.keys(updated), Object.keys(saved));
});

const openProducts = async (page, base) => { await page.goto(`${base}#/products`); };
const amount = (page) => page.inputValue('#modal [name=discount]');
const type = (page, value) => page.selectOption('#modal [name=discountType]', value);

browserTest('a fixed discount never reappears in another currency after switching types', async ({ page, base, row, currency }) => {
  await page.goto(`${base}#/quotations`);
  await page.click('[data-action=new-quote]');
  await row(0).locator('.f-desc').fill('Work');
  await row(0).locator('.f-price').fill('1000');
  await type(page, 'amount');
  await page.fill('#modal [name=discount]', '50');
  await type(page, 'percent');
  await currency('ZAR');
  await type(page, 'amount');
  assert.equal(await amount(page), '0');

  await page.fill('#modal [name=discount]', '900');
  await type(page, 'percent');
  await page.fill('#modal [name=discount]', '10');
  for (let i = 0; i < 3; i++) {
    await currency('USD');
    assert.equal(await amount(page), '10');
    await type(page, 'amount');
    assert.equal(await amount(page), '50');
    await currency('ZAR');
    assert.equal(await amount(page), '900');
    await type(page, 'percent');
    assert.equal(await amount(page), '10');
  }
});

browserTest('a saved discounted quotation keeps its discount and totals safe while editing', async ({ page, base, row, currency, quotes }) => {
  await page.goto(`${base}#/quotations`);
  await page.click('[data-action=new-quote]');
  await row(0).locator('.f-desc').fill('Work');
  await row(0).locator('.f-price').fill('1000');
  await type(page, 'amount');
  await page.fill('#modal [name=discount]', '50');
  await page.click('#modal button[type=submit]');
  const saved = (await quotes())[0];
  assert.equal(saved.discount, 50);

  await page.click(`#view [data-action=view-quote][data-id="${saved.id}"]`);
  await page.click('#modal [data-action=edit-quote]');
  await type(page, 'percent');
  assert.equal(await amount(page), '0');
  await currency('ZAR');
  await type(page, 'amount');
  assert.equal(await amount(page), '0');
  await row(0).locator('.f-price').fill('18000');
  assert.doesNotMatch(await page.textContent('#modal .totals'), /Discount/);
  assert.match(await page.textContent('#modal .totals'), /18[\s,]?000/);

  await currency('USD');
  assert.equal(await amount(page), '50');
  assert.equal(await row(0).locator('.f-price').inputValue(), '1000');
  await page.click('#modal button[type=submit]');
  assert.deepEqual((await quotes())[0], saved);
});

browserTest('a catalogue price is never relabelled as another currency', async ({ page, base, row, currency }) => {
  const price = () => page.inputValue('#modal [name=price]');
  const product = () => page.evaluate(() => JSON.parse(localStorage.getItem('quotepilot.v1')).products.find((p) => p.name === 'Probe item'));
  await openProducts(page, base);
  await page.click('[data-action=new-product]');
  await page.fill('#modal [name=name]', 'Probe item');
  await currency('USD');
  await page.fill('#modal [name=price]', '850');
  await page.click('#modal button[type=submit]');
  const { id } = await product();

  // Selecting it on a quotation and changing that quotation's currency
  await page.goto(`${base}#/quotations`);
  await page.click('[data-action=new-quote]');
  await page.selectOption('#catalogue', id);
  assert.equal(await row(0).locator('.f-price').inputValue(), '850');
  await currency('ZAR');
  assert.equal(await row(0).locator('.f-price').inputValue(), '');
  await page.click('#modal [data-action=close-modal]');

  // Editing the product itself
  await openProducts(page, base);
  await page.click(`#view [data-action=edit-product][data-id="${id}"]`);
  await currency('ZAR');
  assert.equal(await price(), '');
  await page.click('#modal button[type=submit]'); // blocked: price missing
  assert.equal((await product()).currency, 'USD');
  await page.fill('#modal [name=price]', '15000');
  for (let i = 0; i < 3; i++) {
    await currency('USD');
    assert.equal(await price(), '850');
    await currency('ZAR');
    assert.equal(await price(), '15000');
  }
  await page.click('#modal button[type=submit]');
  assert.deepEqual([(await product()).price, (await product()).currency], [15000, 'ZAR']);
});

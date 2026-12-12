// Browser test. Runs when Playwright is available and is skipped otherwise.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* not installed */ }

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

test('changing currency in an AI draft never keeps the old amounts', { skip: !chromium }, async () => {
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
    await page.route(/^https:/, (route) => route.abort());
    await page.route('**/api/extract-enquiry', (route) => route.fulfill({ json: {
      missingInformation: [],
      items: [
        { description: 'Terminals', quantity: 3, specifications: '', productId: 'p5', missing: [] }, // USD
        { description: 'Printers', quantity: 2, specifications: '', productId: 'p7', missing: [] }, // ZAR
        { description: 'Cabling', quantity: 1, specifications: '', productId: null, missing: [] }
      ]
    } }));
    await page.goto(`http://localhost:${server.address().port}/#/ai`);
    await page.fill('#ai-input', 'Please quote for terminals and printers');
    await page.click('[data-form=enquiry] button[type=submit]');
    await page.click('[data-action=ai-draft]');
    const prices = () => page.$$eval('#lines .f-price', (els) => els.map((e) => e.value));
    const currency = (code) => page.selectOption('#modal [name=currency]', code);
    assert.deepEqual(await prices(), ['390', '', '']);

    await page.locator('#lines .f-price').nth(2).fill('75');
    await page.selectOption('#modal [name=discountType]', 'amount');
    await page.fill('#modal [name=discount]', '50');
    await currency('ZAR');
    assert.deepEqual(await prices(), ['', '2400', '']);
    assert.equal(await page.inputValue('#modal [name=discount]'), '0');
    assert.match(await page.textContent('#modal .totals'), /incomplete/);
    assert.match(await page.locator('#lines .line-item').first().textContent(), /in USD, not ZAR/);

    await currency('EUR');
    assert.deepEqual(await prices(), ['', '', '']);
    await currency('USD');
    assert.deepEqual(await prices(), ['390', '', '']);

    // Manual quotations keep the existing behaviour
    await page.click('#modal [data-action=close-modal]');
    await page.click('[data-form=enquiry] [data-action=new-quote]');
    await page.fill('#lines .f-price', '10');
    await currency('ZAR');
    assert.deepEqual(await prices(), ['10']);
  } finally {
    await browser.close();
    server.close();
  }
});

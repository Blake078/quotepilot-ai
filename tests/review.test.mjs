// Browser test for the review screen and draft editor. Skipped if Playwright is unavailable.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

let chromium = null;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { /* not installed */ }

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const hostile = 'Need <img src=x onerror="window.hacked=1"> desks.';

test('the customer’s wording and quantity warnings are shown without affecting saved data', { skip: !chromium }, async () => {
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
    const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
    await page.route(/^https:/, (route) => route.abort());
    const item = (description, quantity, quantityUnclear, sourceText) => ({ description, quantity, quantityUnclear, sourceText, specifications: '', productId: null, missing: [] });
    await page.route('**/api/extract-enquiry', (route) => route.fulfill({ json: { missingInformation: [], items: [
      item('Laptops', null, true, 'We need Windows 11 laptops.'),
      item('Chairs', null, false, 'Also some chairs.'),
      item('Desks', 3, false, hostile)
    ] } }));
    await page.goto(`http://localhost:${server.address().port}/#/ai`);
    await page.fill('#ai-input', 'We need Windows 11 laptops. Also some chairs.');
    await page.click('[data-form=enquiry] button[type=submit]');
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

    const review = await page.locator('.ai-items > li').allTextContents();
    assert.match(review[0], /From your message: “We need Windows 11 laptops\.”/);
    assert.match(review[0], /Check the quantity/);
    assert.doesNotMatch(review[0], /Quantity not stated/);
    assert.match(review[1], /Quantity not stated/);
    assert.ok(review[2].includes(hostile));
    assert.equal(await overflow(), 0);

    await page.click('[data-action=ai-draft]');
    const rows = page.locator('#lines .line-item');
    assert.match(await rows.nth(0).textContent(), /We need Windows 11 laptops/);
    assert.equal(await rows.nth(0).locator('.f-qty').inputValue(), '');
    await page.selectOption('#modal [name=currency]', 'ZAR'); // the wording survives a currency change
    assert.match(await rows.nth(0).textContent(), /We need Windows 11 laptops/);
    assert.equal(await overflow(), 0);
    assert.equal(await page.evaluate(() => window.hacked), undefined);

    await page.selectOption('#modal [name=customerId]', 'c1');
    for (let n = 0; n < 3; n++) {
      await rows.nth(n).locator('.f-qty').fill('2');
      await rows.nth(n).locator('.f-price').fill('10');
    }
    await page.click('#modal button[type=submit]');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('quotepilot.v1')).quotes[0]);
    assert.deepEqual(saved.items.map(Object.keys), Array(3).fill(['desc', 'qty', 'price']));
  } finally {
    await browser.close();
    server.close();
  }
});

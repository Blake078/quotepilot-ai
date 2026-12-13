import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../netlify/functions/extract-enquiry.mjs';
import { quoteSupports, validate, buildRequest } from '../netlify/lib/extract.mjs';
import { fakeStore } from './fake-store.mjs';

const catalogue = [{ id: 'p5', name: 'Point-of-sale terminal', unit: 'unit', type: 'Product', price: 390 }];
const enquiry = 'Please quote for 3 point-of-sale terminals and a few printers.';
const answer = {
  items: [
    { description: 'POS terminal', quantity: 3, quantity_quote: '3 point-of-sale terminals', specifications: null, product_id: 'p5', missing: [] },
    { description: 'Printers', quantity: 4, quantity_quote: 'a few printers', specifications: null, product_id: 'made-up', missing: ['Model'] }
  ],
  missing_information: ['Delivery date']
};

function setup({ store = fakeStore(), env = { ANTHROPIC_API_KEY: 'test' }, message } = {}) {
  const calls = [];
  const handler = createHandler({
    openStore: () => store,
    env,
    createClient: () => ({ messages: { create: async (request) => {
      calls.push(request);
      if (message instanceof Error) throw message;
      return message || { stop_reason: 'tool_use', content: [{ type: 'tool_use', input: answer }] };
    } } })
  });
  const send = (body = { enquiry, catalogue }, headers = {}, ip = '1.2.3.4') => handler(
    new Request('https://site.test/api/extract-enquiry', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }),
    { ip, deploy: { context: 'deploy-preview' } });
  return { send, calls, store };
}

test('valid request returns checked items and never sends prices', async () => {
  const { send, calls } = setup();
  const data = await (await send()).json();
  assert.deepEqual(data.items.map((i) => [i.quantity, i.productId]), [[3, 'p5'], [null, null]]);
  assert.ok(!JSON.stringify(calls[0]).includes('390'));
  assert.equal(calls[0].model, 'claude-haiku-5-5');
});

test('storage failure rejects without calling AI', async () => {
  const { send, calls } = setup({ store: { set: async () => { throw new Error('down'); } } });
  assert.equal((await send()).status, 503);
  assert.equal(calls.length, 0);
});

test('6th request is refused without calling AI', async () => {
  const { send, calls } = setup();
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await send()).status);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 429]);
  assert.equal(calls.length, 5);
});

test('bad input, foreign origin and disabled AI use no allowance', async () => {
  for (const [options, body, headers, status] of [
    [{}, 'not json', {}, 400],
    [{}, { enquiry: 'x'.repeat(3001), catalogue }, {}, 400],
    [{}, undefined, { origin: 'https://evil.test' }, 403],
    [{ env: {} }, undefined, {}, 503],
    [{ env: { ANTHROPIC_API_KEY: 'k', AI_DISABLED: 'true' } }, undefined, {}, 503]
  ]) {
    const { send, calls, store } = setup(options);
    assert.equal((await send(body, headers)).status, status);
    assert.equal(calls.length + store.data.size, 0);
  }
});

test('AI errors and refusals give a manual fallback message', async () => {
  for (const [message, status] of [[new Error('boom'), 502], [{ stop_reason: 'refusal', content: [] }, 422], [{ stop_reason: 'max_tokens', content: [] }, 422], [{ stop_reason: 'end_turn', content: [] }, 502]]) {
    assert.equal((await setup({ message }).send()).status, status);
  }
});

test('quantities must really be in the quoted words', () => {
  for (const [q, n] of [['3 terminals', 3], ['three terminals', 3], ['twenty five chairs', 25], ['a dozen mugs', 12], ['two dozen', 24], ['a website', 1], ['1,500 flyers', 1500], ['5x printers', 5]]) assert.ok(quoteSupports(q, n), q);
  for (const [q, n] of [['15 chairs', 5], ['a few printers', 1], ['a couple of days', 2], ['24-port switch', 24], ['500GB drive', 500], ['some printers', 4]]) assert.ok(!quoteSupports(q, n), q);
});

test('a quote that is not in the enquiry is rejected', () => {
  const out = validate({ items: [{ description: 'x', quantity: 9, quantity_quote: '9 units' }], missing_information: [] }, enquiry, catalogue);
  assert.equal(out.items[0].quantity, null);
});

test('the request schema has no price or total field', () => {
  assert.ok(!/"(price|total|amount|cost)"/i.test(JSON.stringify(buildRequest(enquiry, []).tools)));
});

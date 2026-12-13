import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../netlify/functions/extract-enquiry.mjs';
import { fakeStore } from './fake-store.mjs';

const enquiry = 'Please quote for a website.';

async function send(body) {
  const store = fakeStore();
  let aiCalls = 0;
  const handler = createHandler({
    openStore: () => store,
    env: { ANTHROPIC_API_KEY: 'test' },
    createClient: () => ({ messages: { create: async () => { aiCalls++; return { stop_reason: 'tool_use', content: [{ type: 'tool_use', input: { items: [], missing_information: [] } }] }; } } })
  });
  const response = await handler(new Request('https://site.test/api/extract-enquiry', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
  }), { ip: '1.1.1.1' });
  return { status: response.status, body: await response.json(), aiCalls, slots: store.data.size };
}

test('malformed catalogues get a clean 400 and use no allowance', async () => {
  const bad = [
    undefined, null, 'x', {}, [null], [1], ['a'], [[]], [{}], [{ id: 1, name: 'a' }], [{ id: 'a' }],
    [{ id: 'a', name: 'b', unit: { toString: 1, valueOf: 1 } }], [{ id: 'a', name: 'b', type: 5 }],
    [{ id: 'a', name: { toString: 1 } }]
  ];
  for (const catalogue of bad) {
    const result = await send({ enquiry, catalogue });
    assert.equal(result.status, 400, JSON.stringify(catalogue));
    assert.match(result.body.message, /catalogue/);
    assert.equal(result.aiCalls + result.slots, 0);
  }
});

test('valid and empty catalogues still work', async () => {
  for (const catalogue of [[], [{ id: 'a', name: 'Website' }], [{ id: 'a', name: 'Website', unit: 'project', type: 'Service' }]]) {
    assert.equal((await send({ enquiry, catalogue })).status, 200);
  }
});

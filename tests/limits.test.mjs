import test from 'node:test';
import assert from 'node:assert/strict';
import { claim, limitsFor, LIMITS } from '../netlify/lib/limits.mjs';
import { fakeStore } from './fake-store.mjs';

const at = (day) => new Date(`${day}T10:00:00Z`);
const burst = async (store, limits, count, ip, now = at('2026-12-13')) =>
  Promise.all(Array.from({ length: count }, (_, i) => claim(store, limits, { ip: ip(i), now })));
const allowed = (results) => results.filter((r) => r.ok).length;

test('one visitor gets 5 of 50 simultaneous requests', async () => {
  const store = fakeStore();
  assert.equal(allowed(await burst(store, LIMITS.production, 50, () => '1.1.1.1')), 5);
  // and that visitor's retries do not consume shared slots
  assert.equal([...store.data.keys()].filter((k) => k.includes('/shared/')).length, 5);
});

test('production allows 20 a day across 60 simultaneous visitors', async () => {
  assert.equal(allowed(await burst(fakeStore(), LIMITS.production, 60, (i) => `ip${i}`)), 20);
});

test('preview allows 10 a day and 40 in total', async () => {
  const store = fakeStore();
  let sum = 0;
  for (let d = 13; d <= 19; d++) {
    const ok = allowed(await burst(store, LIMITS.preview, 30, (i) => `ip${i}`, at(`2026-12-${d}`)));
    assert.ok(ok <= 10);
    sum += ok;
  }
  assert.equal(sum, 40);
});

test('only exact "production" gets production limits', () => {
  assert.equal(limitsFor('production'), LIMITS.production);
  for (const c of ['deploy-preview', 'branch-deploy', 'dev', undefined]) assert.equal(limitsFor(c), LIMITS.preview);
  assert.notEqual(LIMITS.production.store, LIMITS.preview.store);
});

test('old day records are removed, today and totals are kept, limits reset', async () => {
  const store = fakeStore();
  await burst(store, LIMITS.preview, 3, () => 'a', at('2026-12-13'));
  await claim(store, LIMITS.preview, { ip: 'a', now: at('2026-12-14') });
  const keys = [...store.data.keys()];
  assert.ok(!keys.some((k) => k.startsWith('day/2026-12-13')));
  assert.ok(keys.some((k) => k.startsWith('day/2026-12-14')));
  assert.equal(keys.filter((k) => k.startsWith('total/')).length, 4);
});

test('no raw IP address is stored', async () => {
  const store = fakeStore();
  await claim(store, LIMITS.production, { ip: '203.0.113.9', now: at('2026-12-13') });
  assert.ok(![...store.data.entries()].some((e) => e.join(' ').includes('203.0.113.9')));
});

test('unclear or failing storage throws', async () => {
  const unclear = { ...fakeStore(), set: async () => ({}) };
  const broken = { ...fakeStore(), set: async () => { throw new Error('down'); } };
  await assert.rejects(claim(unclear, LIMITS.production, { ip: 'a' }));
  await assert.rejects(claim(broken, LIMITS.production, { ip: 'a' }));
});

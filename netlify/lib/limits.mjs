// Usage limits as "slots": each allowed analysis is its own blob, created with onlyIfNew.
// Nothing is ever read, changed and written back, so there is no counter to race on.
import { createHash, randomUUID } from 'node:crypto';

export const LIMITS = {
  production: { store: 'quotepilot-slots-production', visitorPerDay: 5, perDay: 20, total: null },
  preview: { store: 'quotepilot-slots-preview', visitorPerDay: 5, perDay: 10, total: 40 }
};

// Anything not positively identified as production gets the stricter preview limits
export const limitsFor = (deployContext) => (deployContext === 'production' ? LIMITS.production : LIMITS.preview);

async function create(store, key, value) {
  const result = await store.set(key, value, { onlyIfNew: true });
  // Fail closed if the storage layer does not say clearly whether the write happened
  if (typeof result?.modified !== 'boolean') throw new Error('Unclear storage response');
  return result.modified;
}

async function claimSlot(store, prefix, size) {
  for (let n = 1; n <= size; n++) {
    if (await create(store, `${prefix}${n}`, new Date().toISOString())) return true;
  }
  return false;
}

// Removes slot records from earlier days. Keys look like day/2026-12-12/...
export async function cleanup(store, today) {
  const { blobs } = await store.list({ prefix: 'day/' });
  const old = blobs.filter(({ key }) => key.split('/')[1] < today);
  await Promise.all(old.map(({ key }) => store.delete(key)));
  return old.length;
}

/**
 * Claims one analysis for this visitor. Returns { ok: true } or { ok: false, scope }.
 * Throws if storage fails, in which case the caller must not call the AI.
 */
export async function claim(store, limits, { ip, now = new Date() }) {
  const day = now.toISOString().slice(0, 10); // UTC
  const prefix = `day/${day}/`;

  // A random per-day salt means stored visitor IDs cannot be linked across days.
  // Whoever creates it is the day's first request and also clears out old records.
  const saltKey = `${prefix}salt`;
  if (await create(store, saltKey, randomUUID())) {
    try { await cleanup(store, day); } catch (error) { console.warn('Slot cleanup failed', error.message); }
  }
  const salt = await store.get(saltKey);
  if (!salt) throw new Error('Missing salt');
  const visitor = createHash('sha256').update(`${salt}:${ip || 'unknown'}`).digest('hex').slice(0, 24);

  // Visitor first, so one person retrying cannot use up shared slots
  if (!(await claimSlot(store, `${prefix}visitor/${visitor}/`, limits.visitorPerDay))) return { ok: false, scope: 'visitor' };
  if (!(await claimSlot(store, `${prefix}shared/`, limits.perDay))) return { ok: false, scope: 'day' };
  if (limits.total && !(await claimSlot(store, 'total/', limits.total))) return { ok: false, scope: 'total' };
  return { ok: true };
}

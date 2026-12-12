// In-memory stand-in whose onlyIfNew is atomic, with random delays to interleave requests
const pause = () => new Promise((r) => setTimeout(r, Math.random() * 4));

export function fakeStore() {
  const data = new Map();
  return {
    data,
    async set(key, value, { onlyIfNew } = {}) {
      await pause();
      if (onlyIfNew && data.has(key)) return { modified: false };
      data.set(key, value);
      return { modified: true };
    },
    async get(key) { await pause(); return data.get(key) ?? null; },
    async list({ prefix = '' } = {}) { await pause(); return { blobs: [...data.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
    async delete(key) { await pause(); data.delete(key); }
  };
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const g = globalThis as unknown as {
  __tadrikMemCache?: Map<string, CacheEntry<unknown>>;
  __tadrikInflight?: Map<string, Promise<unknown>>;
};

if (!g.__tadrikMemCache) g.__tadrikMemCache = new Map();
if (!g.__tadrikInflight) g.__tadrikInflight = new Map();

const store = g.__tadrikMemCache;
const inflight = g.__tadrikInflight;

export async function getOrSetCached<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value as T;
  }

  const running = inflight.get(key);
  if (running) {
    return running as Promise<T>;
  }

  const p = loader()
    .then((val) => {
      store.set(key, { value: val, expiresAt: Date.now() + ttlMs });
      inflight.delete(key);
      return val;
    })
    .catch((err) => {
      inflight.delete(key);
      throw err;
    });

  inflight.set(key, p);
  return p;
}

export function invalidateCacheByPrefix(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}

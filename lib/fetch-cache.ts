type CacheEntry<T> = { data: T; expiresAt: number };

const store = new Map<string, CacheEntry<unknown>>();

/**
 * Fetch with in-memory TTL cache.
 * Public data (doctors, slots, kinds) is cached client-side to avoid
 * redundant API calls during navigation within the same session.
 */
export async function cachedFetch<T>(
  url: string,
  options: RequestInit & { ttl?: number } = {},
): Promise<T> {
  const { ttl = 60_000, ...fetchOptions } = options;

  // Only cache GET requests (no body, no mutation methods)
  const method = (fetchOptions.method ?? 'GET').toUpperCase();
  if (method !== 'GET') {
    const res = await fetch(url, fetchOptions);
    if (!res.ok) throw new Error(`${res.status}`);
    return res.json() as Promise<T>;
  }

  const cached = store.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data as T;
  }

  const res = await fetch(url, { ...fetchOptions, cache: 'no-store' });
  if (!res.ok) throw new Error(`${res.status}`);
  const data = await res.json() as T;
  store.set(url, { data, expiresAt: Date.now() + ttl });
  return data;
}

/** Invalide manuellement une URL du cache (ex: après une mutation) */
export function invalidateCache(urlPrefix: string) {
  for (const key of store.keys()) {
    if (key.includes(urlPrefix)) store.delete(key);
  }
}

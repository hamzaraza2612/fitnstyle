import 'server-only';
/** Small in-memory limits for one web server. Enough to slow down guessing; restarts clear them. */
const hits = new Map<string, number[]>();
const fails = new Map<string, { n: number; until: number }>();

export function hit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const l = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (l.length >= max) { hits.set(key, l); return false; }
  l.push(now); hits.set(key, l);
  if (hits.size > 20000) hits.delete(hits.keys().next().value!);
  return true;
}
export function blocked(key: string): boolean {
  const f = fails.get(key);
  return !!f && f.until > Date.now();
}
export function fail(key: string, max: number, lockMs: number) {
  const f = fails.get(key) || { n: 0, until: 0 };
  f.n += 1;
  if (f.n >= max) { f.until = Date.now() + lockMs; f.n = 0; }
  fails.set(key, f);
}
export function clear(key: string) { fails.delete(key); }

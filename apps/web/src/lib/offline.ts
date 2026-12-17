'use client';
/**
 * Offline mode.
 *
 * - The last copy of each shop's data is kept in IndexedDB, so the app opens without internet.
 * - While offline, the everyday actions (new customer, new order, status change, payment, expense, karigar advance)
 *   are saved on this device in a queue and shown at once. Every row already has its id (made on the device),
 *   so when the internet is back the queue is sent in order and nothing is created twice.
 * - Anything else (deleting, settings, stock, backups) needs internet and says so.
 */
import type { Order, Payment, ShopData } from '@fitnstyle/core';
import type { Backend } from './backend';

const DB = 'fns-offline';
const STORE = 'kv';

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  try {
    const db = await idb();
    return await new Promise<T | undefined>((res, rej) => {
      const q = db.transaction(STORE).objectStore(STORE).get(key);
      q.onsuccess = () => res(q.result as T | undefined);
      q.onerror = () => rej(q.error);
    });
  } catch { return undefined; }
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  try {
    const db = await idb();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(value, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch { /* private mode or storage full: offline copy is a bonus, never a blocker */ }
}

export const snapshotKey = (shopId: string) => `snap:${shopId}`;
const queueKey = (shopId: string) => `queue:${shopId}`;

/** Everything needed to open the app offline: who is signed in and which shops they have. */
export type BootCache = { email: string; isAdmin: boolean; shops: { id: string; name: string; role: ShopData['role'] }[] };
export const saveBoot = (b: BootCache) => kvSet('boot', b);
export const loadBoot = () => kvGet<BootCache>('boot');
export const saveSnapshot = (d: ShopData) => kvSet(snapshotKey(d.shop.id), d);
export const loadSnapshot = (shopId: string) => kvGet<ShopData>(snapshotKey(shopId));

type Job = { m: QueuedMethod; a: unknown[]; at: string };
const QUEUED = ['upsertCustomer', 'createOrder', 'updateOrder', 'addPayment', 'addExpense', 'addLedger'] as const;
type QueuedMethod = (typeof QUEUED)[number];

export const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;

/** A failure that means "could not reach the server" rather than "the server said no". */
export function isNetworkError(e: unknown): boolean {
  if (!isOnline()) return true;
  const m = e instanceof Error ? e.message : String(e);
  return /Failed to fetch|NetworkError|Load failed|network|fetch failed|ERR_INTERNET/i.test(m);
}

export class OfflineError extends Error { constructor() { super('OFFLINE'); } }

/**
 * Wraps the cloud backend. Queued actions go to the server when online and into the queue when not;
 * other actions need the server.
 */
export function withOffline(inner: Backend, shopId: string, onQueue: (n: number) => void): Backend & { flush: () => Promise<{ sent: number; failed: number }>; pending: () => Promise<number> } {
  let queue: Job[] = [];
  let loaded = false;
  const load = async () => { if (!loaded) { queue = (await kvGet<Job[]>(queueKey(shopId))) || []; loaded = true; } };
  const save = async () => { await kvSet(queueKey(shopId), queue); onQueue(queue.length); };

  const optimistic = (m: QueuedMethod, a: unknown[]): unknown => {
    switch (m) {
      case 'createOrder': {
        const [o, adv] = a as [Omit<Order, 'no' | 'track_code'>, (Omit<Payment, 'order_id'>) | null];
        const order = { ...o, no: 0, track_code: '', pending: true, created_at: new Date().toISOString() } as Order;
        return { order, payment: adv && adv.amount > 0 ? { ...adv, order_id: order.id } : null };
      }
      case 'updateOrder': return undefined;
      default: return a[0];
    }
  };

  const wrap = (m: QueuedMethod) => async (...a: unknown[]) => {
    await load();
    // Keep the order of changes: if something is already waiting, this waits behind it.
    if (isOnline() && queue.length === 0) {
      try { return await (inner[m] as (...x: unknown[]) => Promise<unknown>)(...a); } catch (e) { if (!isNetworkError(e)) throw e; }
    }
    queue.push({ m, a: JSON.parse(JSON.stringify(a)), at: new Date().toISOString() });
    await save();
    return optimistic(m, a);
  };

  const needsNet = <F extends (...a: never[]) => Promise<unknown>>(f: F): F => (async (...a: Parameters<F>) => {
    if (!isOnline()) throw new OfflineError();
    return f(...a);
  }) as F;

  const out = { ...inner } as Backend & { flush: () => Promise<{ sent: number; failed: number }>; pending: () => Promise<number> };
  for (const k of Object.keys(inner) as (keyof Backend)[]) {
    const v = inner[k];
    if (typeof v === 'function' && k !== 'load') (out as unknown as Record<string, unknown>)[k] = needsNet(v.bind(inner) as never);
  }
  for (const m of QUEUED) (out as unknown as Record<string, unknown>)[m] = wrap(m);

  out.pending = async () => { await load(); return queue.length; };
  out.flush = async () => {
    await load();
    let sent = 0, failed = 0;
    while (queue.length && isOnline()) {
      const j = queue[0];
      try {
        await (inner[j.m] as (...x: unknown[]) => Promise<unknown>)(...j.a);
        sent++;
      } catch (e) {
        if (isNetworkError(e)) break; // still offline: try again later
        // The server refused it (for example the plan limit, or a duplicate after a half-finished send).
        if (!/duplicate key|23505/.test(e instanceof Error ? e.message : '')) failed++;
        else sent++;
      }
      queue.shift();
      await save();
    }
    return { sent, failed };
  };
  return out;
}

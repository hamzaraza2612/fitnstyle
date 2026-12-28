'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  accessState, uid, todayISO, statusIndex, defaultSettings, withDefaultGarments,
  type Customer, type Expense, type InventoryItem, type Karigar, type KarigarEntry, type MeasureLogEntry, type Order, type OrderStatus,
  type Payment, type Role, type Sale, type ShopData,
} from '@fitnstyle/core';
import { createCloudBackend, createDemoBackend, type Backend, type Backup, type NewOrder, type NewSale, type ShopPatch } from './backend';
import { sb, supabaseConfigured } from './supabase';
import { useLang } from './lang';
import { loadPlatform, usePlatform } from './platform';
import { isNetworkError, isOnline, loadBoot, loadSnapshot, saveBoot, saveSnapshot, withOffline } from './offline';

export type Modal =
  | { kind: 'order'; id: string }
  | { kind: 'newOrder'; customerId?: string }
  | { kind: 'customer'; id: string | null; returnToOrder?: boolean }
  | { kind: 'karigar'; id: string | null }
  | { kind: 'slip'; orderId: string }
  | { kind: 'measureSlip'; customerId: string }
  | { kind: 'invoice'; orderId: string };

type Confirm = { msg: string; ok: string; run: () => void | Promise<void> } | null;
type Toast = { id: number; msg: string; bad?: boolean };

export type ShopRef = { id: string; name: string; role: Role };

type Ctx = {
  ready: boolean;
  error: string | null;
  data: ShopData;
  backend: Backend;
  demo: boolean;
  role: Role;
  canManage: boolean;
  readOnly: boolean;
  access: ReturnType<typeof accessState>;
  shops: ShopRef[];
  switchShop: (id: string) => void;
  userEmail: string;
  isAdmin: boolean;
  modal: Modal | null;
  open: (m: Modal) => void;
  close: () => void;
  confirm: Confirm;
  ask: (msg: string, ok: string, run: () => void | Promise<void>) => void;
  answer: (yes: boolean) => void;
  toasts: Toast[];
  toast: (msg: string, bad?: boolean) => void;
  // actions
  saveShop: (p: ShopPatch) => Promise<void>;
  saveCustomer: (c: Customer) => Promise<Customer | null>;
  deleteCustomer: (id: string) => Promise<void>;
  createOrder: (o: NewOrder, advance: number, method: Payment['method']) => Promise<Order | null>;
  updateOrder: (id: string, patch: Partial<Order>) => Promise<void>;
  setStatus: (id: string, s: OrderStatus) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
  addPayment: (orderId: string, amount: number, method: Payment['method'], note: string) => Promise<void>;
  deletePayment: (id: string) => Promise<void>;
  saveKarigar: (k: Karigar) => Promise<void>;
  deleteKarigar: (id: string) => Promise<void>;
  addExpense: (e: Omit<Expense, 'id'>) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  addLedger: (e: Omit<KarigarEntry, 'id'>) => Promise<void>;
  deleteLedger: (id: string) => Promise<void>;
  saveItem: (i: InventoryItem) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  moveStock: (itemId: string, qty: number, reason: 'purchase' | 'use' | 'adjust' | 'return', note: string) => Promise<void>;
  createSale: (s: NewSale) => Promise<Sale | null>;
  deleteSale: (id: string) => Promise<void>;
  importCustomers: (list: Customer[]) => Promise<number>;
  restore: (b: Backup, replace: boolean) => Promise<Record<string, number> | null>;
  reload: () => Promise<void>;
  /** No internet right now. */
  offline: boolean;
  /** Changes saved on this device that have not reached the server yet. */
  pendingSync: number;
  syncNow: () => Promise<void>;
  resetDemo: () => Promise<void>;
  logout: () => Promise<void>;
};

const StoreCtx = createContext<Ctx | null>(null);
const EMPTY: ShopData = {
  role: 'owner',
  shop: { id: '', name: '', phone: '', address: '', city: '', slip_note: '', plan: 'trial', trial_ends_at: null, paid_until: null, settings: { garments: [], wa: { booked: '', ready: '', delivered: '', due: '' }, slipShowQr: true, slipKarigarCopy: true } },
  customers: [], karigars: [], orders: [], payments: [], expenses: [], karigar_ledger: [], inventory: [], sales: [],
};

/** Fills in settings and measurement points added in later versions. */
function norm(d: ShopData): ShopData {
  const st = { ...defaultSettings(), ...(d.shop.settings || {}) };
  return {
    ...d, karigar_ledger: d.karigar_ledger || [], inventory: d.inventory || [], sales: d.sales || [],
    shop: { ...d.shop, settings: { ...st, garments: withDefaultGarments(st.garments || []) } },
  };
}

type SyncBackend = Backend & { flush?: () => Promise<{ sent: number; failed: number }>; pending?: () => Promise<number> };

/** Measurements that changed, as history entries (newest first, at most 40 kept). */
function measureChanges(before: Customer | undefined, after: Customer): MeasureLogEntry[] {
  if (!before) return [];
  const at = new Date().toISOString();
  const out: MeasureLogEntry[] = [];
  const diff = (member: string, a: Customer['measurements'] = {}, b: Customer['measurements'] = {}) => {
    for (const g of Object.keys(a)) {
      const old = a[g] || {}, cur = b[g] || {};
      const had = Object.values(old).some((v) => String(v || '').trim() !== '');
      const changed = Object.keys({ ...old, ...cur }).some((k) => String(old[k] || '') !== String(cur[k] || ''));
      if (had && changed) out.push({ at, member, garment: g, values: old });
    }
  };
  diff('', before.measurements, after.measurements);
  for (const m of before.family || []) diff(m.id, m.measurements, after.family?.find((x) => x.id === m.id)?.measurements);
  return out;
}

export function isDemoMode(): boolean {
  if (!supabaseConfigured()) return true;
  try { return localStorage.getItem('fns-mode') === 'demo'; } catch { return false; }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { t } = useLang();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ShopData>(EMPTY);
  const [backend, setBackend] = useState<SyncBackend>(() => createDemoBackend());
  const [offline, setOffline] = useState(false);
  const [pendingSync, setPendingSync] = useState(0);
  const platform = usePlatform();
  const [shops, setShops] = useState<ShopRef[]>([]);
  const [userEmail, setUserEmail] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [modal, setModal] = useState<Modal | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const tid = useRef(0);

  const toast = useCallback((msg: string, bad = false) => {
    const id = ++tid.current;
    setToasts((x) => [...x, { id, msg, bad }]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), bad ? 4500 : 2400);
  }, []);

  /* ---------- bootstrap ---------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (isDemoMode()) {
          const b = createDemoBackend();
          const d = await b.load();
          if (cancelled) return;
          setBackend(b); setData(norm(d)); setShops([{ id: 'demo', name: d.shop.name, role: 'owner' }]); setUserEmail('demo');
          setReady(true);
          return;
        }
        const client = sb();
        const pickFrom = (list: ShopRef[]) => {
          let pick = list[0];
          try { const saved = localStorage.getItem('fns-shop'); const f = list.find((x) => x.id === saved); if (f) pick = f; } catch {}
          return pick;
        };
        const platformNow = await Promise.race([loadPlatform(), new Promise<null>((r) => setTimeout(() => r(null), 2500))]);
        const useOffline = platformNow?.features?.offline !== false;
        const wrap = (pick: ShopRef): SyncBackend => useOffline
          ? withOffline(createCloudBackend(pick.id, pick.role), pick.id, setPendingSync)
          : createCloudBackend(pick.id, pick.role);

        // 1) Open straight away from the copy saved on this device (fast start, and works with no internet).
        let shown = false;
        if (useOffline) {
          const boot = await loadBoot();
          const pick = boot?.shops?.length ? pickFrom(boot.shops) : null;
          const snap = pick ? await loadSnapshot(pick.id) : undefined;
          if (boot && pick && snap && !cancelled) {
            const b = wrap(pick);
            setUserEmail(boot.email); setIsAdmin(boot.isAdmin); setShops(boot.shops); setBackend(b);
            setData(norm(snap)); setOffline(!isOnline());
            setPendingSync((await b.pending?.()) || 0); setReady(true);
            shown = true;
            if (isOnline()) document.documentElement.dataset.syncing = '1';
          }
        }
        if (shown && !isOnline()) return; // the 'online' event syncs and refreshes later

        // 2) Check the sign-in and read fresh data from the server.
        const { data: sd, error: se } = await client.auth.getSession().catch((e) => ({ data: { session: null }, error: e }));
        const session = sd.session;
        if (!session) {
          if (shown && (!isOnline() || (se && isNetworkError(se)))) { setOffline(true); return; }
          router.replace('/login'); return;
        }
        try {
          setUserEmail(session.user.email || '');
          await client.rpc('accept_invites');
          const [{ data: mem, error: e1 }, { data: prof }] = await Promise.all([
            client.from('shop_members').select('role, shop_id, shops(name)').eq('user_id', session.user.id),
            client.from('profiles').select('is_admin').eq('id', session.user.id).single(),
          ]);
          if (e1) throw new Error(e1.message);
          setIsAdmin(!!prof?.is_admin);
          const list: ShopRef[] = (mem || []).map((m: { role: Role; shop_id: string; shops: { name: string } | { name: string }[] | null }) => ({
            id: m.shop_id, role: m.role, name: (Array.isArray(m.shops) ? m.shops[0]?.name : m.shops?.name) || '',
          }));
          if (!list.length) { router.replace('/setup'); return; }
          const pick = pickFrom(list);
          const b = wrap(pick);
          // Send anything saved while offline before reading, so the screen shows it with its order number.
          const n = (await b.pending?.()) || 0;
          if (n && b.flush) await b.flush();
          const d = await b.load();
          if (cancelled) return;
          void saveBoot({ email: session.user.email || '', isAdmin: !!prof?.is_admin, shops: list });
          setShops(list); setBackend(b); setData(norm(d)); setOffline(false); setPendingSync((await b.pending?.()) || 0); setReady(true);
          // Fresh from the server (the saved copy shown first, if any, is now replaced).
          delete document.documentElement.dataset.syncing;
          document.documentElement.dataset.fresh = '1';
        } catch (e) {
          delete document.documentElement.dataset.syncing;
          if (isNetworkError(e)) { if (shown) { setOffline(true); return; } }
          throw e;
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  const access = useMemo(() => accessState(data.shop, new Date(), platform.free_plan.on), [data.shop, platform.free_plan.on]);
  const role = data.role;
  const canManage = role === 'owner' || role === 'manager';
  const readOnly = backend.kind === 'cloud' && !access.active;

  /* ---------- offline copy and sync ---------- */
  useEffect(() => {
    if (!ready || backend.kind !== 'cloud' || !data.shop.id || !backend.flush) return;
    const h = setTimeout(() => { void saveSnapshot(data); }, 150);
    const now = () => { void saveSnapshot(data); };
    window.addEventListener('pagehide', now);
    return () => { clearTimeout(h); window.removeEventListener('pagehide', now); };
  }, [data, ready, backend.kind]);

  const syncNow = useCallback(async () => {
    if (!backend.flush) return;
    const r = await backend.flush();
    if (r.sent || r.failed) {
      try { setData(norm(await backend.load())); } catch {}
      toast(r.failed ? t('sync_failed', { n: r.failed }) : t('sync_done', { n: r.sent }), r.failed > 0);
    }
    if (backend.pending) setPendingSync(await backend.pending());
  }, [backend, toast, t]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const on = () => { setOffline(false); void syncNow(); };
    const off = () => setOffline(true);
    setOffline(!isOnline());
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, [syncNow]);

  /* ---------- live: pick up changes made on other phones and laptops ---------- */
  useEffect(() => {
    if (!ready || backend.kind !== 'cloud') return;
    let busy = false;
    const pull = async () => {
      if (busy || document.visibilityState !== 'visible' || !isOnline()) return;
      busy = true;
      try {
        if (backend.pending && (await backend.pending()) > 0) await syncNow();
        else setData(norm(await backend.load()));
      } catch { /* stay on what we have; next round tries again */ } finally { busy = false; }
    };
    const every = setInterval(pull, 60_000);
    const back = () => { if (document.visibilityState === 'visible') void pull(); };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('focus', back);
    return () => { clearInterval(every); document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back); };
  }, [ready, backend, syncNow]);

  /* ---------- helper to run a mutation with error handling ---------- */
  const run = useCallback(async <T,>(fn: () => Promise<T>, ok?: string): Promise<T | null> => {
    if (readOnly) { toast(t('read_only'), true); return null; }
    try {
      const r = await fn();
      if (ok) toast(ok);
      return r;
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      toast(
        m.includes('ORDER_LIMIT') ? t('limit_orders') : m.includes('CUSTOMER_LIMIT') ? t('limit_customers') : m === 'OFFLINE' ? t('needs_internet')
          : t('error_generic') + (m ? ` (${m})` : ''),
        true,
      );
      return null;
    }
  }, [readOnly, toast, t]);

  const value: Ctx = {
    ready, error, data, backend, demo: backend.kind === 'demo', role, canManage, readOnly, access, shops, userEmail, isAdmin,
    switchShop: (id) => { try { localStorage.setItem('fns-shop', id); } catch {} window.location.reload(); },
    modal, open: setModal, close: () => setModal(null),
    confirm, ask: (msg, ok, r) => setConfirm({ msg, ok, run: r }),
    answer: (yes) => { const c = confirm; setConfirm(null); if (yes && c) void c.run(); },
    toasts, toast,

    saveShop: async (p) => {
      const r = await run(() => backend.saveShop(p).then(() => true), t('saved'));
      if (r) setData((d) => ({ ...d, shop: { ...d.shop, ...p } }));
    },
    saveCustomer: async (c0) => {
      const log = measureChanges(data.customers.find((x) => x.id === c0.id), c0);
      const c = log.length ? { ...c0, measure_log: [...log, ...(c0.measure_log || [])].slice(0, 40) } : c0;
      const r0 = await run(() => backend.upsertCustomer(c), t('cust_saved'));
      const r = r0 ? { ...r0, measure_log: r0.measure_log?.length ? r0.measure_log : c.measure_log } : r0;
      if (r) setData((d) => {
        const merged = { ...c, ...r, measurements: r.measurements || c.measurements, family: r.family || c.family, measure_log: r.measure_log || c.measure_log };
        const exists = d.customers.some((x) => x.id === c.id);
        return { ...d, customers: exists ? d.customers.map((x) => (x.id === c.id ? merged : x)) : [...d.customers, merged] };
      });
      return r;
    },
    deleteCustomer: async (id) => {
      const r = await run(() => backend.deleteCustomer(id).then(() => true), t('cust_deleted'));
      if (r) setData((d) => {
        const gone = new Set(d.orders.filter((o) => o.customer_id === id).map((o) => o.id));
        return { ...d, customers: d.customers.filter((c) => c.id !== id), orders: d.orders.filter((o) => !gone.has(o.id)), payments: d.payments.filter((p) => !gone.has(p.order_id)) };
      });
    },
    createOrder: async (o, advance, method) => {
      const r = await run(() => backend.createOrder({ ...o, id: o.id || uid() }, advance > 0 ? { id: uid(), amount: advance, method, paid_on: o.booking_date, note: 'Advance' } : null));
      if (!r) return null;
      setData((d) => ({ ...d, orders: [r.order, ...d.orders], payments: r.payment ? [...d.payments, r.payment] : d.payments }));
      toast(r.order.pending ? t('saved_offline') : t('order_booked', { n: r.order.no }));
      // Email the customer, if the shop turned it on and the customer has an email.
      const cu = data.customers.find((x) => x.id === o.customer_id);
      if (backend.kind === 'cloud' && !r.order.pending && data.shop.settings.emailNotify && cu?.email) {
        void notifyEmail(data.shop.id, r.order.id, 'booked');
      }
      return r.order;
    },
    updateOrder: async (id, patch) => {
      const r = await run(() => backend.updateOrder(id, patch).then(() => true));
      if (r) setData((d) => ({ ...d, orders: d.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)) }));
    },
    setStatus: async (id, s) => {
      const o = data.orders.find((x) => x.id === id);
      if (!o) return;
      const i = statusIndex(s);
      const patch: Partial<Order> = {
        status: s,
        ready_at: i >= 3 ? o.ready_at || todayISO() : null,
        delivered_at: s === 'delivered' ? todayISO() : null,
      };
      const r = await run(() => backend.updateOrder(id, patch).then(() => true), t('status_changed', { s: t(`st_${s}`) }));
      if (r) setData((d) => ({ ...d, orders: d.orders.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
      const cu = data.customers.find((x) => x.id === o.customer_id);
      if (r && s === 'ready' && backend.kind === 'cloud' && isOnline() && data.shop.settings.emailNotify && cu?.email) void notifyEmail(data.shop.id, id, 'ready');
    },
    deleteOrder: async (id) => {
      const r = await run(() => backend.deleteOrder(id).then(() => true), t('order_deleted'));
      if (r) { setData((d) => ({ ...d, orders: d.orders.filter((o) => o.id !== id), payments: d.payments.filter((p) => p.order_id !== id) })); setModal(null); }
    },
    addPayment: async (orderId, amount, method, note) => {
      const r = await run(() => backend.addPayment({ id: uid(), order_id: orderId, amount, method, note, paid_on: todayISO() }));
      if (r) { setData((d) => ({ ...d, payments: [...d.payments, r] })); toast(t('payment_received', { a: 'Rs ' + amount.toLocaleString('en-US') })); }
    },
    deletePayment: async (id) => {
      const r = await run(() => backend.deletePayment(id).then(() => true), t('deleted'));
      if (r) setData((d) => ({ ...d, payments: d.payments.filter((p) => p.id !== id) }));
    },
    saveKarigar: async (k) => {
      const r = await run(() => backend.upsertKarigar(k), t('karigar_saved'));
      if (r) setData((d) => {
        const exists = d.karigars.some((x) => x.id === k.id);
        return { ...d, karigars: exists ? d.karigars.map((x) => (x.id === k.id ? k : x)) : [...d.karigars, k] };
      });
    },
    deleteKarigar: async (id) => {
      const r = await run(() => backend.deleteKarigar(id).then(() => true), t('deleted'));
      if (r) setData((d) => ({ ...d, karigars: d.karigars.filter((k) => k.id !== id), orders: d.orders.map((o) => (o.karigar_id === id ? { ...o, karigar_id: null } : o)) }));
    },
    addExpense: async (e) => {
      const r = await run(() => backend.addExpense({ ...e, id: uid() }), t('saved'));
      if (r) setData((d) => ({ ...d, expenses: [r, ...d.expenses] }));
    },
    addLedger: async (e) => {
      const r = await run(() => backend.addLedger({ ...e, id: uid() }), t('saved'));
      if (r) setData((d) => ({ ...d, karigar_ledger: [r, ...d.karigar_ledger] }));
    },
    deleteLedger: async (id) => {
      const r = await run(() => backend.deleteLedger(id).then(() => true), t('deleted'));
      if (r) setData((d) => ({ ...d, karigar_ledger: d.karigar_ledger.filter((e) => e.id !== id) }));
    },
    saveItem: async (i) => {
      const r = await run(() => backend.upsertItem(i), t('saved'));
      if (r) setData((d) => ({ ...d, inventory: d.inventory.some((x) => x.id === i.id) ? d.inventory.map((x) => (x.id === i.id ? r : x)) : [...d.inventory, r] }));
    },
    deleteItem: async (id) => {
      const r = await run(() => backend.deleteItem(id).then(() => true), t('deleted'));
      if (r) setData((d) => ({ ...d, inventory: d.inventory.filter((x) => x.id !== id) }));
    },
    moveStock: async (itemId, qty, reason, note) => {
      const r = await run(() => backend.moveStock(itemId, qty, reason, note), t('saved'));
      if (r != null) setData((d) => ({ ...d, inventory: d.inventory.map((x) => (x.id === itemId ? { ...x, qty: r } : x)) }));
    },
    createSale: async (sl) => {
      const r = await run(() => backend.createSale({ ...sl, id: uid() }));
      if (!r) return null;
      setData((d) => ({
        ...d, sales: [r, ...d.sales],
        inventory: d.inventory.map((x) => { const l = r.items.find((y) => y.item_id === x.id); return l ? { ...x, qty: Math.round((x.qty - l.qty) * 100) / 100 } : x; }),
      }));
      toast(t('sale_done', { n: r.no }));
      return r;
    },
    deleteSale: async (id) => {
      const sale = data.sales.find((x) => x.id === id);
      const r = await run(() => backend.deleteSale(id).then(() => true), t('deleted'));
      if (r) setData((d) => ({
        ...d, sales: d.sales.filter((x) => x.id !== id),
        inventory: d.inventory.map((x) => { const l = sale?.items.find((y) => y.item_id === x.id); return l ? { ...x, qty: Math.round((x.qty + l.qty) * 100) / 100 } : x; }),
      }));
    },
    importCustomers: async (list) => {
      const n = await run(() => backend.importCustomers(list));
      if (n) { setData((d) => ({ ...d, customers: [...d.customers, ...list] })); toast(t('import_done', { n })); }
      return n || 0;
    },
    restore: async (b, replace) => {
      const r = await run(() => backend.restore(b, replace));
      if (r) { try { setData(norm(await backend.load())); } catch {} toast(t('restore_done')); }
      return r;
    },
    reload: async () => { try { setData(norm(await backend.load())); } catch {} },
    offline, pendingSync, syncNow,
    deleteExpense: async (id) => {
      const r = await run(() => backend.deleteExpense(id).then(() => true), t('deleted'));
      if (r) setData((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== id) }));
    },
    resetDemo: async () => {
      if (!backend.reset) return;
      await backend.reset();
      setData(norm(await backend.load()));
      toast(t('saved'));
    },
    logout: async () => {
      try { localStorage.removeItem('fns-mode'); } catch {}
      if (backend.kind === 'cloud') await sb().auth.signOut();
      router.replace('/');
    },
  };

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore outside StoreProvider');
  return c;
}

export function newCustomer(): Customer {
  return { id: uid(), name: '', phone: '', address: '', notes: '', measurements: {}, family: [], measure_log: [], email: '', created_at: new Date().toISOString() };
}

/** Asks the server to email the customer about an order. Never blocks or fails the action. */
async function notifyEmail(shopId: string, orderId: string, kind: 'booked' | 'ready') {
  try {
    const { data } = await sb().auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await fetch('/api/notify', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ shop_id: shopId, order_id: orderId, kind }),
    });
  } catch { /* email is a courtesy; the order is saved either way */ }
}

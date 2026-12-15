'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  accessState, uid, todayISO, statusIndex,
  type Customer, type Expense, type Karigar, type Order, type OrderStatus, type Payment, type Role, type ShopData,
} from '@fitnstyle/core';
import { createCloudBackend, createDemoBackend, type Backend, type NewOrder, type ShopPatch } from './backend';
import { sb, supabaseConfigured } from './supabase';
import { useLang } from './lang';

export type Modal =
  | { kind: 'order'; id: string }
  | { kind: 'newOrder'; customerId?: string }
  | { kind: 'customer'; id: string | null; returnToOrder?: boolean }
  | { kind: 'karigar'; id: string | null }
  | { kind: 'slip'; orderId: string }
  | { kind: 'measureSlip'; customerId: string };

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
  resetDemo: () => Promise<void>;
  logout: () => Promise<void>;
};

const StoreCtx = createContext<Ctx | null>(null);
const EMPTY: ShopData = {
  role: 'owner',
  shop: { id: '', name: '', phone: '', address: '', city: '', slip_note: '', plan: 'trial', trial_ends_at: null, paid_until: null, settings: { garments: [], wa: { booked: '', ready: '', delivered: '', due: '' }, slipShowQr: true, slipKarigarCopy: true } },
  customers: [], karigars: [], orders: [], payments: [], expenses: [],
};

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
  const [backend, setBackend] = useState<Backend>(() => createDemoBackend());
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
          setBackend(b); setData(d); setShops([{ id: 'demo', name: d.shop.name, role: 'owner' }]); setUserEmail('demo');
          setReady(true);
          return;
        }
        const client = sb();
        const { data: s } = await client.auth.getSession();
        if (!s.session) { router.replace('/login'); return; }
        setUserEmail(s.session.user.email || '');
        await client.rpc('accept_invites');
        const [{ data: mem, error: e1 }, { data: prof }] = await Promise.all([
          client.from('shop_members').select('role, shop_id, shops(name)').eq('user_id', s.session.user.id),
          client.from('profiles').select('is_admin').eq('id', s.session.user.id).single(),
        ]);
        if (e1) throw new Error(e1.message);
        setIsAdmin(!!prof?.is_admin);
        const list: ShopRef[] = (mem || []).map((m: { role: Role; shop_id: string; shops: { name: string } | { name: string }[] | null }) => ({
          id: m.shop_id, role: m.role, name: (Array.isArray(m.shops) ? m.shops[0]?.name : m.shops?.name) || '',
        }));
        if (!list.length) { router.replace('/setup'); return; }
        let pick = list[0];
        try { const saved = localStorage.getItem('fns-shop'); const f = list.find((x) => x.id === saved); if (f) pick = f; } catch {}
        const b = createCloudBackend(pick.id, pick.role);
        const d = await b.load();
        if (cancelled) return;
        setShops(list); setBackend(b); setData(d); setReady(true);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  const access = useMemo(() => accessState(data.shop), [data.shop]);
  const role = data.role;
  const canManage = role === 'owner' || role === 'manager';
  const readOnly = backend.kind === 'cloud' && !access.active;

  /* ---------- helper to run a mutation with error handling ---------- */
  const run = useCallback(async <T,>(fn: () => Promise<T>, ok?: string): Promise<T | null> => {
    if (readOnly) { toast(t('read_only'), true); return null; }
    try {
      const r = await fn();
      if (ok) toast(ok);
      return r;
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      toast(m.includes('ORDER_LIMIT') ? t('limit_orders') : t('error_generic') + (m ? ` (${m})` : ''), true);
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
    saveCustomer: async (c) => {
      const r = await run(() => backend.upsertCustomer(c), t('cust_saved'));
      if (r) setData((d) => {
        const merged = { ...c, ...r, measurements: r.measurements || c.measurements };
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
      const r = await run(() => backend.createOrder(o, advance > 0 ? { amount: advance, method, paid_on: o.booking_date, note: 'Advance' } : null));
      if (!r) return null;
      setData((d) => ({ ...d, orders: [r.order, ...d.orders], payments: r.payment ? [...d.payments, r.payment] : d.payments }));
      toast(t('order_booked', { n: r.order.no }));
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
    },
    deleteOrder: async (id) => {
      const r = await run(() => backend.deleteOrder(id).then(() => true), t('order_deleted'));
      if (r) { setData((d) => ({ ...d, orders: d.orders.filter((o) => o.id !== id), payments: d.payments.filter((p) => p.order_id !== id) })); setModal(null); }
    },
    addPayment: async (orderId, amount, method, note) => {
      const r = await run(() => backend.addPayment({ order_id: orderId, amount, method, note, paid_on: todayISO() }));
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
      const r = await run(() => backend.addExpense(e), t('saved'));
      if (r) setData((d) => ({ ...d, expenses: [r, ...d.expenses] }));
    },
    deleteExpense: async (id) => {
      const r = await run(() => backend.deleteExpense(id).then(() => true), t('deleted'));
      if (r) setData((d) => ({ ...d, expenses: d.expenses.filter((e) => e.id !== id) }));
    },
    resetDemo: async () => {
      if (!backend.reset) return;
      await backend.reset();
      setData(await backend.load());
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
  return { id: uid(), name: '', phone: '', address: '', notes: '', measurements: {}, created_at: new Date().toISOString() };
}

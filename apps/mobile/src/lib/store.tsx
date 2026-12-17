import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import {
  accessState, demoData, randomCode, statusIndex, todayISO, uid,
  type Customer, type Order, type OrderStatus, type Payment, type Role, type ShopData,
} from '@fitnstyle/core';
import { sb, supabaseConfigured } from './supabase';
import { useLang } from './lang';

type Mode = 'loading' | 'signedOut' | 'noShop' | 'ready';
type NewOrder = Omit<Order, 'id' | 'no' | 'track_code' | 'created_at'>;

type Ctx = {
  mode: Mode;
  demo: boolean;
  data: ShopData | null;
  readOnly: boolean;
  canManage: boolean;
  refresh: () => Promise<void>;
  login: (email: string, pw: string) => Promise<string | null>;
  startDemo: () => Promise<void>;
  logout: () => Promise<void>;
  saveCustomer: (c: Customer) => Promise<boolean>;
  createOrder: (o: NewOrder, advance: number) => Promise<Order | null>;
  updateOrder: (id: string, patch: Partial<Order>) => Promise<void>;
  setStatus: (id: string, s: OrderStatus) => Promise<void>;
  addPayment: (orderId: string, amount: number, method: Payment['method']) => Promise<void>;
};

const StoreCtx = createContext<Ctx | null>(null);
const DEMO_KEY = 'fns-demo-v1';
const num = (v: unknown) => Number(v) || 0;
const day = (v: unknown) => (v ? String(v).slice(0, 10) : null);

async function loadCloud(): Promise<{ data: ShopData | null; signedIn: boolean }> {
  const c = sb();
  const { data: s } = await c.auth.getSession();
  if (!s.session) return { data: null, signedIn: false };
  await c.rpc('accept_invites');
  const { data: mem } = await c.from('shop_members').select('role, shop_id').eq('user_id', s.session.user.id).limit(1);
  if (!mem?.length) return { data: null, signedIn: true };
  const shopId = mem[0].shop_id as string, role = mem[0].role as Role;
  const [shop, customers, karigars, orders, payments] = await Promise.all([
    c.from('shops').select('*').eq('id', shopId).single(),
    c.from('customers').select('*').eq('shop_id', shopId).order('name').limit(5000),
    c.from('karigars').select('*').eq('shop_id', shopId),
    c.from('orders').select('*').eq('shop_id', shopId).order('no', { ascending: false }).limit(3000),
    c.from('payments').select('*').eq('shop_id', shopId).limit(20000),
  ]);
  const err = shop.error || customers.error || orders.error || payments.error || karigars.error;
  if (err) throw new Error(err.message);
  return {
    signedIn: true,
    data: {
      role, shop: shop.data, expenses: [], karigar_ledger: [], inventory: [], sales: [],
      customers: (customers.data || []).map((x) => ({ ...x, measurements: x.measurements || {} })),
      karigars: (karigars.data || []).map((k) => ({ ...k, rates: k.rates || {} })),
      orders: (orders.data || []).map((r) => ({ ...r, booking_date: day(r.booking_date)!, delivery_date: day(r.delivery_date)!, ready_at: day(r.ready_at), delivered_at: day(r.delivered_at), discount: num(r.discount), notes: r.notes || '' })),
      payments: (payments.data || []).map((p) => ({ ...p, amount: num(p.amount), paid_on: day(p.paid_on)! })),
    },
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLang();
  const [mode, setMode] = useState<Mode>('loading');
  const [demo, setDemo] = useState(false);
  const [data, setData] = useState<ShopData | null>(null);

  const persistDemo = useCallback((d: ShopData) => { void AsyncStorage.setItem(DEMO_KEY, JSON.stringify(d)); }, []);

  const refresh = useCallback(async () => {
    try {
      const isDemo = (await AsyncStorage.getItem('fns-mode')) === 'demo' || !supabaseConfigured();
      if (isDemo && (await AsyncStorage.getItem('fns-mode')) === 'demo') {
        const raw = await AsyncStorage.getItem(DEMO_KEY);
        const d = raw ? (JSON.parse(raw) as ShopData) : demoData();
        if (!raw) persistDemo(d);
        setDemo(true); setData(d); setMode('ready');
        return;
      }
      if (!supabaseConfigured()) { setMode('signedOut'); return; }
      const r = await loadCloud();
      setDemo(false); setData(r.data);
      setMode(r.data ? 'ready' : r.signedIn ? 'noShop' : 'signedOut');
    } catch (e) {
      Alert.alert(t('error_generic'), (e as Error).message);
      setMode('signedOut');
    }
  }, [persistDemo, t]);

  useEffect(() => { void refresh(); }, [refresh]);

  const access = useMemo(() => (data ? accessState(data.shop) : null), [data]);
  const readOnly = !demo && !!access && !access.active;
  const canManage = data?.role === 'owner' || data?.role === 'manager';

  /** Runs a cloud write, or applies the change to the demo copy. */
  const apply = useCallback(async (cloud: () => Promise<void>, local: (d: ShopData) => ShopData) => {
    if (!data) return false;
    if (readOnly) { Alert.alert(t('read_only')); return false; }
    try {
      if (!demo) await cloud();
      const next = local(data);
      setData(next);
      if (demo) persistDemo(next);
      return true;
    } catch (e) {
      const m = (e as Error).message || '';
      Alert.alert(t('error_generic'), m.includes('ORDER_LIMIT') ? t('limit_orders') : m);
      return false;
    }
  }, [data, demo, readOnly, persistDemo, t]);

  const must = async (p: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await p; if (error) throw new Error(error.message); };

  const value: Ctx = {
    mode, demo, data, readOnly, canManage, refresh,
    login: async (email, pw) => {
      const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password: pw });
      if (error) return t('auth_failed');
      await AsyncStorage.removeItem('fns-mode');
      await refresh();
      return null;
    },
    startDemo: async () => { await AsyncStorage.setItem('fns-mode', 'demo'); await refresh(); },
    logout: async () => {
      await AsyncStorage.removeItem('fns-mode');
      if (!demo && supabaseConfigured()) await sb().auth.signOut();
      setData(null); setDemo(false); setMode('signedOut');
    },
    saveCustomer: (c) => apply(
      () => must(sb().from('customers').upsert({ id: c.id, shop_id: data!.shop.id, name: c.name, phone: c.phone, address: c.address, notes: c.notes, measurements: c.measurements })),
      (d) => ({ ...d, customers: d.customers.some((x) => x.id === c.id) ? d.customers.map((x) => (x.id === c.id ? c : x)) : [...d.customers, c] }),
    ),
    createOrder: async (o, advance) => {
      if (!data) return null;
      let order: Order = { ...o, id: uid(), no: Math.max(1000, ...data.orders.map((x) => x.no)) + 1, track_code: randomCode(10), created_at: new Date().toISOString() };
      let pay: Payment | null = advance > 0 ? { id: uid(), order_id: order.id, amount: advance, method: 'cash', paid_on: o.booking_date, note: 'Advance' } : null;
      const ok = await apply(async () => {
        const { data: r, error } = await sb().from('orders').insert({ ...o, id: order.id, shop_id: data.shop.id, no: 0 }).select('*').single();
        if (error) throw new Error(error.message);
        order = { ...order, no: r.no, track_code: r.track_code };
        if (pay) await must(sb().from('payments').insert({ ...pay, shop_id: data.shop.id }));
      }, (d) => ({ ...d, orders: [order, ...d.orders], payments: pay ? [...d.payments, pay] : d.payments }));
      return ok ? order : null;
    },
    updateOrder: async (id, patch) => {
      await apply(() => must(sb().from('orders').update(patch).eq('id', id)), (d) => ({ ...d, orders: d.orders.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
    },
    setStatus: async (id, st) => {
      const o = data?.orders.find((x) => x.id === id);
      if (!o) return;
      const i = statusIndex(st);
      const patch: Partial<Order> = { status: st, ready_at: i >= 3 ? o.ready_at || todayISO() : null, delivered_at: st === 'delivered' ? todayISO() : null };
      await value.updateOrder(id, patch);
    },
    addPayment: async (orderId, amount, method) => {
      const p: Payment = { id: uid(), order_id: orderId, amount, method, paid_on: todayISO(), note: 'Payment' };
      await apply(() => must(sb().from('payments').insert({ ...p, shop_id: data!.shop.id })), (d) => ({ ...d, payments: [...d.payments, p] }));
    },
  };

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore outside provider');
  return c;
}

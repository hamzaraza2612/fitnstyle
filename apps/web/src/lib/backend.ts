'use client';
import {
  demoData, randomCode, uid, todayISO,
  type Customer, type Expense, type Invite, type Karigar, type Member, type Order, type Payment, type Role, type Shop, type ShopData,
} from '@fitnstyle/core';
import { sb } from './supabase';

export type NewOrder = Omit<Order, 'id' | 'no' | 'track_code' | 'created_at'>;
export type ShopPatch = Partial<Pick<Shop, 'name' | 'phone' | 'address' | 'city' | 'slip_note' | 'settings'>>;

export interface Backend {
  kind: 'demo' | 'cloud';
  load(): Promise<ShopData>;
  saveShop(patch: ShopPatch): Promise<void>;
  upsertCustomer(c: Customer): Promise<Customer>;
  deleteCustomer(id: string): Promise<void>;
  createOrder(o: NewOrder, advance: Omit<Payment, 'id' | 'order_id'> | null): Promise<{ order: Order; payment: Payment | null }>;
  updateOrder(id: string, patch: Partial<Order>): Promise<void>;
  deleteOrder(id: string): Promise<void>;
  addPayment(p: Omit<Payment, 'id'>): Promise<Payment>;
  deletePayment(id: string): Promise<void>;
  upsertKarigar(k: Karigar): Promise<Karigar>;
  deleteKarigar(id: string): Promise<void>;
  addExpense(e: Omit<Expense, 'id'>): Promise<Expense>;
  deleteExpense(id: string): Promise<void>;
  members(): Promise<{ members: Member[]; invites: Invite[] }>;
  invite(email: string, role: Role): Promise<void>;
  deleteInvite(id: string): Promise<void>;
  removeMember(userId: string): Promise<void>;
  uploadPhoto(file: File): Promise<string>;
  reset?(): Promise<void>;
}

/* =================================================================== demo (localStorage) */
const DEMO_KEY = 'fns-demo-v1';

export function createDemoBackend(): Backend {
  let d: ShopData;
  const persist = () => { try { localStorage.setItem(DEMO_KEY, JSON.stringify(d)); } catch {} };
  const ensure = () => {
    if (d) return;
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw) { const p = JSON.parse(raw); if (p && p.orders && p.shop) { d = p; return; } }
    } catch {}
    d = demoData();
    persist();
  };
  return {
    kind: 'demo',
    async load() { ensure(); return JSON.parse(JSON.stringify(d)); },
    async saveShop(patch) { ensure(); d.shop = { ...d.shop, ...patch }; persist(); },
    async upsertCustomer(c) {
      ensure();
      const i = d.customers.findIndex((x) => x.id === c.id);
      if (i >= 0) d.customers[i] = c; else d.customers.push(c);
      persist(); return c;
    },
    async deleteCustomer(id) {
      ensure();
      const gone = new Set(d.orders.filter((o) => o.customer_id === id).map((o) => o.id));
      d.customers = d.customers.filter((c) => c.id !== id);
      d.orders = d.orders.filter((o) => !gone.has(o.id));
      d.payments = d.payments.filter((p) => !gone.has(p.order_id));
      persist();
    },
    async createOrder(o, advance) {
      ensure();
      const no = Math.max(1000, ...d.orders.map((x) => x.no)) + 1;
      const order: Order = { ...o, id: uid(), no, track_code: randomCode(10), created_at: new Date().toISOString() };
      d.orders.push(order);
      let payment: Payment | null = null;
      if (advance && advance.amount > 0) { payment = { ...advance, id: uid(), order_id: order.id }; d.payments.push(payment); }
      persist(); return { order, payment };
    },
    async updateOrder(id, patch) { ensure(); d.orders = d.orders.map((o) => (o.id === id ? { ...o, ...patch } : o)); persist(); },
    async deleteOrder(id) { ensure(); d.orders = d.orders.filter((o) => o.id !== id); d.payments = d.payments.filter((p) => p.order_id !== id); persist(); },
    async addPayment(p) { ensure(); const x = { ...p, id: uid() }; d.payments.push(x); persist(); return x; },
    async deletePayment(id) { ensure(); d.payments = d.payments.filter((p) => p.id !== id); persist(); },
    async upsertKarigar(k) {
      ensure();
      const i = d.karigars.findIndex((x) => x.id === k.id);
      if (i >= 0) d.karigars[i] = k; else d.karigars.push(k);
      persist(); return k;
    },
    async deleteKarigar(id) {
      ensure();
      d.karigars = d.karigars.filter((k) => k.id !== id);
      d.orders = d.orders.map((o) => (o.karigar_id === id ? { ...o, karigar_id: null } : o));
      persist();
    },
    async addExpense(e) { ensure(); const x = { ...e, id: uid() }; d.expenses.push(x); persist(); return x; },
    async deleteExpense(id) { ensure(); d.expenses = d.expenses.filter((e) => e.id !== id); persist(); },
    async members() {
      return { members: [{ user_id: 'demo', email: 'owner@alnoor.pk', name: 'Demo owner', role: 'owner' }], invites: [] };
    },
    async invite() { /* demo: nothing to send */ },
    async deleteInvite() {},
    async removeMember() {},
    async uploadPhoto(file) {
      // Demo keeps a small, compressed copy inline.
      return await shrinkImage(file, 480, 0.7);
    },
    async reset() { d = demoData(); persist(); },
  };
}

/* =================================================================== cloud (Supabase) */
const num = (v: unknown) => Number(v) || 0;
const day = (v: unknown) => (v ? String(v).slice(0, 10) : null);

function mapOrder(r: Record<string, unknown>): Order {
  return {
    id: r.id as string, no: r.no as number, customer_id: r.customer_id as string, items: (r.items as Order['items']) || [],
    booking_date: day(r.booking_date)!, delivery_date: day(r.delivery_date)!, status: r.status as Order['status'],
    karigar_id: (r.karigar_id as string) || null, notes: (r.notes as string) || '', discount: num(r.discount),
    ready_at: day(r.ready_at), delivered_at: day(r.delivered_at), track_code: r.track_code as string, created_at: r.created_at as string,
  };
}
const mapPay = (r: Record<string, unknown>): Payment => ({
  id: r.id as string, order_id: r.order_id as string, amount: num(r.amount), method: r.method as Payment['method'], paid_on: day(r.paid_on)!, note: (r.note as string) || '',
});

async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data;
}

export function createCloudBackend(shopId: string, role: Role): Backend {
  const c = sb();
  return {
    kind: 'cloud',
    async load() {
      const [shop, customers, karigars, orders, payments, expenses] = await Promise.all([
        must(c.from('shops').select('*').eq('id', shopId).single()),
        must(c.from('customers').select('*').eq('shop_id', shopId).order('name').limit(5000)),
        must(c.from('karigars').select('*').eq('shop_id', shopId).order('name')),
        must(c.from('orders').select('*').eq('shop_id', shopId).order('no', { ascending: false }).limit(5000)),
        must(c.from('payments').select('*').eq('shop_id', shopId).limit(20000)),
        role === 'staff' ? Promise.resolve([]) : must(c.from('expenses').select('*').eq('shop_id', shopId).order('spent_on', { ascending: false }).limit(5000)),
      ]);
      return {
        role,
        shop: shop as Shop,
        customers: (customers as Customer[]).map((x) => ({ ...x, measurements: x.measurements || {} })),
        karigars: (karigars as Karigar[]).map((k) => ({ ...k, rates: k.rates || {} })),
        orders: (orders as Record<string, unknown>[]).map(mapOrder),
        payments: (payments as Record<string, unknown>[]).map(mapPay),
        expenses: (expenses as Record<string, unknown>[]).map((e) => ({ id: e.id as string, category: e.category as string, amount: num(e.amount), spent_on: day(e.spent_on)!, note: (e.note as string) || '' })),
      };
    },
    async saveShop(patch) { await must(c.from('shops').update(patch).eq('id', shopId)); },
    async upsertCustomer(cu) {
      const row = { id: cu.id, shop_id: shopId, name: cu.name, phone: cu.phone, address: cu.address, notes: cu.notes, measurements: cu.measurements };
      const r = await must(c.from('customers').upsert(row).select('*').single());
      return r as Customer;
    },
    async deleteCustomer(id) { await must(c.from('customers').delete().eq('id', id)); },
    async createOrder(o, advance) {
      const row = { ...o, shop_id: shopId, no: 0 };
      const r = await must(c.from('orders').insert(row).select('*').single());
      const order = mapOrder(r as Record<string, unknown>);
      let payment: Payment | null = null;
      if (advance && advance.amount > 0) {
        const p = await must(c.from('payments').insert({ ...advance, shop_id: shopId, order_id: order.id }).select('*').single());
        payment = mapPay(p as Record<string, unknown>);
      }
      return { order, payment };
    },
    async updateOrder(id, patch) {
      const { id: _i, no: _n, track_code: _t, created_at: _c, ...rest } = patch;
      await must(c.from('orders').update(rest).eq('id', id));
    },
    async deleteOrder(id) { await must(c.from('orders').delete().eq('id', id)); },
    async addPayment(p) { const r = await must(c.from('payments').insert({ ...p, shop_id: shopId }).select('*').single()); return mapPay(r as Record<string, unknown>); },
    async deletePayment(id) { await must(c.from('payments').delete().eq('id', id)); },
    async upsertKarigar(k) {
      const r = await must(c.from('karigars').upsert({ id: k.id, shop_id: shopId, name: k.name, phone: k.phone, rates: k.rates, active: k.active }).select('*').single());
      return r as Karigar;
    },
    async deleteKarigar(id) { await must(c.from('karigars').delete().eq('id', id)); },
    async addExpense(e) {
      const r = await must(c.from('expenses').insert({ ...e, shop_id: shopId }).select('*').single()) as Record<string, unknown>;
      return { id: r.id as string, category: r.category as string, amount: num(r.amount), spent_on: day(r.spent_on)!, note: (r.note as string) || '' };
    },
    async deleteExpense(id) { await must(c.from('expenses').delete().eq('id', id)); },
    async members() {
      const m = await must(c.rpc('shop_members_list', { p_shop: shopId }));
      const inv = role === 'staff' ? [] : await must(c.from('shop_invites').select('*').eq('shop_id', shopId));
      return {
        members: (m as { user_id: string; email: string; full_name: string; role: Role }[]).map((x) => ({ user_id: x.user_id, email: x.email, name: x.full_name, role: x.role })),
        invites: inv as Invite[],
      };
    },
    async invite(email, r) { await must(c.from('shop_invites').insert({ shop_id: shopId, email: email.trim().toLowerCase(), role: r })); },
    async deleteInvite(id) { await must(c.from('shop_invites').delete().eq('id', id)); },
    async removeMember(userId) { await must(c.from('shop_members').delete().eq('shop_id', shopId).eq('user_id', userId)); },
    async uploadPhoto(file) {
      const blob = await dataUrlToBlob(await shrinkImage(file, 1200, 0.8));
      const path = `${shopId}/${todayISO()}-${uid()}.jpg`;
      const { error } = await c.storage.from('designs').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw new Error(error.message);
      return c.storage.from('designs').getPublicUrl(path).data.publicUrl;
    },
  };
}

/* =================================================================== images */
export async function shrinkImage(file: File, max: number, quality: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
    cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', quality);
  } finally { URL.revokeObjectURL(url); }
}
async function dataUrlToBlob(u: string): Promise<Blob> { return await (await fetch(u)).blob(); }

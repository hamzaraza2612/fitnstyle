import type { Customer, GarmentType, Karigar, KarigarEntry, Lang, Order, OrderStatus, Payment, PayMethod } from './types';
import { STATUSES } from './types';
import { garmentOf } from './garments';

/* ---------- dates (always local, never UTC) ---------- */
export function todayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}
export function addDaysISO(n: number, from: Date | string = new Date()): string {
  const d = typeof from === 'string' ? parseISO(from) : new Date(from);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return todayISO(d);
}
export function parseISO(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12);
}
export function daysFromToday(s: string): number {
  const a = parseISO(s).getTime();
  const b = parseISO(todayISO()).getTime();
  return Math.round((a - b) / 86400000);
}
export function fmtDate(s: string | null | undefined, lang: Lang = 'en', long = false): string {
  if (!s) return '-';
  const loc = lang === 'ur' ? 'ur-PK' : 'en-GB';
  return parseISO(s).toLocaleDateString(loc, long ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
}
export function monthRange(offset = 0): { start: string; end: string; date: Date } {
  const d = new Date();
  d.setDate(1);
  d.setHours(12, 0, 0, 0);
  d.setMonth(d.getMonth() + offset);
  const e = new Date(d);
  e.setMonth(e.getMonth() + 1);
  e.setDate(0);
  return { start: todayISO(d), end: todayISO(e), date: d };
}
export const inRange = (x: string | null | undefined, r: { start: string; end: string }) => !!x && x.slice(0, 10) >= r.start && x.slice(0, 10) <= r.end;

/* ---------- money ---------- */
export function rs(n: number | null | undefined): string {
  return 'Rs ' + Math.round(n || 0).toLocaleString('en-US');
}

/* ---------- orders ---------- */
export const orderSubtotal = (o: Pick<Order, 'items'>) => o.items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0);
export const orderTotal = (o: Pick<Order, 'items' | 'discount'>) => Math.max(0, orderSubtotal(o) - (Number(o.discount) || 0));
export const orderPaid = (o: Pick<Order, 'id'>, payments: Payment[]) => payments.filter((p) => p.order_id === o.id).reduce((s, p) => s + (Number(p.amount) || 0), 0);
export const orderDue = (o: Order, payments: Payment[]) => Math.max(0, orderTotal(o) - orderPaid(o, payments));
export const orderPieces = (o: Pick<Order, 'items'>) => o.items.reduce((s, i) => s + (Number(i.qty) || 0), 0);
export const statusIndex = (s: OrderStatus) => STATUSES.indexOf(s);

export function itemsSummary(o: Pick<Order, 'items'>, garments: GarmentType[], lang: Lang): string {
  return o.items.map((i) => `${i.qty} × ${garmentOf(garments, i.garment)[lang]}`).join(', ');
}

export function hasMeasurements(c: Pick<Customer, 'measurements'> | null | undefined, garment: string): boolean {
  const m = c?.measurements?.[garment];
  return !!m && Object.values(m).some((v) => String(v ?? '').trim() !== '');
}

export type Urgency = { kind: 'delivered' | 'late' | 'today' | 'tomorrow' | 'days'; days: number };
export function urgency(o: Order): Urgency {
  if (o.status === 'delivered') return { kind: 'delivered', days: 0 };
  const d = daysFromToday(o.delivery_date);
  if (d < 0) return { kind: 'late', days: -d };
  if (d === 0) return { kind: 'today', days: 0 };
  if (d === 1) return { kind: 'tomorrow', days: 1 };
  return { kind: 'days', days: d };
}

/** Late = past delivery date and not yet ready. */
export const isLate = (o: Order) => o.status !== 'delivered' && o.status !== 'ready' && daysFromToday(o.delivery_date) < 0;

export function randomCode(len = 8): string {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < len; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}
export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return (crypto as Crypto).randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Karigar earnings for a period: pieces finished (ready/delivered) x per-piece rate. */
export function karigarStats(karigarId: string, orders: Order[], rates: Record<string, number>, r: { start: string; end: string }) {
  let done = 0, pay = 0, inHand = 0;
  for (const o of orders) {
    if (o.karigar_id !== karigarId) continue;
    const i = statusIndex(o.status);
    if (i >= 3 && inRange(o.ready_at || o.delivery_date, r)) {
      for (const it of o.items) { done += Number(it.qty); pay += Number(it.qty) * (Number(rates[it.garment]) || 0); }
    }
    if (i >= 1 && i <= 2) inHand += orderPieces(o);
  }
  return { done, pay, inHand };
}

/** Normalise Pakistani numbers to international format for wa.me links. */
export function waNumber(phone: string): string {
  let p = String(phone || '').replace(/\D/g, '');
  if (p.startsWith('00')) p = p.slice(2);
  if (p.startsWith('0')) p = '92' + p.slice(1);
  if (p.length === 10 && p.startsWith('3')) p = '92' + p;
  return p;
}
export function waLink(phone: string, text: string): string {
  return `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
}
export function fillTemplate(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

/* ------------------------------------------------------------------ family, wages, cash drawer */

/** Measurements for one family member ('' = the customer). */
export function measurementsFor(c: Pick<Customer, 'measurements' | 'family'> | null | undefined, member?: string): Customer['measurements'] {
  if (!c) return {};
  if (!member) return c.measurements || {};
  return c.family?.find((m) => m.id === member)?.measurements || {};
}

/** Name to print for a piece: the family member's name, or the customer's. */
export function memberName(c: Pick<Customer, 'name' | 'family'> | null | undefined, member?: string): string {
  if (!c) return '';
  const m = member ? c.family?.find((x) => x.id === member) : null;
  return m ? m.name : c.name;
}

/**
 * What a karigar earned, took and was paid in a period, and what the shop still owes.
 * Piece-rate karigar earn per finished piece; salaried karigar earn their monthly salary.
 */
export function karigarWages(
  k: Pick<Karigar, 'id' | 'rates' | 'wage_type' | 'salary'>, orders: Order[], ledger: KarigarEntry[], r: { start: string; end: string },
) {
  const s = karigarStats(k.id, orders, k.rates, r);
  const earned = k.wage_type === 'monthly' ? salaryFor(Number(k.salary || 0), r) : s.pay;
  const mine = ledger.filter((e) => e.karigar_id === k.id && inRange(e.on_date, r));
  const advances = mine.filter((e) => e.kind === 'advance').reduce((a, e) => a + Number(e.amount), 0);
  const paid = mine.filter((e) => e.kind === 'payout').reduce((a, e) => a + Number(e.amount), 0);
  return { ...s, earned, advances, paid, net: earned - advances - paid };
}

/** Salary for a period: whole calendar months count in full, anything else by days (30 to a month). */
export function salaryFor(salary: number, r: { start: string; end: string }): number {
  const a = parseISO(r.start), b = parseISO(r.end);
  const lastDay = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
  if (a.getDate() === 1 && b.getDate() === lastDay) {
    return salary * ((b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1);
  }
  const days = Math.round((b.getTime() - a.getTime()) / 864e5) + 1;
  return Math.round((salary * days) / 30);
}

export function fmtMonth(s: string, lang: Lang = 'en'): string {
  return parseISO(s).toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', { month: 'long', year: 'numeric' });
}

/** Money received in a period, split by payment method and by advance vs. final payment. */
export function collections(payments: Payment[], orders: Order[], r: { start: string; end: string }) {
  const byOrder = new Map(orders.map((o) => [o.id, o]));
  const methods: Record<PayMethod, number> = { cash: 0, jazzcash: 0, easypaisa: 0, bank: 0 };
  let advance = 0, final = 0, total = 0;
  const list = payments.filter((p) => inRange(p.paid_on, r)).sort((a, b) => (a.paid_on < b.paid_on ? 1 : -1));
  for (const p of list) {
    methods[p.method] = (methods[p.method] || 0) + Number(p.amount);
    total += Number(p.amount);
    const o = byOrder.get(p.order_id);
    if (o && o.delivered_at && o.delivered_at <= p.paid_on) final += Number(p.amount); else advance += Number(p.amount);
  }
  return { total, advance, final, methods, list };
}

/** A date range ending today: 'today', 'week' (last 7 days), 'month' (this month) or 'year'. */
export function quickRange(k: 'today' | 'week' | 'month' | 'year'): { start: string; end: string } {
  const end = todayISO();
  if (k === 'today') return { start: end, end };
  if (k === 'week') return { start: addDaysISO(-6), end };
  const d = new Date();
  if (k === 'month') return { start: todayISO(new Date(d.getFullYear(), d.getMonth(), 1)), end };
  return { start: todayISO(new Date(d.getFullYear(), 0, 1)), end };
}

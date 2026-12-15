import type { Customer, GarmentType, Lang, Order, OrderStatus, Payment } from './types';
import { STATUSES } from './types';
import { garmentOf } from './garments';

/* ---------- dates (always local, never UTC) ---------- */
export function todayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}
export function addDaysISO(n: number, from = new Date()): string {
  const d = new Date(from);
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

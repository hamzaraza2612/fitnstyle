import type { Customer, GarmentType, Lang, Order, Payment, PublicTrack, Shop } from './types';
import { fillTemplate, fmtDate, itemsSummary, orderDue, orderPaid, orderTotal, rs } from './calc';
import { DEFAULT_GARMENTS } from './garments';
import { STATUSES } from './types';

export type WaKind = 'booked' | 'ready' | 'delivered' | 'due';

export function waKindFor(o: Order): WaKind {
  if (o.status === 'ready') return 'ready';
  if (o.status === 'delivered') return 'delivered';
  return 'booked';
}

export function trackUrl(baseUrl: string, code: string): string {
  return `${baseUrl.replace(/\/$/, '')}/t/${code}`;
}

// ---- demo tracking snapshots -------------------------------------------------------
// A /demo shop lives only in the browser that opened it, so its tracking links would not
// open on the customer's phone. For demo orders only, the link carries a small copy of the
// public tracking details after "#d=" (never sent to the server). Real shops never use this.

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function utf8(str: string): number[] {
  const out: number[] = [];
  for (const ch of str) {
    let cp = ch.codePointAt(0)!;
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 63));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    else out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
  }
  return out;
}
function fromUtf8(b: number[]): string {
  let s = '', i = 0;
  while (i < b.length) {
    const x = b[i++];
    let cp: number;
    if (x < 0x80) cp = x;
    else if (x < 0xe0) cp = ((x & 31) << 6) | (b[i++] & 63);
    else if (x < 0xf0) cp = ((x & 15) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    else cp = ((x & 7) << 18) | ((b[i++] & 63) << 12) | ((b[i++] & 63) << 6) | (b[i++] & 63);
    s += String.fromCodePoint(cp);
  }
  return s;
}
function b64url(bytes: number[]): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '') + (i + 2 < bytes.length ? B64[n & 63] : '');
  }
  return s;
}
function unb64url(s: string): number[] {
  const out: number[] = [];
  let buf = 0, bits = 0;
  for (const ch of s) {
    const v = B64.indexOf(ch);
    if (v < 0) throw new Error('bad snapshot');
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
  }
  return out;
}

export type TrackView = PublicTrack & { garments?: GarmentType[] };

/** Compact copy of an order's public tracking details, for demo links and QR codes. Kept short so the QR stays easy to scan. */
export function trackSnapshot(o: Order, c: Customer | undefined, shop: Shop, payments: Payment[]): string {
  const custom = [...new Set(o.items.map((i) => i.garment))].filter((k) => !DEFAULT_GARMENTS.some((g) => g.key === k))
    .map((k) => { const x = shop.settings.garments.find((y) => y.key === k); return [k, x?.en || k, x?.ur || x?.en || k]; });
  const j: unknown[] = [2, shop.name, shop.phone, o.no, STATUSES.indexOf(o.status), o.delivery_date.replace(/-/g, ''),
    (c?.name || '').split(' ')[0], o.items.map((i) => [i.garment, i.qty]), orderTotal(o), orderPaid(o, payments)];
  if (custom.length) j.push(custom);
  return b64url(utf8(JSON.stringify(j)));
}

/** Reads a snapshot made by trackSnapshot; returns null if it is missing or damaged. */
export function readTrackSnapshot(snap: string): TrackView | null {
  try {
    const j = JSON.parse(fromUtf8(unb64url(snap)));
    if (!Array.isArray(j) || j[0] !== 2 || typeof j[3] !== 'number' || !STATUSES[j[4]]) return null;
    const d = String(j[5] || '');
    return {
      shop_name: String(j[1] || ''), shop_phone: String(j[2] || ''), no: j[3], status: STATUSES[j[4]],
      delivery_date: d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : d,
      customer_first_name: String(j[6] || ''), items: (j[7] || []).map((x: [string, number]) => ({ garment: String(x[0]), qty: Number(x[1]) || 0 })),
      total: Number(j[8]) || 0, paid: Number(j[9]) || 0,
      garments: (j[10] || []).map((x: string[]): GarmentType => ({ key: String(x[0]), en: String(x[1]), ur: String(x[2]), rate: 0, fields: [], chips: [], active: true })),
    };
  } catch { return null; }
}

/** Tracking link for an order. Demo orders carry their details so the link opens on any phone. */
export function orderTrackUrl(baseUrl: string, o: Order, c: Customer | undefined, shop: Shop, payments: Payment[], demo = false): string {
  return trackUrl(baseUrl, o.track_code) + (demo ? `#d=${trackSnapshot(o, c, shop, payments)}` : '');
}

export function buildWaMessage(kind: WaKind, o: Order, c: Customer, shop: Shop, payments: Payment[], baseUrl: string, lang: Lang = 'en', demo = false): string {
  return fillTemplate(shop.settings.wa[kind], {
    name: c.name,
    shop: shop.name,
    no: o.no,
    items: itemsSummary(o, shop.settings.garments, lang),
    date: fmtDate(o.delivery_date, 'en', true),
    total: rs(orderTotal(o)),
    paid: rs(orderPaid(o, payments)),
    due: rs(orderDue(o, payments)),
    link: orderTrackUrl(baseUrl, o, c, shop, payments, demo),
  });
}

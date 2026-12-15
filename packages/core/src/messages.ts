import type { Customer, Lang, Order, Payment, Shop } from './types';
import { fillTemplate, fmtDate, itemsSummary, orderDue, orderPaid, orderTotal, rs } from './calc';

export type WaKind = 'booked' | 'ready' | 'delivered' | 'due';

export function waKindFor(o: Order): WaKind {
  if (o.status === 'ready') return 'ready';
  if (o.status === 'delivered') return 'delivered';
  return 'booked';
}

export function trackUrl(baseUrl: string, code: string): string {
  return `${baseUrl.replace(/\/$/, '')}/t/${code}`;
}

export function buildWaMessage(kind: WaKind, o: Order, c: Customer, shop: Shop, payments: Payment[], baseUrl: string, lang: Lang = 'en'): string {
  return fillTemplate(shop.settings.wa[kind], {
    name: c.name,
    shop: shop.name,
    no: o.no,
    items: itemsSummary(o, shop.settings.garments, lang),
    date: fmtDate(o.delivery_date, 'en', true),
    total: rs(orderTotal(o)),
    paid: rs(orderPaid(o, payments)),
    due: rs(orderDue(o, payments)),
    link: trackUrl(baseUrl, o.track_code),
  });
}

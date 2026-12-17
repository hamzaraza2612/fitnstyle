import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import QRCode from 'qrcode';
import {
  fmtDate, garmentOf, hasMeasurements, orderDue, orderPaid, orderTotal, orderTrackUrl, rs, translate,
  type Customer, type Lang, type Order, type ShopData,
} from '@fitnstyle/core';
import { SITE_URL } from './supabase';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function measTable(d: ShopData, c: Customer, g: string, lang: Lang) {
  const gt = garmentOf(d.shop.settings.garments, g);
  if (!hasMeasurements(c, g)) return `<div class="no">${esc(translate(lang, 'slip_no_measure', { g: gt[lang] }))}</div>`;
  const m = c.measurements[g];
  const f = gt.fields.filter((x) => String(m[x.key] ?? '').trim());
  let rows = '';
  for (let i = 0; i < f.length; i += 2) {
    const a = f[i], b = f[i + 1];
    rows += `<tr><td>${esc(a[lang])}</td><td class="v">${esc(m[a.key])}</td>${b ? `<td>${esc(b[lang])}</td><td class="v">${esc(m[b.key])}</td>` : '<td></td><td></td>'}</tr>`;
  }
  return `<table class="mt">${rows}</table>`;
}

/** 80mm receipt with karigar copy, as HTML for expo-print. */
export async function receiptHtml(d: ShopData, o: Order, lang: Lang, demo = false): Promise<string> {
  const T = (k: Parameters<typeof translate>[1], v?: Record<string, string | number>) => esc(translate(lang, k, v));
  const c = d.customers.find((x) => x.id === o.customer_id)!;
  const G = d.shop.settings.garments;
  const k = d.karigars.find((x) => x.id === o.karigar_id);
  const types = [...new Set(o.items.map((i) => i.garment))];
  const qr = await QRCode.toString(orderTrackUrl(SITE_URL, o, c, d.shop, d.payments, demo), { type: 'svg', margin: 3, width: 120, errorCorrectionLevel: 'M' });
  return `<!doctype html><html dir="${lang === 'ur' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><style>
    @page{size:80mm auto;margin:3mm} body{font-family:sans-serif;font-size:12px;width:72mm;margin:0 auto;color:#111}
    h2{text-align:center;margin:0;font-size:17px} .c{text-align:center} .m{color:#555} hr{border:0;border-top:1px dashed #333;margin:8px 0}
    table{width:100%;border-collapse:collapse} td{padding:2px 0;vertical-align:top} td.r{text-align:end;white-space:nowrap}
    .big td{font-weight:800;font-size:14px} .no{border:1px dashed #b33;color:#b33;padding:3px} .ono{font-size:22px;font-weight:800;text-align:center}
    .mt td{border:1px solid #bbb;padding:2px 4px} .mt td.v{text-align:end;font-weight:800;width:40px} .t{font-weight:800;margin-top:6px}
    .cut{text-align:center;color:#777;font-size:10px;margin:10px 0 4px;border-top:1px dashed #999;padding-top:4px}
  </style></head><body>
  <h2>${esc(d.shop.name)}</h2><div class="c m">${esc(d.shop.address)}<br>${esc(d.shop.phone)}</div><hr>
  <div class="c m">${T('slip_order_number')}</div><div class="ono">#${o.no}</div><hr>
  <table><tr><td>${T('booking')}</td><td class="r">${fmtDate(o.booking_date, lang, true)}</td></tr><tr><td><b>${T('delivery')}</b></td><td class="r"><b>${fmtDate(o.delivery_date, lang, true)}</b></td></tr>
  <tr><td>${T('slip_customer')}</td><td class="r">${esc(c.name)}</td></tr><tr><td></td><td class="r">${esc(c.phone)}</td></tr></table><hr>
  <table>${o.items.map((i) => `<tr><td>${i.qty} × ${esc(garmentOf(G, i.garment)[lang])}${i.style ? `<br><span class="m">${esc(i.style)}</span>` : ''}</td><td class="r">${rs(i.qty * i.rate)}</td></tr>`).join('')}</table><hr>
  <table><tr><td>${T('total')}</td><td class="r">${rs(orderTotal(o))}</td></tr><tr><td>${T('received')}</td><td class="r">${rs(orderPaid(o, d.payments))}</td></tr><tr class="big"><td>${T('balance')}</td><td class="r">${rs(orderDue(o, d.payments))}</td></tr></table>
  ${d.shop.settings.slipShowQr ? `<div class="c" style="margin-top:8px"><div style="width:30mm;margin:0 auto">${qr}</div><div class="m">${T('slip_scan')}</div></div>` : ''}
  <hr><div class="c m">${esc(d.shop.slip_note)}</div>
  ${d.shop.settings.slipKarigarCopy ? `<div class="cut">- - - ${T('slip_karigar_copy')} - - -</div>
  <table><tr><td><b>#${o.no}</b> ${esc(c.name)}</td><td class="r"><b>${fmtDate(o.delivery_date, lang)}</b></td></tr>${k ? `<tr><td colspan="2" class="m">${T('karigar')}: ${esc(k.name)}</td></tr>` : ''}</table>
  ${types.map((g) => `<div class="t">${esc(garmentOf(G, g)[lang])} (${T('inch')})</div>${o.items.filter((i) => i.garment === g && i.style).map((i) => `<div class="m">${T('design')}: ${esc(i.style)}</div>`).join('')}${measTable(d, c, g, lang)}`).join('')}
  ${o.notes ? `<div><b>${T('notes')}:</b> ${esc(o.notes)}</div>` : ''}` : ''}
  </body></html>`;
}

export async function printOrShare(html: string, share: boolean) {
  if (!share) { await Print.printAsync({ html }); return; }
  const { uri } = await Print.printToFileAsync({ html, width: 227 });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
}

'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  code128Svg, fmtDate, garmentOf, hasMeasurements, measurementsFor, memberName, orderDue, orderPaid, orderSubtotal, orderTotal, orderTrackUrl,
  rs, showMeasure, todayISO,
  type Customer, type Measurements, type Order,
} from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { publicOrigin } from '@/lib/supabase';
import { usePlatform } from '@/lib/platform';
import { Icon, Sheet } from './ui';

/** Vector QR with a white quiet zone, so it stays sharp and scannable on thermal printers. */
function Qr({ text }: { text: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    QRCode.toString(text, { type: 'svg', margin: 3, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then((svg) => setSrc(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)).catch(() => setSrc(''));
  }, [text]);
  return src ? <img className="qr" src={src} alt="" data-qr={text} width={120} height={120} /> : null;
}

/** Order number as a Code 128 barcode; a scanner or phone camera reads it. */
export function Barcode({ text, height = 40 }: { text: string; height?: number }) {
  let svg = '';
  try { svg = code128Svg(text, { height, module: 2 }); } catch { return null; }
  return <img className="barcode" alt={text} data-barcode={text} src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} />;
}

function MeasureTable({ measurements, garment }: { measurements: Measurements; garment: string }) {
  const { data } = useStore();
  const { lang, t } = useLang();
  const unit = data.shop.settings.unit || 'in';
  const g = garmentOf(data.shop.settings.garments, garment);
  if (!hasMeasurements({ measurements }, garment)) return <div className="nomeas">{t('slip_no_measure', { g: g[lang] })}</div>;
  const m = Object.fromEntries(Object.entries(measurements[garment]).map(([k, v]) => [k, showMeasure(v, unit)]));
  const f = g.fields.filter((x) => String(m[x.key] ?? '').trim());
  const rows: (typeof f)[] = [];
  for (let i = 0; i < f.length; i += 2) rows.push(f.slice(i, i + 2));
  return (
    <table className="mt"><tbody>
      {rows.map((r, i) => (
        <tr key={i}>{r.map((x) => [<td key={x.key + 'l'}>{x[lang]}</td>, <td key={x.key + 'v'} className="v">{m[x.key]}</td>])}{r.length === 1 && <><td /><td /></>}</tr>
      ))}
    </tbody></table>
  );
}

export function ReceiptSlip({ o }: { o: Order }) {
  const { data, demo } = useStore();
  const { lang, t } = useLang();
  const s = data.shop;
  const c = data.customers.find((x) => x.id === o.customer_id);
  const k = data.karigars.find((x) => x.id === o.karigar_id);
  const G = s.settings.garments;
  const groups = [...new Map(o.items.map((i) => [`${i.member || ''}|${i.garment}`, { member: i.member || '', garment: i.garment }])).values()];
  const unitName = t(`unit_${s.settings.unit || 'in'}`);
  const F = usePlatform().features;
  const code = F.barcode && s.settings.slipBarcode !== false ? String(o.no || '') : '';
  const size = F.slip_58 ? s.settings.slipSize || '80' : '80';
  if (!c) return null;
  return (
    <div className={`slip w${size}`}>
      <h3 className="slip-shop">{s.name}</h3>
      <div className="c muted">{[s.address, s.city].filter(Boolean).join(', ')}<br />{s.phone}</div>
      <hr />
      <div className="c muted">{t('slip_order_number')}</div>
      <div className="ono">#{o.no || '…'}</div>
      {o.urgent && <div className="rushmark">{t('rush_order')}</div>}
      {code && <div className="c"><Barcode text={code} /></div>}
      <hr />
      <table><tbody>
        <tr><td>{t('booking')}</td><td className="r">{fmtDate(o.booking_date, lang, true)}</td></tr>
        <tr><td><b>{t('delivery')}</b></td><td className="r"><b>{fmtDate(o.delivery_date, lang, true)}</b></td></tr>
        <tr><td>{t('slip_customer')}</td><td className="r">{c.name}</td></tr>
        <tr><td>{t('phone').split(' (')[0]}</td><td className="r ltr">{c.phone}</td></tr>
      </tbody></table>
      <hr />
      <table><tbody>
        {o.items.map((i, n) => (
          <tr key={n}><td>{i.qty} × {garmentOf(G, i.garment)[lang]}{i.member ? ` (${memberName(c, i.member)})` : ''}{i.style && <><br /><span className="muted">{i.style}</span></>}</td><td className="r">{rs(i.qty * i.rate)}</td></tr>
        ))}
      </tbody></table>
      <hr />
      <table><tbody>
        {o.discount > 0 && <><tr><td>{t('subtotal')}</td><td className="r">{rs(orderSubtotal(o))}</td></tr><tr><td>{t('discount')}</td><td className="r">- {rs(o.discount)}</td></tr></>}
        <tr><td>{t('total')}</td><td className="r">{rs(orderTotal(o))}</td></tr>
        <tr><td>{t('received')}</td><td className="r">{rs(orderPaid(o, data.payments))}</td></tr>
        <tr className="big"><td>{t('balance')}</td><td className="r">{rs(orderDue(o, data.payments))}</td></tr>
      </tbody></table>
      {s.settings.slipShowQr && (
        <div className="qrbox"><Qr text={orderTrackUrl(publicOrigin(), o, c, s, data.payments, demo)} /><span className="muted">{t('slip_scan')}</span></div>
      )}
      <hr />
      <div className="c muted">{s.slip_note}</div>

      {s.settings.slipKarigarCopy && (
        <>
          <div className="cut">- - - - - {t('slip_karigar_copy')} - - - - -</div>
          <table><tbody>
            <tr><td><b>#{o.no || '…'}</b> {c.name}{o.urgent && <b className="rushmark inline"> · {t('rush')}</b>}</td><td className="r"><b>{fmtDate(o.delivery_date, lang)}</b></td></tr>
            {k && <tr><td colSpan={2} className="muted">{t('karigar')}: {k.name}</td></tr>}
          </tbody></table>
          {code && <div className="c"><Barcode text={code} height={30} /></div>}
          {groups.map(({ member, garment: g }) => {
            const its = o.items.filter((i) => i.garment === g && (i.member || '') === member);
            return (
              <div key={member + g}>
                <div className="ttl">{its.reduce((n, i) => n + Number(i.qty), 0)} × {garmentOf(G, g)[lang]}{member ? ` · ${memberName(c, member)}` : ''} ({unitName})</div>
                {its.filter((i) => i.style).map((i, n) => <div key={n} className="muted">{t('design')}: {i.style}</div>)}
                <MeasureTable measurements={measurementsFor(c, member)} garment={g} />
              </div>
            );
          })}
          {o.notes && <div className="note"><b>{t('notes')}:</b> {o.notes}</div>}
          {c.notes && <div className="muted">{c.notes}</div>}
        </>
      )}
    </div>
  );
}

export function MeasureSlip({ c }: { c: Customer }) {
  const { data } = useStore();
  const { lang, t } = useLang();
  const s = data.shop;
  const people = [{ id: '', name: c.name, m: c.measurements }, ...(c.family || []).map((f) => ({ id: f.id, name: f.name, m: f.measurements }))];
  const unitName = t(`unit_${s.settings.unit || 'in'}`);
  const any = people.some((p) => s.settings.garments.some((g) => hasMeasurements({ measurements: p.m }, g.key)));
  const F = usePlatform().features;
  return (
    <div className={`slip w${F.slip_58 ? s.settings.slipSize || '80' : '80'}`}>
      <h3 className="slip-shop">{s.name}</h3>
      <div className="c muted">{s.address}<br />{s.phone}</div>
      <hr />
      <div className="c slip-title">{t('slip_measure_title')}</div>
      <hr />
      <table><tbody>
        <tr><td>{t('slip_customer')}</td><td className="r"><b>{c.name}</b></td></tr>
        <tr><td>{t('phone').split(' (')[0]}</td><td className="r ltr">{c.phone}</td></tr>
        <tr><td>{t('slip_date')}</td><td className="r">{fmtDate(todayISO(), lang, true)}</td></tr>
      </tbody></table>
      <hr />
      {any ? people.map((p) => s.settings.garments.filter((g) => hasMeasurements({ measurements: p.m }, g.key)).map((g) => (
        <div key={p.id + g.key}><div className="ttl">{g[lang]}{p.id ? ` · ${p.name}` : ''} ({unitName})</div><MeasureTable measurements={p.m} garment={g.key} /></div>
      ))) : <div className="c muted">{t('measure_none')}</div>}
      {c.notes && <div className="muted note">{c.notes}</div>}
      <hr />
      <div className="c muted">{t('slip_bring_back')}</div>
    </div>
  );
}

/** Full-page A4 invoice for customers who want a proper bill. */
export function InvoiceA4({ o }: { o: Order }) {
  const { data } = useStore();
  const { lang, t } = useLang();
  const s = data.shop;
  const c = data.customers.find((x) => x.id === o.customer_id);
  const G = s.settings.garments;
  const pays = data.payments.filter((p) => p.order_id === o.id).sort((a, b) => a.paid_on.localeCompare(b.paid_on));
  const F = usePlatform().features;
  if (!c) return null;
  return (
    <div className="invoice">
      <header>
        <div><img src="/brand/mark-192.png" alt="" className="inv-logo" />
          <h2>{s.name}</h2><p>{[s.address, s.city].filter(Boolean).join(', ')}<br /><span className="ltr">{s.phone}</span></p></div>
        <div className="inv-meta">
          <h1>{t('invoice')}</h1>
          <table><tbody>
            <tr><td>{t('slip_order_number')}</td><td><b>#{o.no || '…'}</b></td></tr>
            <tr><td>{t('booking')}</td><td>{fmtDate(o.booking_date, lang, true)}</td></tr>
            <tr><td>{t('delivery')}</td><td>{fmtDate(o.delivery_date, lang, true)}</td></tr>
          </tbody></table>
          {o.no > 0 && F.barcode && s.settings.slipBarcode !== false && <Barcode text={String(o.no)} height={34} />}
        </div>
      </header>
      <section className="inv-to"><small>{t('invoice_to')}</small><b>{c.name}</b><span className="ltr">{c.phone}</span>{c.address && <span>{c.address}</span>}</section>
      <table className="inv-items">
        <thead><tr><th>{t('item')}</th><th>{t('qty')}</th><th>{t('rate')}</th><th>{t('total')}</th></tr></thead>
        <tbody>
          {o.items.map((i, n) => (
            <tr key={n}>
              <td><b>{garmentOf(G, i.garment)[lang]}</b>{i.member ? ` · ${memberName(c, i.member)}` : ''}{i.style && <div className="muted">{i.style}</div>}</td>
              <td>{i.qty}</td><td>{rs(i.rate)}</td><td>{rs(i.qty * i.rate)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="inv-sum">
        <table><tbody>
          <tr><td>{t('subtotal')}</td><td>{rs(orderSubtotal(o))}</td></tr>
          {o.discount > 0 && <tr><td>{t('discount')}</td><td>- {rs(o.discount)}</td></tr>}
          <tr className="b"><td>{t('total')}</td><td>{rs(orderTotal(o))}</td></tr>
          {pays.map((p) => <tr key={p.id} className="muted"><td>{fmtDate(p.paid_on, lang)} · {t(`m_${p.method}`)}</td><td>- {rs(p.amount)}</td></tr>)}
          <tr className="big"><td>{t('balance')}</td><td>{rs(orderDue(o, data.payments))}</td></tr>
        </tbody></table>
      </div>
      <footer><p>{t('invoice_thanks')}</p>{s.slip_note && <p className="muted">{s.slip_note}</p>}</footer>
    </div>
  );
}

export function SlipModal({ kind, id }: { kind: 'slip' | 'measureSlip' | 'invoice'; id: string }) {
  const { data, close, open } = useStore();
  const { t } = useLang();
  const o = kind !== 'measureSlip' ? data.orders.find((x) => x.id === id) : null;
  const c = kind === 'measureSlip' ? data.customers.find((x) => x.id === id) : null;
  if (!o && !c) return null;
  const back = () => (o ? open({ kind: 'order', id: o.id }) : open({ kind: 'customer', id: c!.id }));
  const doPrint = () => { try { window.print(); } catch {} };
  return (
    <Sheet wide={kind === 'invoice'} title={kind === 'invoice' ? t('invoice_a4') : o ? t('receipt_slip') : t('measure_slip')} kicker={o ? t('order_no', { n: o.no }) : c!.name} onClose={close}
      foot={<><button className="btn" onClick={back}>{t('back')}</button><button className="btn primary" onClick={doPrint}><Icon name="print" />{t('print')}</button></>}>
      <div className={`slip-wrap print-target ${kind === 'invoice' ? 'a4' : ''}`}>{kind === 'invoice' && o ? <InvoiceA4 o={o} /> : o ? <ReceiptSlip o={o} /> : <MeasureSlip c={c!} />}</div>
      {kind !== 'invoice' && <p className="hint center">{data.shop.settings.slipSize === '58' ? t('slip_print_hint_58') : t('slip_print_hint')}</p>}
    </Sheet>
  );
}

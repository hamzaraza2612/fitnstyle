'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  fmtDate, garmentOf, hasMeasurements, orderDue, orderPaid, orderSubtotal, orderTotal, orderTrackUrl, rs, todayISO,
  type Customer, type Order,
} from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { publicOrigin } from '@/lib/supabase';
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

function MeasureTable({ c, garment }: { c: Customer; garment: string }) {
  const { data } = useStore();
  const { lang, t } = useLang();
  const g = garmentOf(data.shop.settings.garments, garment);
  if (!hasMeasurements(c, garment)) return <div className="nomeas">{t('slip_no_measure', { g: g[lang] })}</div>;
  const m = c.measurements[garment];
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
  const types = [...new Set(o.items.map((i) => i.garment))];
  if (!c) return null;
  return (
    <div className="slip">
      <h3 className="slip-shop">{s.name}</h3>
      <div className="c muted">{s.address}{s.city ? `, ${s.city}` : ''}<br />{s.phone}</div>
      <hr />
      <div className="c muted">{t('slip_order_number')}</div>
      <div className="ono">#{o.no}</div>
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
          <tr key={n}><td>{i.qty} × {garmentOf(G, i.garment)[lang]}{i.style && <><br /><span className="muted">{i.style}</span></>}</td><td className="r">{rs(i.qty * i.rate)}</td></tr>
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
            <tr><td><b>#{o.no}</b> {c.name}</td><td className="r"><b>{fmtDate(o.delivery_date, lang)}</b></td></tr>
            {k && <tr><td colSpan={2} className="muted">{t('karigar')}: {k.name}</td></tr>}
          </tbody></table>
          {types.map((g) => {
            const its = o.items.filter((i) => i.garment === g);
            return (
              <div key={g}>
                <div className="ttl">{its.reduce((n, i) => n + Number(i.qty), 0)} × {garmentOf(G, g)[lang]} ({t('inch')})</div>
                {its.filter((i) => i.style).map((i, n) => <div key={n} className="muted">{t('design')}: {i.style}</div>)}
                <MeasureTable c={c} garment={g} />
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
  const types = s.settings.garments.filter((g) => hasMeasurements(c, g.key));
  return (
    <div className="slip">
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
      {types.length ? types.map((g) => (
        <div key={g.key}><div className="ttl">{g[lang]}</div><MeasureTable c={c} garment={g.key} /></div>
      )) : <div className="c muted">{t('measure_none')}</div>}
      {c.notes && <div className="muted note">{c.notes}</div>}
      <hr />
      <div className="c muted">{t('slip_bring_back')}</div>
    </div>
  );
}

export function SlipModal({ kind, id }: { kind: 'slip' | 'measureSlip'; id: string }) {
  const { data, close, open } = useStore();
  const { t } = useLang();
  const o = kind === 'slip' ? data.orders.find((x) => x.id === id) : null;
  const c = kind === 'measureSlip' ? data.customers.find((x) => x.id === id) : null;
  if (!o && !c) return null;
  const back = () => (o ? open({ kind: 'order', id: o.id }) : open({ kind: 'customer', id: c!.id }));
  const doPrint = () => { try { window.print(); } catch {} };
  return (
    <Sheet title={o ? t('receipt_slip') : t('measure_slip')} kicker={o ? t('order_no', { n: o.no }) : c!.name} onClose={close}
      foot={<><button className="btn" onClick={back}>{t('back')}</button><button className="btn primary" onClick={doPrint}><Icon name="print" />{t('print')}</button></>}>
      <div className="slip-wrap print-target">{o ? <ReceiptSlip o={o} /> : <MeasureSlip c={c!} />}</div>
      <p className="hint center">{t('slip_print_hint')}</p>
    </Sheet>
  );
}

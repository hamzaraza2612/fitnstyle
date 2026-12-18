'use client';
import { useMemo, useRef, useState } from 'react';
import {
  KARIGAR_SKILLS, STATUSES, addDaysISO, buildWaMessage, fmtDate, fmtMonth, garmentOf, hasMeasurements, karigarWages, measurementsFor, memberName,
  monthRange, orderDue, orderPaid, orderSubtotal, orderTotal, orderTrackUrl, rs, saveMeasure, showMeasure, statusIndex, todayISO, uid, waKindFor, waLink,
  type Customer, type Karigar, type KarigarSkill, type OrderItem, type Payment,
} from '@fitnstyle/core';
import { newCustomer, useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { publicOrigin } from '@/lib/supabase';
import { usePlatform } from '@/lib/platform';
import { Field, Icon, Sheet, StatusPill, Tape } from './ui';
import { SlipModal } from './Slips';

export function ModalHost() {
  const { modal } = useStore();
  if (!modal) return null;
  switch (modal.kind) {
    case 'order': return <OrderDetail id={modal.id} />;
    case 'newOrder': return <OrderForm customerId={modal.customerId} />;
    case 'customer': return <CustomerForm id={modal.id} returnToOrder={modal.returnToOrder} />;
    case 'karigar': return <KarigarForm id={modal.id} />;
    case 'slip': return <SlipModal kind="slip" id={modal.orderId} />;
    case 'measureSlip': return <SlipModal kind="measureSlip" id={modal.customerId} />;
    case 'invoice': return <SlipModal kind="invoice" id={modal.orderId} />;
  }
}

/* ======================================================================= order detail */
function OrderDetail({ id }: { id: string }) {
  const st = useStore();
  const { data, close, open, ask, canManage, demo, role } = st;
  const { lang, t } = useLang();
  const isKarigar = role === 'karigar';
  const F = usePlatform().features;
  const unit = data.shop.settings.unit || 'in';
  const o = data.orders.find((x) => x.id === id);
  const [amt, setAmt] = useState<string>('');
  const [method, setMethod] = useState<Payment['method']>('cash');
  if (!o) return null;
  const c = data.customers.find((x) => x.id === o.customer_id) || newCustomer();
  const G = data.shop.settings.garments;
  const si = statusIndex(o.status);
  const due = orderDue(o, data.payments);
  const pays = data.payments.filter((p) => p.order_id === o.id).sort((a, b) => a.paid_on.localeCompare(b.paid_on));
  // One measurement table per person and garment (a father and son can share one order).
  const groups = [...new Map(o.items.map((i) => [`${i.member || ''}|${i.garment}`, { member: i.member || '', garment: i.garment }])).values()];
  const origin = publicOrigin();
  const wa = waLink(c.phone, buildWaMessage(waKindFor(o), o, c, data.shop, data.payments, origin, lang, demo));
  const waDue = waLink(c.phone, buildWaMessage('due', o, c, data.shop, data.payments, origin, lang, demo));

  const takePayment = async () => {
    const a = Math.round(Number(amt || due));
    if (!(a > 0)) return st.toast(t('required'), true);
    await st.addPayment(o.id, a, method, o.status === 'ready' || o.status === 'delivered' ? 'On delivery' : 'Payment');
    setAmt('');
  };
  const copyTrack = async () => {
    const url = orderTrackUrl(origin, o, c, data.shop, data.payments, demo);
    try { await navigator.clipboard.writeText(url); st.toast(t('saved')); } catch { st.toast(url); }
  };

  return (
    <Sheet wide onClose={close} kicker={<span className="num">
      {o.pending ? <span className="pill warn">{t('pending_order')}</span> : t('order_no', { n: o.no })} · {t('booking')} {fmtDate(o.booking_date, lang, true)}
      {F.rush && o.urgent && <span className="pill rush"><Icon name="bolt" />{t('rush')}</span>}
    </span>}
      title={<button className="linklike" onClick={() => open({ kind: 'customer', id: c.id })}>{c.name}</button>}
      foot={<>
        {canManage && <button className="btn danger push-end" onClick={() => ask(t('confirm_delete'), t('yes_delete'), () => st.deleteOrder(o.id))}>{t('delete')}</button>}
        <button className="btn" onClick={() => open({ kind: 'measureSlip', customerId: c.id })}><Icon name="ruler" />{t('measure_slip')}</button>
        {!isKarigar && <>
          {F.invoice_a4 && <button className="btn" onClick={() => open({ kind: 'invoice', orderId: o.id })}><Icon name="print" />{t('invoice_a4')}</button>}
          <button className="btn" onClick={() => open({ kind: 'slip', orderId: o.id })}><Icon name="print" />{t('receipt_slip')}</button>
          <a className="btn wa" target="_blank" rel="noopener noreferrer" href={wa}><Icon name="wa" />{t('whatsapp')}</a>
        </>}
      </>}>
      <p className="sub ltr-num">{c.phone}{c.address ? ` · ${c.address}` : ''}</p>
      <div className="stape">
        <Tape />
        <div className="steps" role="group" aria-label="Status">
          {STATUSES.map((s, i) => (
            <button key={s} className={`${i < si ? 'done' : ''} ${i === si ? 'cur' : ''}`} aria-pressed={i === si} disabled={isKarigar && (s === 'delivered' || o.status === 'delivered')} onClick={() => st.setStatus(o.id, s)}>{t(`st_${s}`)}</button>
          ))}
        </div>
      </div>
      <div className="dgrid">
        <div>
          <h3>{t('items_label')}</h3>
          {o.items.map((i, n) => (
            <div key={n} className="item-line">
              <div className="h"><span>{i.qty} × {garmentOf(G, i.garment)[lang]}{i.member ? ` · ${memberName(c, i.member)}` : ''}</span>{!isKarigar && <span className="num">{rs(i.qty * i.rate)}</span>}</div>
              <div className="s">{i.style || t('no_style')}{!isKarigar && ` · ${rs(i.rate)}`}</div>
              {i.photo && <img className="design-photo" src={i.photo} alt="" />}
            </div>
          ))}
          {o.notes && <p className="warn plain">{o.notes}</p>}
          {groups.map(({ member, garment: g }) => {
            const gt = garmentOf(G, g);
            const m = measurementsFor(c, member);
            const who = memberName(c, member);
            return (
              <div key={member + g}>
                <div className="section-label">{gt[lang]}{member ? ` · ${who}` : ''} · {t(`unit_${unit}`)}</div>
                {hasMeasurements({ measurements: m }, g) ? (
                  <div className="mtable">{gt.fields.filter((f) => String(m[g]?.[f.key] || '').trim()).map((f) => <div key={f.key}>{f[lang]}<b>{showMeasure(m[g]?.[f.key], unit)}</b></div>)}</div>
                ) : (
                  <p className="warn">{t('measure_missing', { name: who, garment: gt[lang] })} {!isKarigar && <button className="linkbtn" onClick={() => open({ kind: 'customer', id: c.id })}>{t('add_measure')}</button>}</p>
                )}
              </div>
            );
          })}
        </div>
        <div>
          {isKarigar ? (
            <div className="money">
              <div className="ln big"><span>{t('delivery_date')}</span><b>{fmtDate(o.delivery_date, lang, true)}</b></div>
            </div>
          ) : <>
          <div className="money">
            {o.discount > 0 && <><div className="ln"><span>{t('subtotal')}</span><span className="num">{rs(orderSubtotal(o))}</span></div><div className="ln"><span>{t('discount')}</span><span className="num">- {rs(o.discount)}</span></div></>}
            <div className="ln"><span>{t('total')}</span><b className="num">{rs(orderTotal(o))}</b></div>
            <div className="ln"><span>{t('received')}</span><span className="num">{rs(orderPaid(o, data.payments))}</span></div>
            <div className="ln big"><span>{t('balance')}</span><span className={`num ${due > 0 ? 'due' : 'ok'}`}>{rs(due)}</span></div>
            {pays.length > 0 && <div className="paylist">{pays.map((p) => (
              <div key={p.id}><span>{fmtDate(p.paid_on, lang)} · {t(`m_${p.method}`)}{p.note ? ` · ${p.note}` : ''}</span><span className="num">{rs(p.amount)}
                {canManage && <button className="x tiny" aria-label={t('delete')} onClick={() => ask(t('confirm_delete'), t('yes_delete'), () => st.deletePayment(p.id))}><Icon name="close" /></button>}</span></div>
            ))}</div>}
            {due > 0 && (
              <div className="payadd">
                <input inputMode="numeric" aria-label={t('amount')} placeholder={String(due)} value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d]/g, ''))} />
                <select aria-label={t('method')} value={method} onChange={(e) => setMethod(e.target.value as Payment['method'])}>
                  {(['cash', 'jazzcash', 'easypaisa', 'bank'] as const).map((m) => <option key={m} value={m}>{t(`m_${m}`)}</option>)}
                </select>
                <button className="btn primary sm" onClick={takePayment}>{t('take_payment')}</button>
              </div>
            )}
            {due > 0 && <a className="linkbtn small" target="_blank" rel="noopener noreferrer" href={waDue}>{t('send_reminder')}</a>}
          </div>
          <Field label={t('delivery_date')} id="od-del">
            <input id="od-del" type="date" value={o.delivery_date} onChange={(e) => e.target.value && st.updateOrder(o.id, { delivery_date: e.target.value })} />
          </Field>
          <Field label={t('karigar')} id="od-kar">
            <select id="od-kar" value={o.karigar_id || ''} onChange={(e) => st.updateOrder(o.id, { karigar_id: e.target.value || null })}>
              <option value="">{t('karigar_none')}</option>
              {data.karigars.filter((k) => k.active || k.id === o.karigar_id).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </select>
          </Field>
          {F.rush && <label className="check"><input type="checkbox" checked={!!o.urgent} onChange={(e) => st.updateOrder(o.id, { urgent: e.target.checked })} /> <Icon name="bolt" />{t('rush_order')}</label>}
          <button className="btn sm" onClick={copyTrack}><Icon name="link" />{t('share_track')}</button>
          </>}
        </div>
      </div>
    </Sheet>
  );
}

/* ======================================================================= new order */
type Draft = { garment: string; qty: string; rate: string; style: string; photo: string | null; member: string };

/** Finds customers by name, or by phone digits from any part of the number (0300…, 300…, 1234567). */
export function matchCustomer(c: Pick<Customer, 'name' | 'phone'>, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  const digits = s.replace(/\D/g, '');
  if (digits.length >= 3 && digits.length === s.replace(/[\s-]/g, '').length) {
    const p = c.phone.replace(/\D/g, '');
    const intl = p.startsWith('92') ? '0' + p.slice(2) : p;
    return intl.includes(digits) || p.includes(digits) || intl.slice(1).startsWith(digits);
  }
  return c.name.toLowerCase().includes(s) || c.phone.toLowerCase().includes(s);
}

function OrderForm({ customerId }: { customerId?: string }) {
  const st = useStore();
  const { data, close, open, backend } = st;
  const { lang, t } = useLang();
  const G = data.shop.settings.garments.filter((g) => g.active);
  const first = G[0]?.key || 'sk';
  const mkItem = (g = first, member = ''): Draft => ({ garment: g, qty: '1', rate: String(garmentOf(G, g).rate || 0), style: '', photo: null, member });
  const [cid, setCid] = useState(customerId || '');
  const [items, setItems] = useState<Draft[]>([mkItem()]);
  const [booking, setBooking] = useState(todayISO());
  const [delivery, setDelivery] = useState(addDaysISO(7));
  const [advance, setAdvance] = useState('');
  const [method, setMethod] = useState<Payment['method']>('cash');
  const [discount, setDiscount] = useState('');
  const [karigar, setKarigar] = useState('');
  const [notes, setNotes] = useState('');
  const [urgent, setUrgent] = useState(false);
  const F = usePlatform().features;
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoFor, setPhotoFor] = useState<number | null>(null);

  const c = data.customers.find((x) => x.id === cid);
  const sub = items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0);
  const total = Math.max(0, sub - (Number(discount) || 0));
  const custs = useMemo(() => {
    const s = q.trim().toLowerCase();
    return data.customers.filter((x) => !s || matchCustomer(x, s)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 50);
  }, [data.customers, q]);

  const upd = (i: number, p: Partial<Draft>) => setItems((x) => x.map((it, n) => (n === i ? { ...it, ...p } : it)));
  const addChip = (i: number, v: string) => upd(i, { style: items[i].style.trim() ? items[i].style.trim().replace(/,$/, '') + ', ' + v : v });

  const onPhoto = async (f: File | undefined) => {
    if (!f || photoFor == null) return;
    try { const url = await backend.uploadPhoto(f); upd(photoFor, { photo: url }); } catch { st.toast(t('error_generic'), true); }
    setPhotoFor(null);
  };

  const save = async () => {
    if (!cid) return st.toast(t('choose_customer'), true);
    const its: OrderItem[] = items.filter((i) => Number(i.qty) > 0).map((i) => ({
      garment: i.garment, qty: Number(i.qty), rate: Number(i.rate) || 0, style: i.style.trim(), photo: i.photo, ...(i.member ? { member: i.member } : {}),
    }));
    if (!its.length || !delivery) return st.toast(t('required'), true);
    setBusy(true);
    const o = await st.createOrder({
      customer_id: cid, items: its, booking_date: booking || todayISO(), delivery_date: delivery, status: 'booked',
      karigar_id: karigar || null, notes: notes.trim(), discount: Number(discount) || 0, ready_at: null, delivered_at: null, urgent,
    }, Math.round(Number(advance) || 0), method);
    setBusy(false);
    if (o) open({ kind: 'order', id: o.id });
  };

  return (
    <Sheet wide onClose={close} title={t('new_order')}
      foot={<><button className="btn" onClick={close}>{t('cancel')}</button><button className="btn primary" disabled={busy} onClick={save}>{t('book_order')}</button></>}>
      <div className="f2">
        <Field label={t('choose_customer')} id="of-q" hint={<button className="linkbtn" onClick={() => open({ kind: 'customer', id: null, returnToOrder: true })}>{t('add_customer_first')}</button>}>
          <input id="of-q" placeholder={t('cust_search')} value={c && !q ? `${c.name} (${c.phone})` : q} onChange={(e) => { setQ(e.target.value); setCid(''); }} />
        </Field>
        {!c && (
          <div className="custpick" role="listbox">
            {custs.map((x) => <button key={x.id} role="option" aria-selected={false} onClick={() => { setCid(x.id); setQ(''); }}><b>{x.name}</b><span className="ltr-num">{x.phone}</span></button>)}
            {!custs.length && <span className="muted pad">{t('cust_empty')}</span>}
          </div>
        )}
      </div>

      <div className="section-label">{t('items_label')}</div>
      {items.map((it, i) => {
        const g = garmentOf(G, it.garment);
        return (
          <div key={i} className="itemrow">
            <div className="top">
              <Field label={t('what_to_make')}>
                <select value={it.garment} onChange={(e) => upd(i, { garment: e.target.value, rate: String(garmentOf(G, e.target.value).rate || 0), style: '' })}>
                  {G.map((x) => <option key={x.key} value={x.key}>{x[lang]}</option>)}
                </select>
              </Field>
              {F.family && c && (c.family || []).length > 0 && (
                <Field label={t('for_member')}>
                  <select value={it.member} onChange={(e) => upd(i, { member: e.target.value })}>
                    <option value="">{c.name}</option>
                    {(c.family || []).map((m) => <option key={m.id} value={m.id}>{m.name} ({t(`rel_${m.relation}` as 'rel_son')})</option>)}
                  </select>
                </Field>
              )}
              <Field label={t('qty')}><input inputMode="numeric" value={it.qty} onChange={(e) => upd(i, { qty: e.target.value.replace(/[^\d]/g, '') })} /></Field>
              <Field label={t('rate_per')}><input inputMode="numeric" value={it.rate} onChange={(e) => upd(i, { rate: e.target.value.replace(/[^\d]/g, '') })} /></Field>
              {items.length > 1 ? <button className="x" aria-label={t('remove')} onClick={() => setItems((x) => x.filter((_, n) => n !== i))}><Icon name="close" /></button> : <span />}
            </div>
            <Field label={t('design')}><input value={it.style} placeholder={t('style_ph')} onChange={(e) => upd(i, { style: e.target.value })} /></Field>
            <div className="chips">
              {g.chips.map((ch) => <button key={ch.en} className="chip" onClick={() => addChip(i, ch[lang])}>+ {ch[lang]}</button>)}
              <button className="chip cam" onClick={() => { setPhotoFor(i); fileRef.current?.click(); }}><Icon name="camera" />{t('add_photo')}</button>
            </div>
            {it.photo && <div className="photo-row"><img src={it.photo} alt="" className="design-photo sm" /><button className="linkbtn" onClick={() => upd(i, { photo: null })}>{t('remove')}</button></div>}
            {c && !hasMeasurements({ measurements: measurementsFor(c, it.member) }, it.garment) && <p className="warn">{t('measure_missing', { name: memberName(c, it.member), garment: g[lang] })}</p>}
          </div>
        );
      })}
      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void onPhoto(e.target.files?.[0]); e.target.value = ''; }} />
      <button className="btn sm" onClick={() => setItems((x) => [...x, mkItem(first, x[x.length - 1]?.member || '')])}><Icon name="plus" />{t('add_item')}</button>

      <div className="totalbar"><span>{t('total')}</span><span className="num">{rs(total)}</span></div>
      <div className="f3">
        <Field label={t('booking')} id="of-b"><input id="of-b" type="date" value={booking} onChange={(e) => setBooking(e.target.value)} /></Field>
        <Field label={t('delivery_date')} id="of-d" hint={<span className="presets">{[3, 7, 14].map((n) => (
          <button key={n} type="button" className={`chip ${delivery === addDaysISO(n, booking || todayISO()) ? 'on' : ''}`} onClick={() => setDelivery(addDaysISO(n, booking || todayISO()))}>{t('days_plus', { n })}</button>
        ))}</span>}><input id="of-d" type="date" value={delivery} onChange={(e) => setDelivery(e.target.value)} /></Field>
        <Field label={t('discount')} id="of-disc"><input id="of-disc" inputMode="numeric" placeholder="0" value={discount} onChange={(e) => setDiscount(e.target.value.replace(/[^\d]/g, ''))} /></Field>
      </div>
      <div className="f3">
        <Field label={t('advance')} id="of-adv"><input id="of-adv" inputMode="numeric" placeholder="0" value={advance} onChange={(e) => setAdvance(e.target.value.replace(/[^\d]/g, ''))} /></Field>
        <Field label={t('method')} id="of-m">
          <select id="of-m" value={method} onChange={(e) => setMethod(e.target.value as Payment['method'])}>
            {(['cash', 'jazzcash', 'easypaisa', 'bank'] as const).map((m) => <option key={m} value={m}>{t(`m_${m}`)}</option>)}
          </select>
        </Field>
        <Field label={t('karigar')} id="of-k">
          <select id="of-k" value={karigar} onChange={(e) => setKarigar(e.target.value)}>
            <option value="">{t('assign_later')}</option>
            {data.karigars.filter((k) => k.active).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </select>
        </Field>
      </div>
      <Field label={t('notes')} id="of-n"><input id="of-n" value={notes} placeholder={t('note_ph')} onChange={(e) => setNotes(e.target.value)} /></Field>
      {F.rush && <label className="check rushcheck"><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} /> <Icon name="bolt" /><b>{t('rush_order')}</b> <small className="muted">{t('rush_hint')}</small></label>}
    </Sheet>
  );
}

/* ======================================================================= customer */
const RELATIONS = ['son', 'brother', 'father', 'husband', 'wife', 'daughter', 'mother', 'other'] as const;

/** Inches / centimetres switch. Values are always kept in inches. */
export function UnitSwitch({ unit, onChange }: { unit: 'in' | 'cm'; onChange: (u: 'in' | 'cm') => void }) {
  const { t } = useLang();
  return (
    <span className="seg" role="group" aria-label={t('unit_setting')}>
      {(['in', 'cm'] as const).map((u) => <button key={u} type="button" className={unit === u ? 'on' : ''} aria-pressed={unit === u} onClick={() => onChange(u)}>{t(`unit_${u}`)}</button>)}
    </span>
  );
}

function CustomerForm({ id, returnToOrder }: { id: string | null; returnToOrder?: boolean }) {
  const st = useStore();
  const { data, close, open, ask, canManage } = st;
  const { lang, t } = useLang();
  const existing = id ? data.customers.find((x) => x.id === id) : null;
  const [c, setC] = useState<Customer>(() => (existing ? JSON.parse(JSON.stringify({ family: [], measure_log: [], email: '', ...existing })) : newCustomer()));
  const [member, setMember] = useState('');
  const [unit, setUnit] = useState<'in' | 'cm'>(data.shop.settings.unit || 'in');
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState<{ name: string; relation: string } | null>(null);
  const [showLog, setShowLog] = useState(false);
  const F = usePlatform().features;
  const mine = member ? c.family?.find((m) => m.id === member)?.measurements || {} : c.measurements;
  const holder = { measurements: mine };
  const G = data.shop.settings.garments.filter((g) => g.active || hasMeasurements(holder, g.key));
  const [tab, setTab] = useState(() => G.find((g) => hasMeasurements(existing, g.key))?.key || G[0]?.key || 'sk');
  const [busy, setBusy] = useState(false);
  const orders = id ? data.orders.filter((o) => o.customer_id === id).sort((a, b) => b.no - a.no) : [];
  const who = member ? c.family?.find((m) => m.id === member)?.name || '' : c.name || t('family_self');
  const log = (c.measure_log || []).filter((e) => e.member === member && e.garment === tab);

  const setVals = (g: string, vals: Record<string, string>) => setC((x) => {
    if (!member) return { ...x, measurements: { ...x.measurements, [g]: vals } };
    return { ...x, family: (x.family || []).map((m) => (m.id === member ? { ...m, measurements: { ...m.measurements, [g]: vals } } : m)) };
  });
  const setM = (g: string, k: string, v: string) => {
    setTyped((x) => ({ ...x, [`${member}|${unit}|${g}|${k}`]: v }));
    setVals(g, { ...(mine[g] || {}), [k]: saveMeasure(v, unit) });
  };
  const shown = (g: string, k: string) => typed[`${member}|${unit}|${g}|${k}`] ?? showMeasure(mine[g]?.[k], unit);
  const addMember = () => {
    if (!adding?.name.trim()) return st.toast(t('required'), true);
    const m = { id: uid(), name: adding.name.trim(), relation: adding.relation, measurements: {} };
    setC((x) => ({ ...x, family: [...(x.family || []), m] }));
    setMember(m.id); setAdding(null);
  };
  const removeMember = (mid: string) => ask(t('confirm_delete'), t('yes_delete'), () => {
    setC((x) => ({ ...x, family: (x.family || []).filter((m) => m.id !== mid) }));
    setMember('');
  });
  const save = async () => {
    if (!c.name.trim()) return st.toast(t('required'), true);
    setBusy(true);
    const r = await st.saveCustomer({ ...c, name: c.name.trim(), phone: c.phone.trim(), email: (c.email || '').trim() });
    setBusy(false);
    if (r) {
      setTyped({});
      if (returnToOrder) open({ kind: 'newOrder', customerId: c.id });
      else if (!id) open({ kind: 'customer', id: c.id });
      else setC((x) => ({ ...x, measure_log: r.measure_log || x.measure_log }));
    }
  };
  const del = () => ask(orders.length ? t('cust_delete_with_orders', { n: orders.length }) : t('confirm_delete'), t('yes_delete'), async () => { await st.deleteCustomer(c.id); close(); });

  return (
    <Sheet wide onClose={close} kicker={id ? t('cust_profile') : t('new_customer')} title={id ? existing?.name : t('cust_new_title')}
      foot={<>
        {id && canManage && <button className="btn danger push-end" onClick={del}>{t('delete')}</button>}
        {id ? <>
          <button className="btn" onClick={() => open({ kind: 'measureSlip', customerId: c.id })}><Icon name="print" />{t('measure_slip')}</button>
          <button className="btn" onClick={() => open({ kind: 'newOrder', customerId: c.id })}>{t('new_order')}</button>
        </> : <button className="btn" onClick={close}>{t('cancel')}</button>}
        <button className="btn primary" disabled={busy} onClick={save}>{t('save')}</button>
      </>}>
      <div className="f2">
        <Field label={t('cust_name')} id="cf-n"><input id="cf-n" value={c.name} autoFocus={!id} onChange={(e) => setC({ ...c, name: e.target.value })} /></Field>
        <Field label={t('phone')} id="cf-p"><input id="cf-p" dir="ltr" inputMode="tel" placeholder="03xx-xxxxxxx" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} /></Field>
      </div>
      <div className="f3">
        <Field label={t('address')} id="cf-a"><input id="cf-a" value={c.address} onChange={(e) => setC({ ...c, address: e.target.value })} /></Field>
        <Field label={t('email_opt')} id="cf-e"><input id="cf-e" dir="ltr" type="email" inputMode="email" value={c.email || ''} onChange={(e) => setC({ ...c, email: e.target.value })} /></Field>
        <Field label={t('notes')} id="cf-no"><input id="cf-no" value={c.notes} placeholder={t('cust_notes_ph')} onChange={(e) => setC({ ...c, notes: e.target.value })} /></Field>
      </div>

      {F.family && !(c.family || []).length && !adding && (
        <button type="button" className="linkbtn small famlink" onClick={() => setAdding({ name: '', relation: 'son' })}><Icon name="plus" />{t('family_add_hint')}</button>
      )}
      {F.family && ((c.family || []).length > 0 || adding) && <>
      <div className="section-label">{t('family')}</div>
      <div className="family" role="tablist" aria-label={t('family')}>
        <button role="tab" aria-selected={member === ''} className={member === '' ? 'on' : ''} onClick={() => setMember('')}>{c.name.trim() ? <>{c.name} <small>{t('family_self')}</small></> : t('family_self')}</button>
        {(c.family || []).map((m) => (
          <button key={m.id} role="tab" aria-selected={member === m.id} className={member === m.id ? 'on' : ''} onClick={() => setMember(m.id)}>
            {m.name} <small>{t(`rel_${m.relation}` as 'rel_son')}</small>
          </button>
        ))}
        {!adding && <button className="add" onClick={() => setAdding({ name: '', relation: 'son' })}><Icon name="plus" />{t('family_add')}</button>}
      </div>
      {adding && (
        <div className="f3 famadd">
          <Field label={t('member_name')} id="fm-n"><input id="fm-n" autoFocus value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && addMember()} /></Field>
          <Field label={t('relation')} id="fm-r">
            <select id="fm-r" value={adding.relation} onChange={(e) => setAdding({ ...adding, relation: e.target.value })}>
              {RELATIONS.map((r) => <option key={r} value={r}>{t(`rel_${r}`)}</option>)}
            </select>
          </Field>
          <div className="btns-end"><button className="btn sm" onClick={() => setAdding(null)}>{t('cancel')}</button><button className="btn primary sm" onClick={addMember}>{t('add')}</button></div>
        </div>
      )}
      </>}

      <div className="section-label row-between">
        <span>{(c.family || []).length ? t('measurements_for', { name: who, u: t(`unit_${unit}`) }) : t('measurements_unit', { u: t(`unit_${unit}`) })}</span>
        <span className="row-gap">
          {member && <button className="linkbtn small" onClick={() => removeMember(member)}>{t('remove_member')}</button>}
          <UnitSwitch unit={unit} onChange={setUnit} />
        </span>
      </div>
      <div className="mtabs" role="tablist">
        {G.map((g) => (
          <button key={g.key} role="tab" aria-selected={tab === g.key} className={tab === g.key ? 'on' : ''} onClick={() => setTab(g.key)}>
            {g[lang]}{hasMeasurements(holder, g.key) && <span className="dot" aria-hidden="true" />}
          </button>
        ))}
      </div>
      {G.filter((g) => g.key === tab).map((g) => (
        <div key={g.key + member} className="mgrid">
          {g.fields.map((f) => (
            <Field key={f.key} label={f[lang]} id={`m-${g.key}-${f.key}`}>
              <input id={`m-${g.key}-${f.key}`} inputMode="decimal" dir="ltr" value={shown(g.key, f.key)} onChange={(e) => setM(g.key, f.key, e.target.value.replace(/[^\d./]/g, ''))} />
            </Field>
          ))}
        </div>
      ))}
      {id && F.measure_history && (
        <div className="mhist">
          <button className="linkbtn small" aria-expanded={showLog} onClick={() => setShowLog(!showLog)}>
            <Icon name="clock" />{t('measure_history')} ({log.length})
          </button>
          {showLog && (log.length ? log.map((e, n) => {
            const g = garmentOf(data.shop.settings.garments, e.garment);
            return (
              <div key={n} className="hrow">
                <div className="h"><b>{fmtDate(e.at.slice(0, 10), lang, true)}</b>
                  <button className="linkbtn small" onClick={() => { setTyped({}); setVals(e.garment, { ...e.values }); }}>{t('use_these')}</button></div>
                <div className="vals">{g.fields.filter((f) => String(e.values[f.key] || '').trim()).map((f) => (
                  <span key={f.key}>{f[lang]} <b className="ltr-num">{showMeasure(e.values[f.key], unit)}</b>{String(e.values[f.key]) !== String(mine[e.garment]?.[f.key] || '') && <i className="chg" aria-label="changed">•</i>}</span>
                ))}</div>
              </div>
            );
          }) : <p className="muted small">{t('history_empty')}</p>)}
        </div>
      )}
      {id && (
        <>
          <div className="section-label">{t('order_history')}</div>
          <div className="panel"><div className="list">
            {orders.length ? orders.map((o) => (
              <button key={o.id} className="row compact" onClick={() => open({ kind: 'order', id: o.id })}>
                <span className="r-main"><strong>#{o.no || '…'} · {fmtDate(o.booking_date, lang, true)}</strong><small>{o.items.map((i) => `${i.qty} × ${garmentOf(data.shop.settings.garments, i.garment)[lang]}${i.member ? ` (${memberName(c, i.member)})` : ''}`).join(', ')}</small></span>
                <StatusPill s={o.status} />
              </button>
            )) : <div className="empty">{t('no_orders')}</div>}
          </div></div>
        </>
      )}
    </Sheet>
  );
}

/* ======================================================================= karigar */
function KarigarForm({ id }: { id: string | null }) {
  const st = useStore();
  const { data, close, open, ask, canManage, demo } = st;
  const { lang, t } = useLang();
  const ex = id ? data.karigars.find((k) => k.id === id) : null;
  const G = data.shop.settings.garments.filter((g) => g.active);
  const [k, setK] = useState<Karigar>(() => ex
    ? { skill: 'stitching', wage_type: 'piece', salary: 0, ...ex, rates: { ...ex.rates } }
    : { id: uid(), name: '', phone: '', active: true, skill: 'stitching', wage_type: 'piece', salary: 0, rates: Object.fromEntries(G.map((g) => [g.key, Math.round(g.rate * 0.25)])) });
  const [entry, setEntry] = useState<{ kind: 'advance' | 'payout'; amount: string; note: string } | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const F = usePlatform().features;
  const current = id ? data.orders.filter((o) => o.karigar_id === id && o.status !== 'delivered') : [];
  const month = monthRange(0);
  const w = ex ? karigarWages(k, data.orders, data.karigar_ledger, month) : null;
  const ledger = id ? data.karigar_ledger.filter((e) => e.karigar_id === id).sort((a, b) => b.on_date.localeCompare(a.on_date)).slice(0, 12) : [];
  const save = async () => { if (!k.name.trim()) return st.toast(t('required'), true); await st.saveKarigar({ ...k, name: k.name.trim() }); close(); };
  const addEntry = async () => {
    const a = Math.round(Number(entry?.amount || (entry?.kind === 'payout' && w ? Math.max(0, w.net) : 0)));
    if (!entry || !(a > 0)) return st.toast(t('required'), true);
    await st.addLedger({ karigar_id: k.id, kind: entry.kind, amount: a, on_date: todayISO(), note: entry.note.trim() });
    setEntry(null);
  };
  const invite = async () => {
    const e = loginEmail.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) return st.toast(t('required'), true);
    if (demo) { st.toast(t('invite_sent')); setLoginEmail(''); return; }
    try { await st.backend.invite(e, 'karigar', k.id); st.toast(t('invite_sent')); setLoginEmail(''); } catch (er) { st.toast(t('error_generic') + ` (${er instanceof Error ? er.message : ''})`, true); }
  };
  return (
    <Sheet wide={!!ex} onClose={close} kicker={t('karigar')} title={ex ? ex.name : t('karigar_new')}
      foot={<>
        {ex && canManage && <button className="btn danger push-end" onClick={() => ask(t('confirm_delete'), t('yes_delete'), async () => { await st.deleteKarigar(k.id); close(); })}>{t('delete')}</button>}
        <button className="btn" onClick={close}>{t('cancel')}</button>
        {canManage && <button className="btn primary" onClick={save}>{t('save')}</button>}
      </>}>
      <div className={ex ? 'dgrid' : ''}>
        <div>
          <div className="f2">
            <Field label={t('cust_name')} id="kf-n"><input id="kf-n" value={k.name} onChange={(e) => setK({ ...k, name: e.target.value })} /></Field>
            <Field label={t('phone')} id="kf-p"><input id="kf-p" dir="ltr" inputMode="tel" value={k.phone} onChange={(e) => setK({ ...k, phone: e.target.value })} /></Field>
          </div>
          <div className="f2">
            <Field label={t('skill')} id="kf-s">
              <select id="kf-s" value={k.skill} onChange={(e) => setK({ ...k, skill: e.target.value as KarigarSkill })}>
                {KARIGAR_SKILLS.map((s) => <option key={s} value={s}>{t(`sk_${s}`)}</option>)}
              </select>
            </Field>
            <Field label={t('wage_type')} id="kf-w">
              <select id="kf-w" value={k.wage_type} onChange={(e) => setK({ ...k, wage_type: e.target.value as 'piece' | 'monthly' })}>
                <option value="piece">{t('wage_piece')}</option><option value="monthly">{t('wage_monthly')}</option>
              </select>
            </Field>
          </div>
          {k.wage_type === 'monthly' ? (
            <Field label={t('salary')} id="kf-sal"><input id="kf-sal" inputMode="numeric" dir="ltr" value={k.salary || ''} onChange={(e) => setK({ ...k, salary: Number(e.target.value.replace(/[^\d]/g, '')) || 0 })} /></Field>
          ) : (
            <>
              <div className="section-label">{t('rate_per_piece')}</div>
              <div className="mgrid">
                {G.map((g) => (
                  <Field key={g.key} label={g[lang]} id={`kr-${g.key}`}>
                    <input id={`kr-${g.key}`} inputMode="numeric" dir="ltr" value={k.rates[g.key] ?? 0} onChange={(e) => setK({ ...k, rates: { ...k.rates, [g.key]: Number(e.target.value.replace(/[^\d]/g, '')) || 0 } })} />
                  </Field>
                ))}
              </div>
            </>
          )}
          <label className="check"><input type="checkbox" checked={k.active} onChange={(e) => setK({ ...k, active: e.target.checked })} /> {t('active')}</label>
          {ex && canManage && F.karigar_login && (
            <div className="karlogin">
              <div className="section-label">{t('karigar_login')} {ex.user_id && <span className="pill ok">{t('karigar_linked')}</span>}</div>
              <p className="hint">{t('karigar_login_hint')}</p>
              <div className="payadd">
                <input dir="ltr" type="email" placeholder="karigar@email.com" aria-label={t('email')} value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} />
                <button className="btn sm" onClick={invite}>{t('staff_invite')}</button>
              </div>
            </div>
          )}
        </div>
        {ex && w && (
          <div>
            {F.karigar_wages && <div className="money">
              <div className="ln"><span>{t('earned')} · {fmtMonth(month.start, lang)}</span><b className="num">{rs(w.earned)}</b></div>
              {k.wage_type !== 'monthly' && <div className="ln sub"><span>{t('done_month')}</span><span className="num">{w.done}</span></div>}
              <div className="ln"><span>{t('advances')}</span><span className="num">- {rs(w.advances)}</span></div>
              <div className="ln"><span>{t('paid_out')}</span><span className="num">- {rs(w.paid)}</span></div>
              <div className="ln big"><span>{w.net < 0 ? t('advance_left') : t('net_due')}</span><span className={`num ${w.net > 0 ? 'due' : 'ok'}`}>{rs(Math.abs(w.net))}</span></div>
              {canManage && (entry ? (
                <div className="payadd">
                  <input inputMode="numeric" aria-label={t('amount')} autoFocus placeholder={entry.kind === 'payout' ? String(Math.max(0, w.net)) : '0'} value={entry.amount} onChange={(e) => setEntry({ ...entry, amount: e.target.value.replace(/[^\d]/g, '') })} />
                  <input aria-label={t('notes')} placeholder={t('notes')} value={entry.note} onChange={(e) => setEntry({ ...entry, note: e.target.value })} />
                  <button className="btn primary sm" onClick={addEntry}>{entry.kind === 'advance' ? t('give_advance') : t('pay_wages')}</button>
                </div>
              ) : (
                <div className="row-gap">
                  <button className="btn sm" onClick={() => setEntry({ kind: 'advance', amount: '', note: '' })}>{t('give_advance')}</button>
                  <button className="btn sm primary" onClick={() => setEntry({ kind: 'payout', amount: '', note: '' })}>{t('pay_wages')}</button>
                </div>
              ))}
              {ledger.length > 0 && <div className="paylist">{ledger.map((e) => (
                <div key={e.id}><span>{fmtDate(e.on_date, lang)} · {t(`kind_${e.kind}`)}{e.note ? ` · ${e.note}` : ''}</span><span className="num">{rs(e.amount)}
                  {canManage && <button className="x tiny" aria-label={t('delete')} onClick={() => ask(t('confirm_delete'), t('yes_delete'), () => st.deleteLedger(e.id))}><Icon name="close" /></button>}</span></div>
              ))}</div>}
            </div>}
            <div className="section-label">{t('current_orders')}</div>
            <div className="panel"><div className="list">
              {current.length ? current.map((o) => (
                <button key={o.id} className="row compact" onClick={() => open({ kind: 'order', id: o.id })}>
                  <span className="r-main"><strong>#{o.no || '…'} · {data.customers.find((c) => c.id === o.customer_id)?.name}</strong><small>{fmtDate(o.delivery_date, lang)}</small></span>
                  <StatusPill s={o.status} />
                </button>
              )) : <div className="empty">{t('karigar_none_orders')}</div>}
            </div></div>
          </div>
        )}
      </div>
    </Sheet>
  );
}

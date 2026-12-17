'use client';
import { useMemo, useState } from 'react';
import { fmtDate, inRange, monthRange, rs, todayISO, uid, type InventoryItem, type Payment, type Sale, type SaleLine } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { Field, Icon, Sheet } from '@/components/ui';
import { matchCustomer } from '@/components/Modals';
import { useFeature } from '@/lib/platform';

const CATS = ['fabric', 'accessory', 'ready', 'other'] as const;
const UNITS = ['meter', 'yard', 'piece', 'set'] as const;
const blank = (): InventoryItem => ({ id: uid(), name: '', category: 'fabric', unit: 'meter', sku: '', qty: 0, cost: 0, price: 0, low_at: 0, active: true });
const n2 = (v: string) => v.replace(/[^\d.]/g, '');

export default function Stock() {
  const on = useFeature('stock');
  const { t } = useLang();
  if (!on) return <div className="empty">{t('feature_off')}</div>;
  return <StockPage />;
}

function StockPage() {
  const st = useStore();
  const { data, canManage, ask } = st;
  const { lang, t } = useLang();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('all');
  const [edit, setEdit] = useState<InventoryItem | null>(null);
  const [move, setMove] = useState<{ item: InventoryItem; kind: 'purchase' | 'use' | 'adjust'; qty: string; note: string } | null>(null);
  const [selling, setSelling] = useState(false);
  const [receipt, setReceipt] = useState<Sale | null>(null);

  const list = useMemo(() => data.inventory
    .filter((i) => (cat === 'all' || i.category === cat) && (!q.trim() || `${i.name} ${i.sku}`.toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)), [data.inventory, q, cat]);
  const value = data.inventory.reduce((a, i) => a + Math.max(0, i.qty) * i.cost, 0);
  const low = data.inventory.filter((i) => i.active && i.low_at > 0 && i.qty <= i.low_at).length;
  const m = monthRange(0);
  const salesMonth = data.sales.filter((s) => inRange(s.sold_on, m)).reduce((a, s) => a + s.total, 0);

  const saveMove = async () => {
    if (!move) return;
    const v = Number(move.qty);
    if (!v) return st.toast(t('required'), true);
    const qty = move.kind === 'use' ? -Math.abs(v) : move.kind === 'purchase' ? Math.abs(v) : v - move.item.qty;
    if (qty === 0) { setMove(null); return; }
    await st.moveStock(move.item.id, qty, move.kind, move.note.trim());
    setMove(null);
  };

  return (
    <>
      <div className="page-head">
        <div><h1>{t('stock_title')}</h1><p className="sub">{t('stock_sub')}</p></div>
        <div className="head-actions">
          {canManage && <button className="btn" onClick={() => setEdit(blank())}><Icon name="plus" />{t('new_item')}</button>}
          <button className="btn primary" onClick={() => setSelling(true)}><Icon name="cart" />{t('new_sale')}</button>
        </div>
      </div>
      <div className="stats">
        <div className="stat"><span className="v num">{data.inventory.filter((i) => i.active).length}</span><span className="l">{t('items_n', { n: '' }).trim()}</span></div>
        {canManage && <div className="stat"><span className="v num">{rs(value)}</span><span className="l">{t('stock_value')}</span></div>}
        <div className={`stat ${low ? 'alert' : ''}`}><span className="v num">{low}</span><span className="l">{t('low_stock')}</span></div>
        <div className="stat"><span className="v num">{rs(salesMonth)}</span><span className="l">{t('sales_month')}</span></div>
      </div>
      <div className="toolbar">
        <label className="search"><Icon name="search" /><input placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('search')} /></label>
      </div>
      <div className="tabs">
        {['all', ...CATS].map((c) => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c === 'all' ? t('f_all') : t(`cat_${c}` as 'cat_fabric')}</button>)}
      </div>
      <div className="cols">
        <section className="panel">
          <div className="list">
            {list.length ? list.map((i) => {
              const isLow = i.low_at > 0 && i.qty <= i.low_at;
              return (
                <div key={i.id} className={`row compact static stockrow ${i.active ? '' : 'dim'}`}>
                  <button className="r-main plain" onClick={() => canManage && setEdit({ ...i })}>
                    <strong>{i.name} {i.sku && <span className="muted small ltr-num">{i.sku}</span>}</strong>
                    <small>{t(`cat_${i.category}` as 'cat_fabric')} · {t('sale_price')} {rs(i.price)}/{t(`u_${i.unit}`)}</small>
                  </button>
                  <span className="row-gap">
                    <b className={`num qty ${isLow ? 'due' : ''}`}>{i.qty} <small>{t(`u_${i.unit}`)}</small></b>
                    {canManage && <>
                      <button className="btn sm" onClick={() => setMove({ item: i, kind: 'purchase', qty: '', note: '' })}>{t('stock_in')}</button>
                      <button className="btn sm" onClick={() => setMove({ item: i, kind: 'use', qty: '', note: '' })}>{t('stock_out')}</button>
                    </>}
                  </span>
                </div>
              );
            }) : <div className="empty">{t('no_items')}</div>}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head"><h2>{t('sales_recent')}</h2></div>
          <div className="list">
            {data.sales.length ? data.sales.slice(0, 25).map((s) => {
              const c = s.customer_id ? data.customers.find((x) => x.id === s.customer_id) : null;
              return (
                <button key={s.id} className="row compact" onClick={() => setReceipt(s)}>
                  <span className="r-main"><strong>{t('sale_no', { n: s.no })} · {c?.name || t('walk_in')}</strong><small>{fmtDate(s.sold_on, lang)} · {t(`m_${s.method}`)} · {s.items.map((l) => `${l.qty} ${l.name}`).join(', ')}</small></span>
                  <span className="r-amt num">{rs(s.total)}</span>
                </button>
              );
            }) : <div className="empty">{t('no_sales')}</div>}
          </div>
        </section>
      </div>

      {edit && (
        <Sheet onClose={() => setEdit(null)} kicker={t('nav_stock')} title={edit.name || t('new_item')}
          foot={<>
            {data.inventory.some((x) => x.id === edit.id) && <button className="btn danger push-end" onClick={() => ask(t('confirm_delete'), t('yes_delete'), async () => { await st.deleteItem(edit.id); setEdit(null); })}>{t('delete')}</button>}
            <button className="btn" onClick={() => setEdit(null)}>{t('cancel')}</button>
            <button className="btn primary" onClick={async () => { if (!edit.name.trim()) return st.toast(t('required'), true); await st.saveItem({ ...edit, name: edit.name.trim() }); setEdit(null); }}>{t('save')}</button>
          </>}>
          <Field label={t('item_name')} id="it-n"><input id="it-n" autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <div className="f3">
            <Field label={t('category')} id="it-c"><select id="it-c" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value as InventoryItem['category'] })}>{CATS.map((c) => <option key={c} value={c}>{t(`cat_${c}` as 'cat_fabric')}</option>)}</select></Field>
            <Field label={t('unit_label')} id="it-u"><select id="it-u" value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value as InventoryItem['unit'] })}>{UNITS.map((u) => <option key={u} value={u}>{t(`u_${u}`)}</option>)}</select></Field>
            <Field label={t('sku')} id="it-s"><input id="it-s" dir="ltr" value={edit.sku} onChange={(e) => setEdit({ ...edit, sku: e.target.value })} /></Field>
          </div>
          <div className="f3">
            <Field label={t('cost_price')} id="it-co"><input id="it-co" inputMode="decimal" dir="ltr" value={edit.cost || ''} onChange={(e) => setEdit({ ...edit, cost: Number(n2(e.target.value)) || 0 })} /></Field>
            <Field label={t('sale_price')} id="it-p"><input id="it-p" inputMode="decimal" dir="ltr" value={edit.price || ''} onChange={(e) => setEdit({ ...edit, price: Number(n2(e.target.value)) || 0 })} /></Field>
            <Field label={t('low_at')} id="it-l"><input id="it-l" inputMode="decimal" dir="ltr" value={edit.low_at || ''} onChange={(e) => setEdit({ ...edit, low_at: Number(n2(e.target.value)) || 0 })} /></Field>
          </div>
          {!data.inventory.some((x) => x.id === edit.id) && (
            <Field label={t('in_stock')} id="it-q"><input id="it-q" inputMode="decimal" dir="ltr" value={edit.qty || ''} onChange={(e) => setEdit({ ...edit, qty: Number(n2(e.target.value)) || 0 })} /></Field>
          )}
          <label className="check"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> {t('active')}</label>
        </Sheet>
      )}

      {move && (
        <Sheet onClose={() => setMove(null)} kicker={`${move.item.name} · ${t('in_stock')} ${move.item.qty} ${t(`u_${move.item.unit}`)}`} title={move.kind === 'purchase' ? t('stock_in') : move.kind === 'use' ? t('stock_out') : t('edit')}
          foot={<><button className="btn" onClick={() => setMove(null)}>{t('cancel')}</button><button className="btn primary" onClick={saveMove}>{t('save')}</button></>}>
          <div className="tabs">
            {(['purchase', 'use', 'adjust'] as const).map((k) => <button key={k} className={move.kind === k ? 'on' : ''} onClick={() => setMove({ ...move, kind: k })}>{k === 'purchase' ? t('stock_in') : k === 'use' ? t('stock_out') : t('in_stock')}</button>)}
          </div>
          <div className="f2">
            <Field label={`${move.kind === 'adjust' ? t('in_stock') : t('qty')} (${t(`u_${move.item.unit}`)})`} id="mv-q"><input id="mv-q" autoFocus inputMode="decimal" dir="ltr" value={move.qty} onChange={(e) => setMove({ ...move, qty: n2(e.target.value) })} /></Field>
            <Field label={t('notes')} id="mv-n"><input id="mv-n" value={move.note} onChange={(e) => setMove({ ...move, note: e.target.value })} /></Field>
          </div>
        </Sheet>
      )}

      {selling && <SaleForm onClose={() => setSelling(false)} onDone={(s) => { setSelling(false); setReceipt(s); }} />}
      {receipt && <SaleReceipt sale={receipt} onClose={() => setReceipt(null)} />}
    </>
  );
}

function SaleForm({ onClose, onDone }: { onClose: () => void; onDone: (s: Sale) => void }) {
  const st = useStore();
  const { data } = st;
  const { t } = useLang();
  const items = data.inventory.filter((i) => i.active);
  const [lines, setLines] = useState<(SaleLine & { key: string })[]>([]);
  const [pick, setPick] = useState('');
  const [discount, setDiscount] = useState('');
  const [method, setMethod] = useState<Payment['method']>('cash');
  const [cq, setCq] = useState('');
  const [cid, setCid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sub = lines.reduce((a, l) => a + l.qty * l.price, 0);
  const total = Math.max(0, sub - (Number(discount) || 0));
  const c = cid ? data.customers.find((x) => x.id === cid) : null;
  const custs = cq.trim() ? data.customers.filter((x) => matchCustomer(x, cq)).slice(0, 6) : [];
  const add = (id: string) => {
    const it = items.find((i) => i.id === id);
    if (!it) return;
    setLines((x) => x.some((l) => l.item_id === id) ? x.map((l) => (l.item_id === id ? { ...l, qty: l.qty + 1 } : l)) : [...x, { key: uid(), item_id: it.id, name: it.name, qty: 1, price: it.price }]);
    setPick('');
  };
  const upd = (k: string, p: Partial<SaleLine>) => setLines((x) => x.map((l) => (l.key === k ? { ...l, ...p } : l)));
  const save = async () => {
    const ls = lines.filter((l) => l.qty > 0).map(({ key: _k, ...l }) => l);
    if (!ls.length) return st.toast(t('required'), true);
    setBusy(true);
    const s = await st.createSale({ customer_id: cid, items: ls, discount: Number(discount) || 0, method, sold_on: todayISO(), note: '' });
    setBusy(false);
    if (s) onDone(s);
  };
  return (
    <Sheet wide onClose={onClose} kicker={t('nav_stock')} title={t('new_sale')}
      foot={<><button className="btn" onClick={onClose}>{t('cancel')}</button><button className="btn primary" disabled={busy} onClick={save}>{t('sale_save')} · {rs(total)}</button></>}>
      <Field label={t('pick_item')} id="sl-p">
        <select id="sl-p" value={pick} onChange={(e) => add(e.target.value)}>
          <option value="">+ {t('pick_item')}</option>
          {items.map((i) => <option key={i.id} value={i.id}>{i.name} · {rs(i.price)}/{t(`u_${i.unit}`)} ({i.qty})</option>)}
        </select>
      </Field>
      {lines.map((l) => {
        const it = items.find((i) => i.id === l.item_id);
        return (
          <div key={l.key} className="saleline">
            <b>{l.name}</b>
            <Field label={`${t('qty')}${it ? ` (${t(`u_${it.unit}`)})` : ''}`}><input inputMode="decimal" dir="ltr" value={l.qty} onChange={(e) => upd(l.key, { qty: Number(n2(e.target.value)) || 0 })} /></Field>
            <Field label={t('rate')}><input inputMode="decimal" dir="ltr" value={l.price} onChange={(e) => upd(l.key, { price: Number(n2(e.target.value)) || 0 })} /></Field>
            <span className="num">{rs(l.qty * l.price)}</span>
            <button className="x" aria-label={t('remove')} onClick={() => setLines((x) => x.filter((y) => y.key !== l.key))}><Icon name="close" /></button>
          </div>
        );
      })}
      <div className="totalbar"><span>{t('total')}</span><span className="num">{rs(total)}</span></div>
      <div className="f3">
        <Field label={t('discount')} id="sl-d"><input id="sl-d" inputMode="numeric" value={discount} placeholder="0" onChange={(e) => setDiscount(e.target.value.replace(/[^\d]/g, ''))} /></Field>
        <Field label={t('method')} id="sl-m"><select id="sl-m" value={method} onChange={(e) => setMethod(e.target.value as Payment['method'])}>{(['cash', 'jazzcash', 'easypaisa', 'bank'] as const).map((m) => <option key={m} value={m}>{t(`m_${m}`)}</option>)}</select></Field>
        <Field label={t('slip_customer')} id="sl-c">
          <input id="sl-c" placeholder={t('walk_in')} value={c ? c.name : cq} onChange={(e) => { setCq(e.target.value); setCid(null); }} />
        </Field>
      </div>
      {!c && custs.length > 0 && <div className="custpick">{custs.map((x) => <button key={x.id} onClick={() => { setCid(x.id); setCq(''); }}><b>{x.name}</b><span className="ltr-num">{x.phone}</span></button>)}</div>}
    </Sheet>
  );
}

function SaleReceipt({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  const st = useStore();
  const { data, canManage, ask } = st;
  const { lang, t } = useLang();
  const s = data.shop;
  const c = sale.customer_id ? data.customers.find((x) => x.id === sale.customer_id) : null;
  const sub = sale.items.reduce((a, l) => a + l.qty * l.price, 0);
  return (
    <Sheet onClose={onClose} kicker={t('sale_no', { n: sale.no })} title={t('receipt')}
      foot={<>
        {canManage && <button className="btn danger push-end" onClick={() => ask(t('confirm_delete'), t('yes_delete'), async () => { await st.deleteSale(sale.id); onClose(); })}>{t('delete')}</button>}
        <button className="btn" onClick={onClose}>{t('close')}</button>
        <button className="btn primary" onClick={() => { try { window.print(); } catch {} }}><Icon name="print" />{t('print')}</button>
      </>}>
      <div className="slip-wrap print-target">
        <div className={`slip w${s.settings.slipSize || '80'}`}>
          <h3 className="slip-shop">{s.name}</h3>
          <div className="c muted">{s.address}<br />{s.phone}</div>
          <hr />
          <table><tbody>
            <tr><td>{t('receipt')}</td><td className="r"><b>#{sale.no}</b></td></tr>
            <tr><td>{t('slip_date')}</td><td className="r">{fmtDate(sale.sold_on, lang, true)}</td></tr>
            <tr><td>{t('slip_customer')}</td><td className="r">{c?.name || t('walk_in')}</td></tr>
          </tbody></table>
          <hr />
          <table><tbody>{sale.items.map((l, i) => <tr key={i}><td>{l.qty} × {l.name}<br /><span className="muted">{rs(l.price)}</span></td><td className="r">{rs(l.qty * l.price)}</td></tr>)}</tbody></table>
          <hr />
          <table><tbody>
            {sale.discount > 0 && <><tr><td>{t('subtotal')}</td><td className="r">{rs(sub)}</td></tr><tr><td>{t('discount')}</td><td className="r">- {rs(sale.discount)}</td></tr></>}
            <tr className="big"><td>{t('total')}</td><td className="r">{rs(sale.total)}</td></tr>
            <tr><td>{t('method')}</td><td className="r">{t(`m_${sale.method}`)}</td></tr>
          </tbody></table>
        </div>
      </div>
    </Sheet>
  );
}

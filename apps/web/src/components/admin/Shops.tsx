'use client';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { DEFAULT_GARMENTS, garmentOf, type GarmentType } from '@fitnstyle/core';
import { Sheet } from '@/components/ui';
import { PayStatus } from './Overview';
import { ShopStatus, Search, ago, day, downloadCsv, fromDateInput, match, money, rpc, toDateInput, when } from './util';

export type ShopRow = {
  id: string; name: string; phone: string; city: string; address: string; plan: string; trial_ends_at: string | null; paid_until: string | null;
  suspended: boolean; created_at: string; owner_email: string; owner_name: string; members: number; customers: number; orders: number;
  orders_30d: number; revenue: number; last_order_at: string | null;
};

export function Shops({ openShop, reloadKey }: { openShop: (id: string) => void; reloadKey: number }) {
  const [rows, setRows] = useState<ShopRow[] | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [edit, setEdit] = useState<ShopRow | null>(null);
  const load = () => rpc<ShopRow[]>('admin_list_shops').then(setRows).catch((e) => setErr(e.message));
  useEffect(() => { void load(); }, [reloadKey]);

  const list = useMemo(() => (rows || []).filter((r) => {
    if (!match(q, r.name, r.owner_email, r.owner_name, r.phone, r.city)) return false;
    const now = Date.now();
    const paid = r.paid_until && new Date(r.paid_until).getTime() > now;
    const trial = !paid && r.trial_ends_at && new Date(r.trial_ends_at).getTime() > now;
    if (filter === 'paid') return !r.suspended && paid;
    if (filter === 'trial') return !r.suspended && trial;
    if (filter === 'expired') return !r.suspended && !paid && !trial;
    if (filter === 'suspended') return r.suspended;
    return true;
  }), [rows, q, filter]);

  if (err) return <p className="banner bad">{err}</p>;
  if (!rows) return <p className="sub">Loading…</p>;
  return (
    <>
      <div className="toolbar">
        <Search value={q} onChange={setQ} placeholder="Search shop, owner, phone, city" />
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter shops">
          <option value="all">All shops ({rows.length})</option><option value="paid">Paying</option><option value="trial">On trial</option>
          <option value="expired">Expired</option><option value="suspended">Suspended</option>
        </select>
        <button className="btn sm" onClick={() => downloadCsv('fitnstyle-shops', list)}>Export CSV</button>
      </div>
      <section className="panel scroll">
        <table className="atable">
          <thead><tr><th>Shop</th><th>Owner</th><th>Plan</th><th>Status</th><th>Users</th><th>Customers</th><th>Orders (30d)</th><th>Last order</th><th>Paid</th><th /></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <td><button className="linkbtn strong" onClick={() => openShop(r.id)}>{r.name}</button><br /><small>{r.city || '—'} · {r.phone || '—'}</small></td>
                <td><small>{r.owner_name ? `${r.owner_name}, ` : ''}{r.owner_email}</small><br /><small>Joined {day(r.created_at)}</small></td>
                <td>{r.plan}</td>
                <td><ShopStatus {...r} /></td>
                <td className="num">{r.members}</td>
                <td className="num">{r.customers}</td>
                <td className="num">{r.orders} ({r.orders_30d})</td>
                <td><small>{ago(r.last_order_at)}</small></td>
                <td className="num">{money(r.revenue)}</td>
                <td className="actions"><button className="btn sm" onClick={() => openShop(r.id)}>Open</button><button className="btn sm" onClick={() => setEdit(r)}>Manage</button></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={10} className="sub">No shops match.</td></tr>}
          </tbody>
        </table>
      </section>
      {edit && <Manage shop={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); void load(); }} />}
    </>
  );
}

/** Quick plan change: plan, extend by days, manual payment, suspend. */
function Manage({ shop, onClose, onSaved }: { shop: ShopRow; onClose: () => void; onSaved: () => void }) {
  const [plan, setPlan] = useState(shop.plan === 'trial' ? 'pro' : shop.plan);
  const [days, setDays] = useState('30');
  const [amount, setAmount] = useState('');
  const [err, setErr] = useState('');
  const save = async (suspend?: boolean) => {
    try {
      await rpc('admin_update_shop', {
        p_shop: shop.id, p_plan: suspend === undefined ? plan : null, p_extend_days: suspend === undefined ? Number(days) || 0 : 0,
        p_suspended: suspend === undefined ? null : suspend, p_amount: suspend === undefined ? Number(amount) || 0 : 0,
      });
      onSaved();
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <Sheet kicker="Manage shop" title={shop.name} onClose={onClose} foot={<>
      <button className="btn danger push-end" onClick={() => save(!shop.suspended)}>{shop.suspended ? 'Unsuspend' : 'Suspend'}</button>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className="btn primary" onClick={() => save()}>Save</button>
    </>}>
      {err && <p className="banner bad">{err}</p>}
      <div className="field"><label>Plan</label><select value={plan} onChange={(e) => setPlan(e.target.value)}><option value="starter">Starter</option><option value="pro">Pro</option><option value="plus">Shop Plus</option></select></div>
      <div className="field"><label>Extend by (days)</label><input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} /><span className="hint">30 for a month, 365 for a year, 0 to only change the plan.</span></div>
      <div className="field"><label>Amount received (Rs), for manual payments</label><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ one shop, in full */
type Detail = {
  shop: { id: string; name: string; phone: string; address: string; city: string; slip_note: string; plan: string; trial_ends_at: string | null;
    paid_until: string | null; suspended: boolean; created_at: string; settings: { garments?: GarmentType[] } };
  notes: string;
  members: { user_id: string; email: string; full_name: string; role: string; joined: string; last_sign_in_at: string | null; banned: boolean }[];
  invites: { email: string; role: string; created_at: string }[];
  counts: { customers: number; orders: number; open_orders: number; karigars: number; received: number; expenses: number };
  customers: { id: string; name: string; phone: string; address: string; notes: string; measurements: Record<string, Record<string, string>>; created_at: string; orders: number }[];
  orders: { id: string; no: number; customer: string; status: string; booking_date: string; delivery_date: string; items: { garment: string; qty: number; rate: number; style?: string }[];
    discount: number; notes: string; total: number; paid: number; karigar: string | null; created_at: string }[];
  karigars: { id: string; name: string; phone: string; active: boolean; rates: Record<string, number> }[];
  expenses: { category: string; amount: number; spent_on: string; note: string }[];
  subscriptions: { gateway: string; plan: string; period: string; amount: number; status: string; txn_ref: string; created_at: string; paid_at: string | null }[];
};

const TABS = ['Details', 'Members', 'Customers', 'Orders', 'Karigar & expenses', 'Billing'] as const;

export function ShopDetail({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Details');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const load = () => rpc<Detail>('admin_shop_detail', { p_shop: id }).then(setD).catch((e) => setErr(e.message));
  useEffect(() => { void load(); }, [id]);
  const garments = useMemo(() => [...(d?.shop.settings?.garments || []), ...DEFAULT_GARMENTS], [d]);

  return (
    <Sheet wide kicker="Shop" title={d?.shop.name || 'Loading…'} onClose={onClose}>
      {err && <p className="banner bad">{err}</p>}
      {d && (
        <>
          <div className="stats astats mini">
            <div className="stat"><span className="v num">{d.counts.customers}</span><span className="l">Customers</span></div>
            <div className="stat"><span className="v num">{d.counts.orders}</span><span className="l">Orders ({d.counts.open_orders} open)</span></div>
            <div className="stat"><span className="v num">{money(d.counts.received)}</span><span className="l">Received from customers</span></div>
            <div className="stat"><span className="v num">{money(d.counts.expenses)}</span><span className="l">Expenses</span></div>
          </div>
          <div className="tabs" role="tablist">{TABS.map((x) => <button key={x} role="tab" aria-selected={tab === x} className={tab === x ? 'on' : ''} onClick={() => { setTab(x); setQ(''); }}>{x}</button>)}</div>

          {tab === 'Details' && <EditShop d={d} onSaved={() => { void load(); onChanged(); }} />}

          {tab === 'Members' && (
            <div className="scroll"><table className="atable slim">
              <thead><tr><th>User</th><th>Role</th><th>Joined</th><th>Last sign-in</th></tr></thead>
              <tbody>
                {d.members.map((m) => <tr key={m.user_id}><td>{m.full_name ? <><b>{m.full_name}</b><br /></> : null}<small>{m.email}</small>{m.banned && <> <span className="pill s-late">Blocked</span></>}</td><td>{m.role}</td><td><small>{day(m.joined)}</small></td><td><small>{when(m.last_sign_in_at)}</small></td></tr>)}
                {d.invites.map((i) => <tr key={i.email}><td><small>{i.email}</small> <span className="pill s-cutting">Invited</span></td><td>{i.role}</td><td><small>{day(i.created_at)}</small></td><td>—</td></tr>)}
              </tbody>
            </table></div>
          )}

          {tab === 'Customers' && (
            <>
              <div className="toolbar"><Search value={q} onChange={setQ} placeholder="Search customers" /><button className="btn sm" onClick={() => downloadCsv(`${d.shop.name}-customers`, d.customers.map(({ measurements, ...c }) => ({ ...c, measurements })))}>Export CSV</button></div>
              <div className="scroll"><table className="atable slim">
                <thead><tr><th>Customer</th><th>Phone</th><th>Orders</th><th>Added</th><th /></tr></thead>
                <tbody>
                  {d.customers.filter((c) => match(q, c.name, c.phone, c.address)).map((c) => (
                    <Fragment key={c.id}>
                      <tr><td><b>{c.name}</b>{c.address && <><br /><small>{c.address}</small></>}</td><td className="num">{c.phone || '—'}</td><td className="num">{c.orders}</td><td><small>{day(c.created_at)}</small></td>
                        <td><button className="btn sm" onClick={() => setOpen(open === c.id ? null : c.id)}>{open === c.id ? 'Hide' : 'Measurements'}</button></td></tr>
                      {open === c.id && (
                        <tr><td colSpan={5}>
                          {Object.keys(c.measurements || {}).length === 0 && <span className="sub">No measurements saved.</span>}
                          {Object.entries(c.measurements || {}).map(([g, vals]) => {
                            const gt = garmentOf(garments, g);
                            return (
                              <div key={g} className="ameas"><b>{gt?.en || g}</b>
                                <div>{Object.entries(vals || {}).filter(([, v]) => v !== '' && v != null).map(([k, v]) => <span key={k}>{gt?.fields.find((f) => f.key === k)?.en || k}: <b className="num">{String(v)}</b></span>)}</div>
                              </div>
                            );
                          })}
                          {c.notes && <p className="sub">Notes: {c.notes}</p>}
                        </td></tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table></div>
              {d.counts.customers > d.customers.length && <p className="sub">Showing the newest {d.customers.length} of {d.counts.customers}.</p>}
            </>
          )}

          {tab === 'Orders' && (
            <>
              <div className="toolbar"><Search value={q} onChange={setQ} placeholder="Search orders, customers, status" /><button className="btn sm" onClick={() => downloadCsv(`${d.shop.name}-orders`, d.orders)}>Export CSV</button></div>
              <div className="scroll"><table className="atable slim">
                <thead><tr><th>#</th><th>Customer</th><th>Items</th><th>Status</th><th>Booked</th><th>Delivery</th><th>Karigar</th><th>Total</th><th>Paid</th><th>Due</th></tr></thead>
                <tbody>
                  {d.orders.filter((o) => match(q, o.no, o.customer, o.status, o.karigar)).map((o) => (
                    <tr key={o.id}><td className="num">{o.no}</td><td>{o.customer}</td>
                      <td><small>{o.items.map((i) => `${i.qty} × ${garmentOf(garments, i.garment)?.en || i.garment}`).join(', ') || '—'}</small></td>
                      <td><span className={`pill s-${o.status}`}>{o.status}</span></td><td><small>{day(o.booking_date)}</small></td><td><small>{day(o.delivery_date)}</small></td>
                      <td><small>{o.karigar || '—'}</small></td><td className="num">{money(o.total)}</td><td className="num">{money(o.paid)}</td><td className="num">{money(Number(o.total) - Number(o.paid))}</td></tr>
                  ))}
                </tbody>
              </table></div>
              {d.counts.orders > d.orders.length && <p className="sub">Showing the newest {d.orders.length} of {d.counts.orders}.</p>}
            </>
          )}

          {tab === 'Karigar & expenses' && (
            <div className="agrid">
              <section><h3>Karigar ({d.karigars.length})</h3>
                <table className="atable slim"><tbody>{d.karigars.map((k) => <tr key={k.id}><td><b>{k.name}</b><br /><small>{k.phone || '—'}</small></td><td>{k.active ? 'Active' : 'Inactive'}</td>
                  <td><small>{Object.entries(k.rates || {}).map(([g, r]) => `${garmentOf(garments, g)?.en || g}: ${money(r)}`).join(', ') || '—'}</small></td></tr>)}</tbody></table>
              </section>
              <section><h3>Expenses (newest {d.expenses.length})</h3>
                <table className="atable slim"><tbody>{d.expenses.map((e, i) => <tr key={i}><td><small>{day(e.spent_on)}</small></td><td>{e.category}<br /><small>{e.note}</small></td><td className="num">{money(e.amount)}</td></tr>)}</tbody></table>
              </section>
            </div>
          )}

          {tab === 'Billing' && (
            <div className="scroll"><table className="atable slim">
              <thead><tr><th>Date</th><th>Gateway</th><th>Plan</th><th>Amount</th><th>Status</th><th>Reference</th></tr></thead>
              <tbody>
                {d.subscriptions.map((s) => <tr key={s.txn_ref}><td><small>{when(s.created_at)}</small></td><td>{s.gateway}</td><td>{s.plan} {s.period}</td><td className="num">{money(s.amount)}</td><td><PayStatus s={s.status} /></td><td><small className="num">{s.txn_ref}</small></td></tr>)}
                {!d.subscriptions.length && <tr><td colSpan={6} className="sub">No subscription payments yet.</td></tr>}
              </tbody>
            </table></div>
          )}
        </>
      )}
    </Sheet>
  );
}

function EditShop({ d, onSaved }: { d: Detail; onSaved: () => void }) {
  const s = d.shop;
  const [f, setF] = useState({
    name: s.name, phone: s.phone, city: s.city, address: s.address, slip_note: s.slip_note, plan: s.plan,
    trial_ends_at: toDateInput(s.trial_ends_at), paid_until: toDateInput(s.paid_until), suspended: s.suspended, notes: d.notes,
  });
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value });
  const save = async () => {
    try {
      await rpc('admin_edit_shop', { p_shop: s.id, p_patch: { ...f, trial_ends_at: fromDateInput(f.trial_ends_at), paid_until: fromDateInput(f.paid_until) } });
      setMsg({ ok: true, t: 'Saved.' });
      onSaved();
    } catch (e) { setMsg({ ok: false, t: (e as Error).message }); }
  };
  return (
    <div className="aform">
      {msg && <p className={`banner ${msg.ok ? 'ok' : 'bad'}`}>{msg.t}</p>}
      <div className="agrid">
        <div className="field"><label htmlFor="es-n">Shop name</label><input id="es-n" value={f.name} onChange={set('name')} /></div>
        <div className="field"><label htmlFor="es-p">Phone</label><input id="es-p" value={f.phone} onChange={set('phone')} /></div>
        <div className="field"><label htmlFor="es-c">City</label><input id="es-c" value={f.city} onChange={set('city')} /></div>
        <div className="field"><label htmlFor="es-a">Address</label><input id="es-a" value={f.address} onChange={set('address')} /></div>
        <div className="field"><label htmlFor="es-pl">Plan</label><select id="es-pl" value={f.plan} onChange={set('plan')}><option value="trial">Trial</option><option value="starter">Starter</option><option value="pro">Pro</option><option value="plus">Shop Plus</option></select></div>
        <div className="field"><label htmlFor="es-t">Trial ends</label><input id="es-t" type="date" value={f.trial_ends_at} onChange={set('trial_ends_at')} /></div>
        <div className="field"><label htmlFor="es-u">Paid until</label><input id="es-u" type="date" value={f.paid_until} onChange={set('paid_until')} /><span className="hint">Leave empty for no paid plan.</span></div>
        <div className="field"><label htmlFor="es-s">Slip note</label><input id="es-s" value={f.slip_note} onChange={set('slip_note')} /></div>
      </div>
      <label className="check"><input type="checkbox" checked={f.suspended} onChange={set('suspended')} /> Suspended (the shop can only read its records)</label>
      <div className="field"><label htmlFor="es-no">Private notes (only admins see these)</label><textarea id="es-no" rows={3} value={f.notes} onChange={set('notes')} /></div>
      <p className="sub">Created {when(s.created_at)} · Shop ID <span className="num">{s.id}</span></p>
      <button className="btn primary" onClick={save}>Save changes</button>
    </div>
  );
}

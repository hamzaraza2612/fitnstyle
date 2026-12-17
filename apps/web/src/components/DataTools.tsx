'use client';
import { useRef, useState } from 'react';
import { uid, type Customer, type ShopData } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import type { Backup } from '@/lib/backend';
import { Field, Icon, Sheet } from './ui';

export function download(name: string, text: string, type: string) {
  const blob = new Blob([type.startsWith('text/csv') ? '\ufeff' + text : text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export function makeBackup(d: ShopData): Backup {
  const { role: _r, shop, ...rest } = d;
  return { app: 'fitnstyle', version: 1, exported_at: new Date().toISOString(), shop: { name: shop.name, phone: shop.phone, address: shop.address, city: shop.city, slip_note: shop.slip_note, settings: shop.settings }, ...rest };
}

function readBackup(text: string): Backup | null {
  try {
    const b = JSON.parse(text);
    // Older exports were the raw shop data; accept those too.
    if (b && Array.isArray(b.customers) && Array.isArray(b.orders)) {
      return { app: 'fitnstyle', version: 1, exported_at: b.exported_at || '', shop: b.shop || {}, customers: b.customers, karigars: b.karigars || [], orders: b.orders,
        payments: b.payments || [], expenses: b.expenses || [], karigar_ledger: b.karigar_ledger || [], inventory: b.inventory || [], sales: b.sales || [] };
    }
  } catch { /* not JSON */ }
  return null;
}

/** Download everything; restore from a file (owner only), adding to or replacing the shop's data. */
export function BackupPanel() {
  const st = useStore();
  const { data, role } = st;
  const { t } = useLang();
  const ref = useRef<HTMLInputElement>(null);
  const [b, setB] = useState<Backup | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const owner = role === 'owner';
  const pick = async (f?: File) => {
    if (!f) return;
    const x = readBackup(await f.text());
    if (!x) return st.toast(t('restore_bad'), true);
    setB(x); setMode('merge'); setTyped('');
  };
  const go = async () => {
    if (!b || typed.trim().toUpperCase() !== 'RESTORE') return st.toast(t('restore_type'), true);
    setBusy(true);
    const r = await st.restore(b, mode === 'replace');
    setBusy(false);
    if (r) setB(null);
  };
  return (
    <section className="panel" id="backup">
      <div className="panel-head"><div><h2>{t('backup_title')}</h2><p className="sub">{t('backup_sub')}</p></div></div>
      <div className="panel-body head-actions">
        <button className="btn primary" onClick={() => download(`fitnstyle-backup-${data.shop.name.replace(/[^\w]+/g, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(makeBackup(data)), 'application/json')}>
          <Icon name="download" />{t('backup_download')}
        </button>
        {owner ? <button className="btn" onClick={() => ref.current?.click()}><Icon name="upload" />{t('restore_btn')}</button> : <span className="hint">{t('restore_owner')}</span>}
        <input ref={ref} type="file" accept="application/json,.json" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {b && (
        <Sheet onClose={() => setB(null)} kicker={t('backup_title')} title={t('restore_btn')}
          foot={<><button className="btn" onClick={() => setB(null)}>{t('cancel')}</button><button className={`btn ${mode === 'replace' ? 'danger' : 'primary'}`} disabled={busy || typed.trim().toUpperCase() !== 'RESTORE'} onClick={go}>{t('restore_btn')}</button></>}>
          <p>{t('restore_found', { c: b.customers.length, o: b.orders.length, p: b.payments.length })}{b.exported_at ? ` · ${b.exported_at.slice(0, 10)}` : ''}</p>
          <label className="check"><input type="radio" name="rm" checked={mode === 'merge'} onChange={() => setMode('merge')} /> {t('restore_merge')}</label>
          <label className="check"><input type="radio" name="rm" checked={mode === 'replace'} onChange={() => setMode('replace')} /> <b className="due">{t('restore_replace')}</b></label>
          <Field label={t('restore_type')} id="rs-t"><input id="rs-t" dir="ltr" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="RESTORE" /></Field>
        </Sheet>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ import */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  const s = text.replace(/^\ufeff/, '');
  const sep = (s.split('\n')[0].match(/;/g) || []).length > (s.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim()));
}

const COLS: Record<string, string[]> = {
  name: ['name', 'customer', 'customer name', 'naam', 'نام', 'full name'],
  phone: ['phone', 'mobile', 'number', 'contact', 'phone number', 'mobile number', 'cell', 'فون', 'موبائل', 'whatsapp'],
  address: ['address', 'area', 'pata', 'پتہ', 'city'],
  notes: ['notes', 'note', 'remarks', 'نوٹس'],
  email: ['email', 'e-mail', 'ای میل'],
};
const digits = (p: string) => { const d = p.replace(/\D/g, ''); return d.startsWith('92') ? '0' + d.slice(2) : d.length === 10 && d.startsWith('3') ? '0' + d : d; };

/** Customers from an Excel or CSV file. Our own customer export (with measurement columns) imports back too. */
export function ImportPanel() {
  const st = useStore();
  const { data } = st;
  const { t } = useLang();
  const ref = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<{ list: Customer[]; dup: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const G = data.shop.settings.garments;

  const pick = async (f?: File) => {
    if (!f) return;
    let rows: string[][] = [];
    try {
      if (/\.xlsx$/i.test(f.name)) {
        const { readSheet } = await import('read-excel-file/browser');
        rows = (await readSheet(f)).map((r) => r.map((c) => (c == null ? '' : c instanceof Date ? c.toISOString().slice(0, 10) : String(c))));
      } else rows = parseCsv(await f.text());
    } catch { return st.toast(t('restore_bad'), true); }
    const head = (rows[0] || []).map((h) => String(h).trim().toLowerCase());
    const col = (k: string) => head.findIndex((h) => COLS[k].includes(h));
    const ci = { name: col('name'), phone: col('phone'), address: col('address'), notes: col('notes'), email: col('email') };
    // "Shalwar Kameez - Length" style columns from our export.
    const mcols = head.map((h, i) => {
      const [gn, fn] = h.split(' - ');
      const g = G.find((x) => x.en.toLowerCase() === gn?.trim());
      const fl = g?.fields.find((x) => x.en.toLowerCase() === fn?.trim());
      return g && fl ? { i, g: g.key, f: fl.key } : null;
    }).filter(Boolean) as { i: number; g: string; f: string }[];
    if (ci.name < 0) { setFound({ list: [], dup: 0 }); return; }
    const have = new Set(data.customers.map((c) => digits(c.phone)).filter(Boolean));
    const list: Customer[] = [];
    let dup = 0;
    for (const r of rows.slice(1)) {
      const name = String(r[ci.name] || '').trim();
      if (!name) continue;
      const phone = ci.phone >= 0 ? String(r[ci.phone] || '').trim() : '';
      const d = digits(phone);
      if (d && have.has(d)) { dup++; continue; }
      if (d) have.add(d);
      const measurements: Customer['measurements'] = {};
      for (const m of mcols) { const v = String(r[m.i] || '').trim(); if (v) (measurements[m.g] ||= {})[m.f] = v; }
      list.push({
        id: uid(), name: name.slice(0, 120), phone: phone.slice(0, 40), address: ci.address >= 0 ? String(r[ci.address] || '').trim() : '',
        notes: ci.notes >= 0 ? String(r[ci.notes] || '').trim() : '', email: ci.email >= 0 ? String(r[ci.email] || '').trim() : '',
        measurements, family: [], measure_log: [], created_at: new Date().toISOString(),
      });
    }
    setFound({ list, dup });
  };
  const go = async () => {
    if (!found?.list.length) return;
    setBusy(true);
    const n = await st.importCustomers(found.list);
    setBusy(false);
    if (n) setFound(null);
  };
  const sample = () => download('fitnstyle-customers-template.csv', 'name,phone,address,notes,email\r\nAhmed Raza,0300-1234567,Model Colony,,\r\n', 'text/csv;charset=utf-8');
  return (
    <section className="panel" id="import">
      <div className="panel-head"><div><h2>{t('import_title')}</h2><p className="sub">{t('import_sub')}</p></div></div>
      <div className="panel-body head-actions">
        <button className="btn" onClick={() => ref.current?.click()}><Icon name="upload" />{t('import_pick')}</button>
        <button className="linkbtn small" onClick={sample}>CSV template</button>
        <input ref={ref} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {found && (
        <Sheet onClose={() => setFound(null)} kicker={t('import_title')} title={found.list.length ? t('import_go', { n: found.list.length }) : t('import_title')}
          foot={<><button className="btn" onClick={() => setFound(null)}>{t('cancel')}</button>{found.list.length > 0 && <button className="btn primary" disabled={busy} onClick={go}>{t('import_go', { n: found.list.length })}</button>}</>}>
          {found.list.length ? <>
            <p>{t('import_found', { n: found.list.length, d: found.dup })}</p>
            <div className="panel"><div className="list">{found.list.slice(0, 8).map((c) => <div key={c.id} className="row compact static"><span className="r-main"><strong>{c.name}</strong><small className="ltr-num">{c.phone}</small></span></div>)}</div></div>
            {found.list.length > 8 && <p className="hint">+ {found.list.length - 8}</p>}
          </> : <p className="warn">{t('import_none')}</p>}
        </Sheet>
      )}
    </section>
  );
}

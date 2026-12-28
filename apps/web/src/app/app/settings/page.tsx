'use client';
import { useEffect, useRef, useState } from 'react';
import {
  garmentOf, planOf, orderDue, orderTotal, itemsSummary,
  type GarmentType, type Invite, type Member, type Role, type ShopSettings, type WaTemplates,
} from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { LangSwitch, useLang } from '@/lib/lang';
import { ThemeSwitch } from '@/components/ThemeSwitch';
import { plansFrom, usePlatform } from '@/lib/platform';
import { Field, Icon } from '@/components/ui';
import { BackupPanel, ImportPanel, download } from '@/components/DataTools';
import { UnitSwitch } from '@/components/Modals';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'g' + Date.now().toString(36);

export default function Settings() {
  const st = useStore();
  const { data, canManage } = st;
  const { t } = useLang();
  const s = data.shop;
  const [shop, setShop] = useState({ name: s.name, phone: s.phone, address: s.address, city: s.city, slip_note: s.slip_note });
  const [set, setSet] = useState<ShopSettings>(() => JSON.parse(JSON.stringify(s.settings)));
  // When fresh data arrives from the server (the app first shows the copy saved on the phone),
  // refresh the form too, unless the user has already started editing it.
  const base = useRef({ shop: JSON.stringify(shop), set: JSON.stringify(set) });
  useEffect(() => {
    const nextShop = { name: s.name, phone: s.phone, address: s.address, city: s.city, slip_note: s.slip_note };
    if (JSON.stringify(shop) === base.current.shop) setShop(nextShop);
    if (JSON.stringify(set) === base.current.set) setSet(JSON.parse(JSON.stringify(s.settings)));
    base.current = { shop: JSON.stringify(nextShop), set: JSON.stringify(s.settings) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);
  const dis = !canManage;
  const F = usePlatform().features;

  const saveAll = () => st.saveShop({ ...shop, name: shop.name.trim() || s.name, settings: set });

  return (
    <>
      <div className="page-head">
        <div><h1>{t('settings_title')}</h1><p className="sub">{t('settings_sub')}</p></div>
        {canManage && <div className="head-actions"><button className="btn primary" onClick={saveAll}>{t('save')}</button></div>}
      </div>
      <div className="settings">
        <section className="panel"><div className="panel-body">
          <div className="f2">
            <Field label={t('shop_name')} id="s-n"><input id="s-n" disabled={dis} value={shop.name} onChange={(e) => setShop({ ...shop, name: e.target.value })} /></Field>
            <Field label={t('shop_phone')} id="s-p"><input id="s-p" dir="ltr" disabled={dis} value={shop.phone} onChange={(e) => setShop({ ...shop, phone: e.target.value })} /></Field>
          </div>
          <div className="f2">
            <Field label={t('shop_address')} id="s-a"><input id="s-a" disabled={dis} value={shop.address} onChange={(e) => setShop({ ...shop, address: e.target.value })} /></Field>
            <Field label={t('city')} id="s-c"><input id="s-c" disabled={dis} value={shop.city} onChange={(e) => setShop({ ...shop, city: e.target.value })} /></Field>
          </div>
          <Field label={t('slip_note')} id="s-sn"><textarea id="s-sn" disabled={dis} value={shop.slip_note} onChange={(e) => setShop({ ...shop, slip_note: e.target.value })} /></Field>
          <div className="section-label">{t('language')}</div>
          <LangSwitch />
          <div className="section-label">{t('theme')}</div>
          <ThemeSwitch />
          <p className="hint">{t('theme_hint')}</p>
          <div className="section-label">{t('slip_options')}</div>
          <label className="check"><input type="checkbox" disabled={dis} checked={set.slipShowQr} onChange={(e) => setSet({ ...set, slipShowQr: e.target.checked })} /> {t('slip_qr')}</label>
          <label className="check"><input type="checkbox" disabled={dis} checked={set.slipKarigarCopy} onChange={(e) => setSet({ ...set, slipKarigarCopy: e.target.checked })} /> {t('slip_karigar')}</label>
          {F.barcode && <label className="check"><input type="checkbox" disabled={dis} checked={set.slipBarcode !== false} onChange={(e) => setSet({ ...set, slipBarcode: e.target.checked })} /> {t('slip_barcode')}</label>}
          <div className="f2 setrow">
            {F.slip_58 && <Field label={t('slip_size')} id="s-ss">
              <select id="s-ss" disabled={dis} value={set.slipSize || '80'} onChange={(e) => setSet({ ...set, slipSize: e.target.value as '80' | '58' })}>
                <option value="80">{t('slip_80')}</option><option value="58">{t('slip_58')}</option>
              </select>
            </Field>}
            <Field label={t('unit_setting')}><span className={dis ? 'dim' : ''}><UnitSwitch unit={set.unit || 'in'} onChange={(u) => !dis && setSet({ ...set, unit: u })} /></span></Field>
          </div>
          {F.order_email && <>
            <label className="check"><input type="checkbox" disabled={dis} checked={!!set.emailNotify} onChange={(e) => setSet({ ...set, emailNotify: e.target.checked })} /> {t('email_notify')}</label>
            <p className="hint">{t('email_notify_hint')}</p>
          </>}
        </div></section>

        {canManage && <Garments set={set} setSet={setSet} onSave={saveAll} />}
        {canManage && <WaEditor wa={set.wa} onChange={(wa) => setSet({ ...set, wa })} onSave={saveAll} />}
        <Staff />
        {canManage && <Export />}
        {canManage && F.backup_restore && <BackupPanel />}
        {canManage && F.import && <ImportPanel />}
        {st.demo && (
          <section className="panel"><div className="panel-head"><h2>Demo</h2></div><div className="panel-body">
            <button className="btn" onClick={() => st.ask(t('confirm_delete'), t('demo_reset'), st.resetDemo)}>{t('demo_reset')}</button>
          </div></section>
        )}
      </div>
    </>
  );
}

function Garments({ set, setSet, onSave }: { set: ShopSettings; setSet: (s: ShopSettings) => void; onSave: () => void }) {
  const { lang, t } = useLang();
  const [open, setOpen] = useState<string | null>(null);
  const upd = (key: string, p: Partial<GarmentType>) => setSet({ ...set, garments: set.garments.map((g) => (g.key === key ? { ...g, ...p } : g)) });
  const add = () => {
    const key = slug('custom_' + Math.random().toString(36).slice(2, 6));
    setSet({ ...set, garments: [...set.garments, { key, en: 'New garment', ur: 'نیا کپڑا', rate: 0, active: true, fields: [{ key: 'len', en: 'Length', ur: 'لمبائی' }], chips: [] }] });
    setOpen(key);
  };
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>{t('garments_title')}</h2><p className="sub">{t('garments_sub')}</p></div><button className="btn sm" onClick={add}><Icon name="plus" />{t('garment_add')}</button></div>
      <div className="list">
        {set.garments.map((g) => (
          <div key={g.key} className="garm">
            <button className="row compact" onClick={() => setOpen(open === g.key ? null : g.key)} aria-expanded={open === g.key}>
              <span className="r-main"><strong className={g.active ? '' : 'dim'}>{g[lang]}</strong><small>{g.fields.length} {t('fields')} · Rs {g.rate}</small></span>
              <span className="chev">{open === g.key ? '−' : '+'}</span>
            </button>
            {open === g.key && (
              <div className="panel-body garm-edit">
                <div className="f3">
                  <Field label={t('garment_name_en')}><input value={g.en} onChange={(e) => upd(g.key, { en: e.target.value })} /></Field>
                  <Field label={t('garment_name_ur')}><input dir="rtl" lang="ur" value={g.ur} onChange={(e) => upd(g.key, { ur: e.target.value })} /></Field>
                  <Field label={t('default_rate')}><input inputMode="numeric" dir="ltr" value={g.rate} onChange={(e) => upd(g.key, { rate: Number(e.target.value.replace(/[^\d]/g, '')) || 0 })} /></Field>
                </div>
                <label className="check"><input type="checkbox" checked={g.active} onChange={(e) => upd(g.key, { active: e.target.checked })} /> {t('active')}</label>
                <div className="section-label">{t('fields')}</div>
                {g.fields.map((f, i) => (
                  <div key={i} className="pairrow">
                    <input aria-label="English" value={f.en} onChange={(e) => upd(g.key, { fields: g.fields.map((x, n) => (n === i ? { ...x, en: e.target.value } : x)) })} />
                    <input aria-label="Urdu" dir="rtl" lang="ur" value={f.ur} onChange={(e) => upd(g.key, { fields: g.fields.map((x, n) => (n === i ? { ...x, ur: e.target.value } : x)) })} />
                    <button className="x" aria-label={t('remove')} onClick={() => upd(g.key, { fields: g.fields.filter((_, n) => n !== i) })}><Icon name="close" /></button>
                  </div>
                ))}
                <button className="btn sm" onClick={() => upd(g.key, { fields: [...g.fields, { key: 'f' + Date.now().toString(36), en: '', ur: '' }] })}><Icon name="plus" />{t('field_add')}</button>
                <div className="section-label">{t('styles')}</div>
                {g.chips.map((c, i) => (
                  <div key={i} className="pairrow">
                    <input aria-label="English" value={c.en} onChange={(e) => upd(g.key, { chips: g.chips.map((x, n) => (n === i ? { ...x, en: e.target.value } : x)) })} />
                    <input aria-label="Urdu" dir="rtl" lang="ur" value={c.ur} onChange={(e) => upd(g.key, { chips: g.chips.map((x, n) => (n === i ? { ...x, ur: e.target.value } : x)) })} />
                    <button className="x" aria-label={t('remove')} onClick={() => upd(g.key, { chips: g.chips.filter((_, n) => n !== i) })}><Icon name="close" /></button>
                  </div>
                ))}
                <div className="row-actions">
                  <button className="btn sm" onClick={() => upd(g.key, { chips: [...g.chips, { en: '', ur: '' }] })}><Icon name="plus" />{t('style_add')}</button>
                  <button className="btn primary sm" onClick={onSave}>{t('save')}</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function WaEditor({ wa, onChange, onSave }: { wa: WaTemplates; onChange: (w: WaTemplates) => void; onSave: () => void }) {
  const { t } = useLang();
  const keys: (keyof WaTemplates)[] = ['booked', 'ready', 'delivered', 'due'];
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>{t('wa_templates')}</h2><p className="sub ltr">{t('wa_help')}</p></div></div>
      <div className="panel-body">
        {keys.map((k) => <Field key={k} label={t(`wa_${k}`)}><textarea value={wa[k]} onChange={(e) => onChange({ ...wa, [k]: e.target.value })} /></Field>)}
        <button className="btn primary sm" onClick={onSave}>{t('save')}</button>
      </div>
    </section>
  );
}

function Staff() {
  const st = useStore();
  const { t } = useLang();
  const [m, setM] = useState<{ members: Member[]; invites: Invite[] }>({ members: [], invites: [] });
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('staff');
  const load = () => st.backend.members().then(setM).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [st.backend]);
  const platform = usePlatform();
  const plan = plansFrom(platform, true).find((x) => x.key === st.data.shop.plan) || planOf(st.data.shop.plan);
  const limit = st.data.shop.plan === 'trial' ? platform.trial_max_users : plan?.maxUsers ?? null;
  const used = m.members.length + m.invites.length;
  const invite = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) return st.toast(t('required'), true);
    if (limit != null && used >= limit) return st.toast(t('staff_limit', { n: limit }), true);
    try { await st.backend.invite(email, role); setEmail(''); st.toast(t('invite_sent')); void load(); } catch (e) { st.toast(t('error_generic') + ' ' + (e as Error).message, true); }
  };
  return (
    <section className="panel">
      <div className="panel-head"><div><h2>{t('staff_title')}</h2><p className="sub">{t('staff_sub')}</p></div></div>
      <div className="list">
        {m.members.map((x) => (
          <div key={x.user_id} className="row compact static">
            <span className="r-main"><strong>{x.name || x.email}</strong><small className="ltr">{x.email}</small></span>
            <span className="r-amt"><span className="pill s-booked">{t(`role_${x.role}`)}</span>
              {st.role === 'owner' && x.role !== 'owner' && <button className="x tiny" aria-label={t('remove')} onClick={() => st.ask(t('confirm_delete'), t('yes_delete'), async () => { await st.backend.removeMember(x.user_id); void load(); })}><Icon name="close" /></button>}
            </span>
          </div>
        ))}
        {m.invites.map((x) => (
          <div key={x.id} className="row compact static">
            <span className="r-main"><strong className="ltr">{x.email}</strong><small>{t('pending_invites')}</small></span>
            <span className="r-amt"><span className="pill s-cutting">{t(`role_${x.role}`)}</span>
              {st.canManage && <button className="x tiny" aria-label={t('remove')} onClick={async () => { await st.backend.deleteInvite(x.id); void load(); }}><Icon name="close" /></button>}
            </span>
          </div>
        ))}
      </div>
      {st.canManage && (
        <div className="panel-body invite">
          <Field label={t('email')} id="inv-e"><input id="inv-e" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label={t('role')} id="inv-r"><select id="inv-r" value={role} onChange={(e) => setRole(e.target.value as Role)}><option value="staff">{t('role_staff')}</option><option value="manager">{t('role_manager')}</option></select></Field>
          <button className="btn primary" onClick={invite}>{t('staff_invite')}</button>
          {limit != null && <p className="hint">{t('staff_limit', { n: limit })}</p>}
        </div>
      )}
    </section>
  );
}

const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');

function Export() {
  const { data } = useStore();
  const { lang, t } = useLang();
  const G = data.shop.settings.garments;
  const orders = () => {
    const rows: (string | number)[][] = [['Order', 'Customer', 'Phone', 'Items', 'Booking', 'Delivery', 'Status', 'Total', 'Due']];
    data.orders.forEach((o) => { const c = data.customers.find((x) => x.id === o.customer_id); rows.push([o.no, c?.name || '', c?.phone || '', itemsSummary(o, G, lang), o.booking_date, o.delivery_date, o.status, orderTotal(o), orderDue(o, data.payments)]); });
    download('fitnstyle-orders.csv', csv(rows), 'text/csv;charset=utf-8');
  };
  const customers = () => {
    const fields = G.flatMap((g) => g.fields.map((f) => ({ g: g.key, f: f.key, label: `${garmentOf(G, g.key).en} - ${f.en}` })));
    const rows: (string | number)[][] = [['Name', 'Phone', 'Address', 'Notes', 'Email', ...fields.map((x) => x.label)]];
    data.customers.forEach((c) => rows.push([c.name, c.phone, c.address, c.notes, c.email || '', ...fields.map((x) => c.measurements[x.g]?.[x.f] || '')]));
    download('fitnstyle-customers.csv', csv(rows), 'text/csv;charset=utf-8');
  };

  return (
    <section className="panel">
      <div className="panel-head"><div><h2>{t('export_title')}</h2><p className="sub">{t('export_sub')}</p></div></div>
      <div className="panel-body head-actions">
        <button className="btn" onClick={orders}><Icon name="download" />{t('export_csv')}</button>
        <button className="btn" onClick={customers}><Icon name="download" />{t('export_customers')}</button>
      </div>
    </section>
  );
}

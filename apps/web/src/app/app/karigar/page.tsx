'use client';
import { fmtDate, garmentOf, inRange, karigarWages, monthRange, rs, statusIndex } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { Icon } from '@/components/ui';
import { RangePicker, useRange } from '@/components/RangePicker';
import { usePlatform } from '@/lib/platform';

export default function KarigarPage() {
  const { data, open, canManage } = useStore();
  const { lang, t } = useLang();
  const r = monthRange(0);
  const label = r.date.toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', { month: 'long', year: 'numeric' });
  const G = data.shop.settings.garments;
  const js = useRange('week');
  const wages = usePlatform().features.karigar_wages;
  const sheet = data.karigars.filter((k) => k.active).map((k) => {
    const w = karigarWages(k, data.orders, data.karigar_ledger, js.range);
    const done = data.orders.filter((o) => o.karigar_id === k.id && statusIndex(o.status) >= 3 && inRange(o.ready_at || o.delivery_date, js.range));
    return { k, w, done };
  });
  const tot = sheet.reduce((a, x) => ({ earned: a.earned + x.w.earned, adv: a.adv + x.w.advances, paid: a.paid + x.w.paid, net: a.net + x.w.net }), { earned: 0, adv: 0, paid: 0, net: 0 });
  return (
    <>
      <div className="page-head">
        <div><h1>{t('karigar_title')}</h1><p className="sub">{t('karigar_sub', { m: label })}</p></div>
        {canManage && <div className="head-actions"><button className="btn primary" onClick={() => open({ kind: 'karigar', id: null })}><Icon name="plus" />{t('karigar_new')}</button></div>}
      </div>
      <div className="grid">
        {data.karigars.length ? data.karigars.map((k) => {
          const s = karigarWages(k, data.orders, data.karigar_ledger, r);
          return (
            <button key={k.id} className={`card ${k.active ? '' : 'dim'}`} onClick={() => open({ kind: 'karigar', id: k.id })}>
              <div className="t">{k.name} <span className="pill skill">{t(`sk_${k.skill || 'stitching'}`)}</span></div>
              <div className="m ltr-num">{k.phone}</div>
              <div className="kv"><span className="m">{t('in_hand')}</span><b>{t('pieces', { n: s.inHand })}</b></div>
              <div className="kv"><span className="m">{t('done_month')}</span><b>{t('pieces', { n: s.done })}</b></div>
              {canManage && !wages && <div className="kv"><span className="m">{t('earns')}</span><b className="num">{rs(s.pay)}</b></div>}
              {canManage && wages && <>
                <div className="kv"><span className="m">{t('earned')}</span><b className="num">{rs(s.earned)}</b></div>
                <div className="kv"><span className="m">{s.net < 0 ? t('advance_left') : t('net_due')}</span><b className={`num ${s.net > 0 ? 'due' : ''}`}>{rs(Math.abs(s.net))}</b></div>
              </>}
              <div className="m small">{k.wage_type === 'monthly' ? `${t('wage_monthly')} ${rs(k.salary || 0)}` : G.filter((g) => g.active).map((g) => `${g[lang]} ${rs(k.rates[g.key] || 0)}`).join(' · ')}</div>
            </button>
          );
        }) : <div className="empty">{t('karigar_empty')}</div>}
      </div>

      {canManage && wages && data.karigars.length > 0 && (
        <section className="panel jobsheet print-target" id="jobsheet">
          <div className="panel-head">
            <div><h2>{t('job_sheet')}</h2><p className="sub">{t('job_sheet_sub')} · {fmtDate(js.range.start, lang)} – {fmtDate(js.range.end, lang)}</p></div>
            <div className="row-gap noprint"><RangePicker r={js} /><button className="btn sm" onClick={() => { try { window.print(); } catch {} }}><Icon name="print" />{t('print')}</button></div>
          </div>
          <div className="tablewrap">
            <table className="dtable">
              <thead><tr><th>{t('karigar')}</th><th>{t('pieces', { n: '' }).trim() || t('qty')}</th><th>{t('earned')}</th><th>{t('advances')}</th><th>{t('paid_out')}</th><th>{t('net_due')}</th></tr></thead>
              <tbody>
                {sheet.map(({ k, w, done }) => (
                  <tr key={k.id}>
                    <td><b>{k.name}</b><div className="muted small">{done.map((o) => `#${o.no} ${o.items.map((i) => `${i.qty}×${garmentOf(G, i.garment)[lang]}`).join(', ')}`).join(' · ') || '—'}</div></td>
                    <td className="num">{w.done}</td><td className="num">{rs(w.earned)}</td><td className="num">{rs(w.advances)}</td><td className="num">{rs(w.paid)}</td>
                    <td className={`num ${w.net > 0 ? 'due' : ''}`}><b>{rs(w.net)}</b></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td>{t('total')}</td><td /><td className="num">{rs(tot.earned)}</td><td className="num">{rs(tot.adv)}</td><td className="num">{rs(tot.paid)}</td><td className="num"><b>{rs(tot.net)}</b></td></tr></tfoot>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

'use client';
import { STATUSES, fmtDate, garmentOf, karigarWages, memberName, monthRange, rs, statusIndex, urgency } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { Icon, StatusPill } from '@/components/ui';
import { usePlatform } from '@/lib/platform';

/** What a karigar sees after logging in: their pieces and their own account, nothing else. */
export default function MyWork() {
  const st = useStore();
  const { data, open } = st;
  const { lang, t } = useLang();
  const me = data.karigars[0];
  const G = data.shop.settings.garments;
  const mine = data.orders.filter((o) => o.status !== 'delivered' && (!me || o.karigar_id === me.id))
    .sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || a.delivery_date.localeCompare(b.delivery_date));
  const m = monthRange(0);
  const w = me ? karigarWages(me, data.orders, data.karigar_ledger, m) : null;
  const showMoney = usePlatform().features.karigar_wages;
  const next = (s: string) => STATUSES[Math.min(statusIndex(s as never) + 1, 3)];

  return (
    <>
      <div className="page-head">
        <div><h1>{t('my_work')}{me ? ` · ${me.name}` : ''}</h1><p className="sub">{t('my_work_sub')}</p></div>
      </div>
      <section className="panel">
        <div className="list">
          {mine.length ? mine.map((o) => {
            const c = data.customers.find((x) => x.id === o.customer_id);
            const u = urgency(o);
            const n = next(o.status);
            return (
              <div key={o.id} className="row compact static work">
                <button className="r-main plain" onClick={() => open({ kind: 'order', id: o.id })}>
                  <strong>#{o.no} · {c?.name || '—'} {o.urgent && <span className="pill rush"><Icon name="bolt" />{t('rush')}</span>}</strong>
                  <small>{o.items.map((i) => `${i.qty} × ${garmentOf(G, i.garment)[lang]}${i.member && c ? ` (${memberName(c, i.member)})` : ''}`).join(', ')}</small>
                  <small className={u.kind === 'late' ? 'due' : ''}>{t('delivery')}: {fmtDate(o.delivery_date, lang)}</small>
                </button>
                <span className="row-gap">
                  <StatusPill s={o.status} />
                  {o.status !== 'ready' && <button className="btn sm primary" onClick={() => st.setStatus(o.id, n)}>{t(`st_${n}`)} ✓</button>}
                </span>
              </div>
            );
          }) : <div className="empty">{t('karigar_none_orders')}</div>}
        </div>
      </section>
      {w && showMoney && (
        <section className="panel">
          <div className="panel-head"><h2>{t('my_money')}</h2></div>
          <div className="panel-body money">
            <div className="ln"><span>{t('done_month')}</span><b className="num">{t('pieces', { n: w.done })}</b></div>
            <div className="ln"><span>{t('earned')}</span><b className="num">{rs(w.earned)}</b></div>
            <div className="ln"><span>{t('advances')}</span><span className="num">- {rs(w.advances)}</span></div>
            <div className="ln"><span>{t('paid_out')}</span><span className="num">- {rs(w.paid)}</span></div>
            <div className="ln big"><span>{w.net < 0 ? t('advance_left') : t('net_due')}</span><b className="num">{rs(Math.abs(w.net))}</b></div>
          </div>
        </section>
      )}
    </>
  );
}

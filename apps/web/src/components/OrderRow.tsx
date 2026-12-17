'use client';
import { fmtDate, itemsSummary, orderDue, rs, urgency, type Order } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { Icon, StatusPill } from './ui';

export function OrderRow({ o }: { o: Order }) {
  const { data, open, role } = useStore();
  const { lang, t } = useLang();
  const c = data.customers.find((x) => x.id === o.customer_id);
  const u = urgency(o);
  const d = orderDue(o, data.payments);
  const ul = u.kind === 'late' ? t('u_late', { n: u.days }) : u.kind === 'today' ? t('u_today') : u.kind === 'tomorrow' ? t('u_tomorrow') : u.kind === 'days' ? t('u_days', { n: u.days }) : t('u_delivered');
  return (
    <button className="row" onClick={() => open({ kind: 'order', id: o.id })}>
      <span className="r-no num">{o.no ? `#${o.no}` : '…'}</span>
      <span className="r-main"><strong>{c?.name || '—'}{o.urgent && o.status !== 'delivered' && <span className="pill rush"><Icon name="bolt" />{t('rush')}</span>}</strong><small>{itemsSummary(o, data.shop.settings.garments, lang)}</small></span>
      <span className={`r-date ${u.kind === 'late' && o.status !== 'ready' ? 'late' : ''}`}>{fmtDate(o.delivery_date, lang)}<small>{ul}</small></span>
      <StatusPill s={o.status} />
      {role === 'karigar' ? <span /> : <span className="r-amt num">{d > 0 ? <>{rs(d)}<small>{t('due_label')}</small></> : <span className="ok">{t('paid')}</span>}</span>}
    </button>
  );
}

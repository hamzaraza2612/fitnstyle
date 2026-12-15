'use client';
import { karigarStats, monthRange, rs } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { Icon } from '@/components/ui';

export default function KarigarPage() {
  const { data, open, canManage } = useStore();
  const { lang, t } = useLang();
  const r = monthRange(0);
  const label = r.date.toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', { month: 'long', year: 'numeric' });
  const G = data.shop.settings.garments.filter((g) => g.active);
  return (
    <>
      <div className="page-head">
        <div><h1>{t('karigar_title')}</h1><p className="sub">{t('karigar_sub', { m: label })}</p></div>
        {canManage && <div className="head-actions"><button className="btn primary" onClick={() => open({ kind: 'karigar', id: null })}><Icon name="plus" />{t('karigar_new')}</button></div>}
      </div>
      <div className="grid">
        {data.karigars.length ? data.karigars.map((k) => {
          const s = karigarStats(k.id, data.orders, k.rates, r);
          return (
            <button key={k.id} className={`card ${k.active ? '' : 'dim'}`} onClick={() => open({ kind: 'karigar', id: k.id })}>
              <div className="t">{k.name}</div>
              <div className="m ltr-num">{k.phone}</div>
              <div className="kv"><span className="m">{t('in_hand')}</span><b>{t('pieces', { n: s.inHand })}</b></div>
              <div className="kv"><span className="m">{t('done_month')}</span><b>{t('pieces', { n: s.done })}</b></div>
              {canManage && <div className="kv"><span className="m">{t('earns')}</span><b className="num">{rs(s.pay)}</b></div>}
              <div className="m small">{G.map((g) => `${g[lang]} ${rs(k.rates[g.key] || 0)}`).join(' · ')}</div>
            </button>
          );
        }) : <div className="empty">{t('karigar_empty')}</div>}
      </div>
    </>
  );
}

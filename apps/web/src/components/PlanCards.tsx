'use client';
import { rs, type Plan } from '@fitnstyle/core';
import { useLang } from '@/lib/lang';
import { plansFrom, usePlatform } from '@/lib/platform';

export function PeriodToggle({ period, setPeriod }: { period: 'monthly' | 'yearly'; setPeriod: (p: 'monthly' | 'yearly') => void }) {
  const { t } = useLang();
  return (
    <div className="period" role="group">
      <button aria-pressed={period === 'monthly'} onClick={() => setPeriod('monthly')}>{t('monthly')}</button>
      <button aria-pressed={period === 'yearly'} onClick={() => setPeriod('yearly')}>{t('yearly')} <span className="save">{t('save_2_months')}</span></button>
    </div>
  );
}

export function PlanCards({ period, current, action }: { period: 'monthly' | 'yearly'; current?: string; action: (p: Plan) => React.ReactNode }) {
  const { t } = useLang();
  const plans = plansFrom(usePlatform());
  return (
    <div className="plans">
      {plans.map((p) => (
        <div key={p.key} className={`plan ${p.highlight ? 'hl' : ''} ${current === p.key ? 'cur' : ''}`}>
          {p.highlight && <span className="plan-badge">{t('most_popular')}</span>}
          <h3>{t(`plan_${p.key}`)}</h3>
          <div className="price"><b className="num">{rs(period === 'yearly' ? p.yearly : p.monthly)}</b><span>{period === 'yearly' ? t('per_year') : t('per_month')}</span></div>
          {period === 'yearly' && <div className="price-sub num">{rs(Math.round(p.yearly / 12))}{t('per_month')}</div>}
          <ul>{p.features.map((f) => <li key={f}>{t(f as 'pf_users1')}</li>)}</ul>
          <div className="plan-act">{action(p)}</div>
        </div>
      ))}
    </div>
  );
}

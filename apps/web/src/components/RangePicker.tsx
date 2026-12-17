'use client';
import { useState } from 'react';
import { quickRange } from '@fitnstyle/core';
import { useLang } from '@/lib/lang';

export type Range = { start: string; end: string };
type Quick = 'today' | 'week' | 'month' | 'custom';

/** Today / 7 days / this month / custom dates. */
export function useRange(initial: Exclude<Quick, 'custom'> = 'today') {
  const [k, setK] = useState<Quick>(initial);
  const [custom, setCustom] = useState<Range>(() => quickRange('month'));
  const range: Range = k === 'custom' ? custom : quickRange(k);
  return { k, setK, range, custom, setCustom };
}

export function RangePicker({ r }: { r: ReturnType<typeof useRange> }) {
  const { t } = useLang();
  const keys: [Quick, 'range_today' | 'range_week' | 'range_month' | 'range_custom'][] = [['today', 'range_today'], ['week', 'range_week'], ['month', 'range_month'], ['custom', 'range_custom']];
  return (
    <div className="rangepick">
      <div className="tabs" role="group">
        {keys.map(([k, l]) => <button key={k} className={r.k === k ? 'on' : ''} aria-pressed={r.k === k} onClick={() => r.setK(k)}>{t(l)}</button>)}
      </div>
      {r.k === 'custom' && (
        <div className="dates">
          <label>{t('date_from')} <input type="date" value={r.custom.start} max={r.custom.end} onChange={(e) => e.target.value && r.setCustom({ ...r.custom, start: e.target.value })} /></label>
          <label>{t('date_to')} <input type="date" value={r.custom.end} min={r.custom.start} onChange={(e) => e.target.value && r.setCustom({ ...r.custom, end: e.target.value })} /></label>
        </div>
      )}
    </div>
  );
}

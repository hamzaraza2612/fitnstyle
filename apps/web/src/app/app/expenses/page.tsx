'use client';
import { useState } from 'react';
import { EXPENSE_CATEGORIES, fmtDate, inRange, monthRange, rs, todayISO } from '@fitnstyle/core';
import { useStore } from '@/lib/store';
import { useLang } from '@/lib/lang';
import { Field, Icon } from '@/components/ui';

export default function Expenses() {
  const st = useStore();
  const { data, canManage, ask } = st;
  const { lang, t } = useLang();
  const [off, setOff] = useState(0);
  const [cat, setCat] = useState<string>('material');
  const [amt, setAmt] = useState('');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const r = monthRange(off);
  const label = r.date.toLocaleDateString(lang === 'ur' ? 'ur-PK' : 'en-GB', { month: 'long', year: 'numeric' });
  const list = data.expenses.filter((e) => inRange(e.spent_on, r)).sort((a, b) => b.spent_on.localeCompare(a.spent_on));
  const total = list.reduce((s, e) => s + e.amount, 0);

  if (!canManage) return <div className="empty">—</div>;
  const add = async () => {
    const a = Math.round(Number(amt));
    if (!(a > 0)) return st.toast(t('required'), true);
    await st.addExpense({ category: cat, amount: a, spent_on: date || todayISO(), note: note.trim() });
    setAmt(''); setNote('');
  };

  return (
    <>
      <div className="page-head">
        <div><h1>{t('expenses_title')}</h1><p className="sub">{t('expenses_month')}: <b className="num">{rs(total)}</b></p></div>
        <div className="monthnav">
          <button className="btn sm" onClick={() => setOff(off - 1)} aria-label={t('prev_month')}>‹</button><b>{label}</b>
          <button className="btn sm" disabled={off >= 0} onClick={() => setOff(off + 1)} aria-label={t('next_month')}>›</button>
        </div>
      </div>
      <section className="panel">
        <div className="panel-body exp-form">
          <Field label={t('category')} id="ex-c">
            <select id="ex-c" value={cat} onChange={(e) => setCat(e.target.value)}>{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{t(`cat_${c}`)}</option>)}</select>
          </Field>
          <Field label={t('amount')} id="ex-a"><input id="ex-a" inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d]/g, ''))} /></Field>
          <Field label={t('spent_on')} id="ex-d"><input id="ex-d" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label={t('notes')} id="ex-n"><input id="ex-n" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <button className="btn primary" onClick={add}><Icon name="plus" />{t('expense_add')}</button>
        </div>
        <div className="list">
          {list.length ? list.map((e) => (
            <div key={e.id} className="row compact static">
              <span className="r-main"><strong>{t(`cat_${e.category}` as 'cat_other')}</strong><small>{fmtDate(e.spent_on, lang, true)}{e.note ? ` · ${e.note}` : ''}</small></span>
              <span className="r-amt num">{rs(e.amount)} <button className="x tiny" aria-label={t('delete')} onClick={() => ask(t('confirm_delete'), t('yes_delete'), () => st.deleteExpense(e.id))}><Icon name="close" /></button></span>
            </div>
          )) : <div className="empty">{t('expenses_empty')}</div>}
        </div>
      </section>
    </>
  );
}

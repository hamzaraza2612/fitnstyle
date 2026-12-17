'use client';
import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { STATUSES, fmtDate, garmentOf, readTrackSnapshot, rs, statusIndex, DEFAULT_GARMENTS, type ShopData, type TrackView } from '@fitnstyle/core';
import { LangSwitch, useLang } from '@/lib/lang';
import { sb, supabaseConfigured } from '@/lib/supabase';
import { Logo, Tape } from '@/components/ui';

type Track = TrackView;

export default function TrackPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const { lang, t } = useLang();
  const [d, setD] = useState<Track | null | 'none'>(null);

  useEffect(() => {
    (async () => {
      if (supabaseConfigured()) {
        const { data } = await sb().rpc('get_track', { p_code: code }).then((r) => r, () => ({ data: null }));
        if (data) { setD(data as Track); return; }
      }
      // Not a real order: it may be from the /demo shop, which lives only in this browser.
      try {
        const s = JSON.parse(localStorage.getItem('fns-demo-v1') || 'null') as ShopData | null;
        const o = s?.orders.find((x) => x.track_code === code);
        if (!s || !o) {
          // Opened on another phone (e.g. a scanned QR): demo links carry the order's details after #d=.
          const snap = new URLSearchParams(window.location.hash.slice(1)).get('d');
          const v = snap ? readTrackSnapshot(snap) : null;
          return setD(v ? { ...v, garments: [...(v.garments || []), ...DEFAULT_GARMENTS] } : 'none');
        }
        const c = s.customers.find((x) => x.id === o.customer_id);
        const total = o.items.reduce((a, i) => a + i.qty * i.rate, 0) - (o.discount || 0);
        setD({
          shop_name: s.shop.name, shop_phone: s.shop.phone, no: o.no, status: o.status, delivery_date: o.delivery_date,
          customer_first_name: (c?.name || '').split(' ')[0], items: o.items.map((i) => ({ garment: i.garment, qty: i.qty })),
          total, paid: s.payments.filter((p) => p.order_id === o.id).reduce((a, p) => a + p.amount, 0), garments: s.shop.settings.garments,
        });
      } catch { setD('none'); }
    })();
  }, [code]);

  const G = (d && d !== 'none' && d.garments) || DEFAULT_GARMENTS;
  return (
    <div className="trackpage">
      <div className="auth-top"><Link href="/" className="logo" aria-label="FitNStyle"><Logo /></Link><LangSwitch /></div>
      <div className="auth-card">
        <Tape />
        <div className="auth-in">
          {d === null && <p>{t('loading')}</p>}
          {d === 'none' && <p>{t('track_not_found')}</p>}
          {d && d !== 'none' && (
            <>
              <p className="kicker">{d.shop_name}</p>
              <h1>{t('order_no', { n: d.no })}</h1>
              <p className="sub">{d.customer_first_name} · {d.items.map((i) => `${i.qty} × ${garmentOf(G, i.garment)[lang]}`).join(', ')}</p>
              <ol className="tsteps" aria-label={t('track_progress')}>
                {STATUSES.map((s, i) => <li key={s} className={i <= statusIndex(d.status) ? 'done' : ''} aria-current={i === statusIndex(d.status) ? 'step' : undefined}><span />{t(`st_${s}`)}</li>)}
              </ol>
              {d.status === 'ready' && <p className="banner ok">{t('track_ready_msg')}</p>}
              <div className="money">
                <div className="ln"><span>{t('delivery')}</span><b>{fmtDate(d.delivery_date, lang, true)}</b></div>
                <div className="ln"><span>{t('total')}</span><span className="num">{rs(d.total)}</span></div>
                <div className="ln big"><span>{t('balance')}</span><span className="num">{rs(Math.max(0, d.total - d.paid))}</span></div>
              </div>
              {d.shop_phone && <a className="btn block" href={`tel:${d.shop_phone.replace(/[^\d+]/g, '')}`}>{t('track_contact')}: <span className="ltr">{d.shop_phone}</span></a>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

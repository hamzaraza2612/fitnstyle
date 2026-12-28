'use client';
import { getSource, track } from '@/lib/track';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { defaultSettings, translate } from '@fitnstyle/core';
import { useLang } from '@/lib/lang';
import { sb, supabaseConfigured } from '@/lib/supabase';
import { AuthCard } from '@/components/AuthCard';
import { Field } from '@/components/ui';

export default function Setup() {
  const { t, lang } = useLang();
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured()) { router.replace('/demo'); return; }
    (async () => {
      const { data } = await sb().auth.getSession();
      if (!data.session) { router.replace('/login'); return; }
      // Joined an existing shop through an invite? Go straight in.
      const n = await sb().rpc('accept_invites');
      const { data: m } = await sb().from('shop_members').select('shop_id').eq('user_id', data.session.user.id).limit(1);
      // ?branch=1 opens this page on purpose to add one more shop (a branch).
      const branch = new URLSearchParams(window.location.search).get('branch') === '1';
      if (!branch && ((n.data && n.data > 0) || (m && m.length))) router.replace('/app');
    })();
  }, [router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr('');
    const note = lang === 'ur' ? 'ڈیلیوری کے وقت یہ سلپ ساتھ لائیں۔' : 'Please bring this slip at delivery.';
    const { data, error } = await sb().rpc('create_shop', { p_name: name, p_phone: phone, p_city: city, p_settings: defaultSettings(), p_slip_note: note });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    try { localStorage.setItem('fns-shop', String(data)); } catch {}
    // Which ad or link brought this shop (Owner console → Marketing), and the "trial started" ad event.
    const src = getSource();
    if (src) await sb().rpc('set_signup_source', { p_shop: data, p_source: src }).then(() => {}, () => {});
    track('StartTrial', { currency: 'PKR', value: 0, predicted_ltv: 11988 });
    router.replace('/app');
  };

  return (
    <AuthCard title={t('shop_setup')}>
      <p className="sub">{translate(lang, 'trial_left', { n: 14 })}</p>
      <form onSubmit={submit}>
        <Field label={t('shop_name')} id="su-n"><input id="su-n" required value={name} placeholder="Al-Noor Tailors" onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={t('shop_phone')} id="su-p"><input id="su-p" dir="ltr" inputMode="tel" required value={phone} placeholder="0300-1234567" onChange={(e) => setPhone(e.target.value)} /></Field>
        <Field label={t('city')} id="su-c"><input id="su-c" value={city} placeholder="Lahore" onChange={(e) => setCity(e.target.value)} /></Field>
        {err && <p className="err">{err}</p>}
        <button className="btn primary block" disabled={busy}>{busy ? t('loading') : t('create_shop')}</button>
      </form>
    </AuthCard>
  );
}

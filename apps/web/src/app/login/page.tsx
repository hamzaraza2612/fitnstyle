'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLang } from '@/lib/lang';
import { sb, supabaseConfigured } from '@/lib/supabase';
import { AuthCard } from '@/components/AuthCard';
import { Field } from '@/components/ui';
import { AuthTabs, PhoneForm } from '@/components/PhoneAuth';
import { useFeature } from '@/lib/platform';
import { InstallBanner, useServiceWorker } from '@/components/InstallApp';

export default function Login() {
  const { t } = useLang();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = supabaseConfigured();
  const phoneOn = useFeature('phone_login');
  useServiceWorker();
  const [pick, setMode] = useState<'email' | 'phone'>('phone');
  const mode = phoneOn ? pick : 'email';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    setBusy(true); setErr('');
    const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password: pw });
    setBusy(false);
    if (error) { setErr(t('auth_failed')); return; }
    try { localStorage.removeItem('fns-mode'); } catch {}
    router.replace('/app');
  };

  return (
    <AuthCard title={t('login_title')} foot={<Link href="/demo">{t('demo_try')}</Link>}>
      {!ok && <p className="banner">{t('not_configured')}</p>}
      {phoneOn && <AuthTabs mode={mode} setMode={setMode} />}
      {mode === 'phone' ? <PhoneForm disabled={!ok} onDone={() => router.replace('/app')} /> : <form onSubmit={submit}>
        <Field label={t('email')} id="l-e"><input id="l-e" type="email" dir="ltr" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label={t('password')} id="l-p"><input id="l-p" type="password" dir="ltr" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        {err && <p className="err">{err}</p>}
        <button className="btn primary block" disabled={busy || !ok}>{busy ? t('loading') : t('login_btn')}</button>
      </form>}
      <p className="center"><Link href="/signup" className="linkbtn">{t('no_account')}</Link></p>
      <InstallBanner />
    </AuthCard>
  );
}

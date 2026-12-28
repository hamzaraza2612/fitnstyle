'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLang } from '@/lib/lang';
import { sb, supabaseConfigured, siteUrl } from '@/lib/supabase';
import { AuthCard } from '@/components/AuthCard';
import { Field } from '@/components/ui';
import { AuthTabs, PhoneForm } from '@/components/PhoneAuth';
import { track } from '@/lib/track';
import { useFeature } from '@/lib/platform';

export default function Signup() {
  const { t } = useLang();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const ok = supabaseConfigured();
  const phoneOn = useFeature('phone_login');
  const [pick, setMode] = useState<'email' | 'phone'>('phone');
  const mode = phoneOn ? pick : 'email';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    if (pw.length < 8) { setErr(t('password_hint')); return; }
    setBusy(true); setErr('');
    const { data, error } = await sb().auth.signUp({
      email: email.trim(), password: pw,
      options: { data: { full_name: name.trim() }, emailRedirectTo: `${typeof window !== 'undefined' ? window.location.origin : siteUrl()}/setup` },
    });
    setBusy(false);
    if (error) { setErr(error.message); return; }
    try { localStorage.removeItem('fns-mode'); } catch {}
    track('CompleteRegistration', { method: 'email' }, { email: email.trim() });
    if (data.session) router.replace('/setup'); else setSent(true);
  };

  return (
    <AuthCard title={t('signup_title')} foot={<Link href="/demo">{t('demo_try')}</Link>}>
      {!ok && <p className="banner">{t('not_configured')}</p>}
      {!sent && phoneOn && <AuthTabs mode={mode} setMode={setMode} />}
      {sent ? <p className="banner ok">{t('check_email')}</p> : mode === 'phone' ? <PhoneForm signup disabled={!ok} onDone={() => router.replace('/setup')} /> : (
        <form onSubmit={submit}>
          <Field label={t('your_name')} id="s-n"><input id="s-n" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label={t('email')} id="s-e"><input id="s-e" type="email" dir="ltr" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label={t('password')} id="s-p" hint={t('password_hint')}><input id="s-p" type="password" dir="ltr" autoComplete="new-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          {err && <p className="err">{err}</p>}
          <button className="btn primary block" disabled={busy || !ok}>{busy ? t('loading') : t('signup_btn')}</button>
        </form>
      )}
      <p className="center"><Link href="/login" className="linkbtn">{t('have_account')}</Link></p>
    </AuthCard>
  );
}

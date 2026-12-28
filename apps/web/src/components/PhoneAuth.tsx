'use client';
import { useState } from 'react';
import { useLang } from '@/lib/lang';
import { sb } from '@/lib/supabase';
import { normalizePk, validPin } from '@/lib/phone';
import { Field } from './ui';
import { track } from '@/lib/track';

export function AuthTabs({ mode, setMode }: { mode: 'email' | 'phone'; setMode: (m: 'email' | 'phone') => void }) {
  const { t } = useLang();
  return (
    <div className="tabs authtabs" role="tablist">
      <button role="tab" type="button" aria-selected={mode === 'phone'} className={mode === 'phone' ? 'on' : ''} onClick={() => setMode('phone')}>{t('login_phone')}</button>
      <button role="tab" type="button" aria-selected={mode === 'email'} className={mode === 'email' ? 'on' : ''} onClick={() => setMode('email')}>{t('login_email')}</button>
    </div>
  );
}

/** Mobile number + 6-digit PIN. signup=true makes the account first. */
export function PhoneForm({ signup, onDone, disabled }: { signup?: boolean; onDone: () => void; disabled?: boolean }) {
  const { t } = useLang();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = normalizePk(phone);
    if (!p || !validPin(pin)) { setErr(t('pin_bad')); return; }
    setBusy(true); setErr('');
    try {
      if (signup) {
        const r = await fetch('/api/phone-signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: p, pin, name: name.trim() }) });
        if (r.status === 409) { setErr(t('phone_taken')); return; }
        if (!r.ok) { const j = await r.json().catch(() => ({})); setErr(j.error === 'TOO_MANY' ? t('error_generic') : j.error || t('error_generic')); return; }
        track('CompleteRegistration', { method: 'phone' }, { phone: p });
      }
      const r = await fetch('/api/phone-login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: p, pin }) });
      if (!r.ok) { setErr(r.status === 429 ? t('pin_locked') : t('auth_failed')); return; }
      const s = await r.json();
      const { error } = await sb().auth.setSession({ access_token: s.access_token, refresh_token: s.refresh_token });
      if (error) { setErr(t('auth_failed')); return; }
      try { localStorage.removeItem('fns-mode'); } catch {}
      onDone();
    } catch { setErr(t('error_generic')); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit}>
      {signup && <Field label={t('your_name')} id="ph-n"><input id="ph-n" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} /></Field>}
      <Field label={t('mobile')} id="ph-p"><input id="ph-p" type="tel" dir="ltr" inputMode="tel" autoComplete="tel" placeholder="03XX-XXXXXXX" required value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
      <Field label={t('pin')} id="ph-pin" hint={signup ? t('pin_hint') : undefined}>
        <input id="ph-pin" type="password" dir="ltr" inputMode="numeric" autoComplete={signup ? 'new-password' : 'current-password'} maxLength={6} pattern="\d{6}" required className="pin" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} />
      </Field>
      {err && <p className="err">{err}</p>}
      <button className="btn primary block" disabled={busy || disabled}>{busy ? t('loading') : signup ? t('signup_btn') : t('login_btn')}</button>
    </form>
  );
}

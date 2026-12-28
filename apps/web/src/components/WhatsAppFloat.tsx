'use client';
import { usePlatform } from '@/lib/platform';
import { supportWa } from '@/lib/supabase';
import { useLang } from '@/lib/lang';

/** Green WhatsApp button at the bottom of website pages (Owner console → Marketing turns it on or off). */
export function WhatsAppFloat() {
  const p = usePlatform();
  const { t } = useLang();
  if (p.marketing?.whatsapp_button === false) return null;
  const n = (p.support_whatsapp || '').replace(/\D/g, '') || supportWa();
  if (!n) return null;
  const href = `https://wa.me/${n}?text=${encodeURIComponent(p.marketing?.whatsapp_text || '')}`;
  return (
    <a className="wa-float" href={href} target="_blank" rel="noopener noreferrer" aria-label={t('wa_float')}>
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><path fill="#fff" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.6c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1 1-3.8-.3-.4A10.6 10.6 0 1 1 16 26.6zm5.8-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7 0a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.5 1.1 2.9 1.2 3.1 2.1 3.2 5.1 4.5c1.9.8 2.6.9 3.6.7.6-.1 1.9-.8 2.1-1.5s.3-1.4.2-1.5-.2-.2-.5-.3z"/></svg>
      <span>{t('wa_float')}</span>
    </a>
  );
}

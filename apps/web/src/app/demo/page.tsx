'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useLang } from '@/lib/lang';

/** Opens the app with a sample shop that lives only in this browser. */
export default function Demo() {
  const router = useRouter();
  const { t } = useLang();
  useEffect(() => {
    try { localStorage.setItem('fns-mode', 'demo'); } catch {}
    router.replace('/app');
  }, [router]);
  return <div className="boot"><p>{t('loading')}</p></div>;
}

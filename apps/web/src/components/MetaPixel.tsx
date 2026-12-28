'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { usePlatform } from '@/lib/platform';
import { publicConfig } from '@/lib/supabase';
import { captureSource, setPixel, track } from '@/lib/track';

/** Pages where the Pixel runs: the website and sign-up flow. Never inside the shop app or the Owner console. */
const PUBLIC = (p: string) => !p.startsWith('/app') && !p.startsWith('/admin') && !p.startsWith('/t/');

/** Loads the Meta Pixel when the Owner console (or META_PIXEL_ID) has a Pixel ID, and sends PageView on each page. */
export function MetaPixel() {
  const path = usePathname() || '/';
  const id = (usePlatform().marketing?.meta_pixel_id || publicConfig().metaPixel || '').replace(/\D/g, '');
  useEffect(() => { captureSource(); }, []);
  // Clicks that show interest: start sign-up, try the demo, message on WhatsApp.
  useEffect(() => {
    if (!id) return;
    const on = (e: MouseEvent) => {
      const a = (e.target as HTMLElement)?.closest?.('a');
      const h = a?.getAttribute('href') || '';
      if (!h || !PUBLIC(window.location.pathname)) return;
      if (/^https:\/\/(wa\.me|api\.whatsapp\.com)/.test(h)) track('Contact', { content_name: 'whatsapp' });
      else if (h.startsWith('/signup')) track('Lead', { content_name: 'signup_click' });
      else if (h.startsWith('/demo')) track('ViewContent', { content_name: 'demo' });
    };
    document.addEventListener('click', on, true);
    // Pricing seen
    const el = document.getElementById('pricing');
    let io: IntersectionObserver | null = null;
    if (el && 'IntersectionObserver' in window) {
      io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { track('ViewContent', { content_name: 'pricing' }); io?.disconnect(); } }, { threshold: 0.3 });
      io.observe(el);
    }
    return () => { document.removeEventListener('click', on, true); io?.disconnect(); };
  }, [id, path]);
  useEffect(() => {
    if (!id || !PUBLIC(path)) return;
    setPixel(id);
    if (!window.fbq) {
      const f = function (...a: unknown[]) { (f as unknown as { callMethod?: (...x: unknown[]) => void; queue: unknown[] }).callMethod ? (f as unknown as { callMethod: (...x: unknown[]) => void }).callMethod(...a) : (f as unknown as { queue: unknown[] }).queue.push(a); } as unknown as NonNullable<Window['fbq']>;
      Object.assign(f, { push: f, loaded: true, version: '2.0', queue: [] });
      window.fbq = f; window._fbq = f;
      const s = document.createElement('script');
      s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(s);
      window.fbq('init', id);
    }
    track('PageView');
  }, [id, path]);
  return null;
}

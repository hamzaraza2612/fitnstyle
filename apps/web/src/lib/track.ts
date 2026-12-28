'use client';
/**
 * Marketing events for Meta (Facebook / Instagram) ads.
 * Each event goes to the Pixel in the browser and, with the same event id, to our server, which passes it to Meta's
 * Conversions API (works even when the browser blocks the Pixel). Meta keeps one copy of the two.
 * Nothing is sent when no Pixel ID is set in the Owner console.
 */
type FbqFn = ((...a: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };
declare global { interface Window { fbq?: FbqFn; _fbq?: FbqFn } }

export type MetaEvent = 'PageView' | 'ViewContent' | 'Lead' | 'Contact' | 'CompleteRegistration' | 'StartTrial' | 'InitiateCheckout' | 'Purchase' | 'Subscribe';

let pixelId = '';
export const setPixel = (id: string) => { pixelId = id; };
export const pixelOn = () => !!pixelId;

const eventId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function track(event: MetaEvent, data: Record<string, unknown> = {}, user?: { email?: string; phone?: string }) {
  if (!pixelId || typeof window === 'undefined') return;
  const id = eventId();
  try { window.fbq?.('track', event, data, { eventID: id }); } catch {}
  try {
    const body = JSON.stringify({ event, event_id: id, data, url: window.location.href, user });
    if (navigator.sendBeacon && !user) navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' }));
    else void fetch('/api/track', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true });
  } catch {}
}

/* ---------------------------------------------------------------- where visitors come from */
const SRC = 'fns_src';
const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'] as const;

/** Remembers the ad / campaign a visitor came from (90 days), so the Owner console can show which ads bring shops. */
export function captureSource() {
  if (typeof window === 'undefined') return;
  try {
    const q = new URLSearchParams(window.location.search);
    const got: Record<string, string> = {};
    KEYS.forEach((k) => { const v = q.get(k); if (v) got[k] = v.slice(0, 200); });
    const ref = document.referrer && !document.referrer.startsWith(window.location.origin) ? document.referrer.slice(0, 200) : '';
    const old = getSource();
    if (Object.keys(got).length || (!old && ref)) {
      const v = { ...got, landing: window.location.pathname, referrer: ref, at: new Date().toISOString() };
      document.cookie = `${SRC}=${encodeURIComponent(JSON.stringify(v))}; path=/; max-age=${90 * 86400}; samesite=lax`;
    }
    // Meta's click id cookie, same format the Pixel uses, so server events match the ad click.
    const fbclid = q.get('fbclid');
    if (fbclid) document.cookie = `_fbc=fb.1.${Date.now()}.${fbclid}; path=/; max-age=${90 * 86400}; samesite=lax`;
  } catch {}
}

export function getSource(): Record<string, string> | null {
  try {
    const m = document.cookie.match(/(?:^|; )fns_src=([^;]+)/);
    return m ? JSON.parse(decodeURIComponent(m[1])) : null;
  } catch { return null; }
}

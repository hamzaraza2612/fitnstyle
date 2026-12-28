import 'server-only';
import { serverPublicConfig } from './supabase';

type Prices = Record<string, { monthly: number }>;

/** Plan prices for server-rendered parts (search engine data). Falls back to the built-in prices. */
export async function serverPlanPrices(): Promise<Prices | null> {
  const cfg = serverPublicConfig();
  const base = (process.env.SUPABASE_INTERNAL_URL || cfg.supabaseUrl).replace(/\/+$/, '');
  if (!base || !cfg.anonKey) return null;
  try {
    const r = await fetch(`${base}/rest/v1/rpc/get_platform_settings`, {
      method: 'POST', headers: { apikey: cfg.anonKey, 'content-type': 'application/json' }, body: '{}',
      next: { revalidate: 300 }, signal: AbortSignal.timeout(1500),
    });
    if (!r.ok) return null;
    return ((await r.json()) as { plans?: Prices }).plans || null;
  } catch {
    return null;
  }
}

/** Owner console feature switches, for API routes. A feature counts as on if the settings cannot be read. */
export async function serverFeature(key: string): Promise<boolean> {
  const cfg = serverPublicConfig();
  const base = (process.env.SUPABASE_INTERNAL_URL || cfg.supabaseUrl).replace(/\/+$/, '');
  if (!base || !cfg.anonKey) return true;
  try {
    const r = await fetch(`${base}/rest/v1/rpc/get_platform_settings`, {
      method: 'POST', headers: { apikey: cfg.anonKey, 'content-type': 'application/json' }, body: '{}', cache: 'no-store', signal: AbortSignal.timeout(2000),
    });
    if (!r.ok) return true;
    const f = ((await r.json()) as { features?: Record<string, boolean> }).features;
    return f?.[key] !== false;
  } catch {
    return true;
  }
}

/** Marketing settings for server code (Pixel ID, domain verification). */
export async function serverMarketing(): Promise<{ meta_pixel_id: string; meta_domain_verification: string }> {
  const env = { meta_pixel_id: (process.env.META_PIXEL_ID || '').replace(/\D/g, ''), meta_domain_verification: process.env.META_DOMAIN_VERIFICATION || '' };
  const cfg = serverPublicConfig();
  const base = (process.env.SUPABASE_INTERNAL_URL || cfg.supabaseUrl).replace(/\/+$/, '');
  if (!base || !cfg.anonKey) return env;
  try {
    const r = await fetch(`${base}/rest/v1/rpc/get_platform_settings`, {
      method: 'POST', headers: { apikey: cfg.anonKey, 'content-type': 'application/json' }, body: '{}', next: { revalidate: 60 }, signal: AbortSignal.timeout(2000),
    });
    if (!r.ok) return env;
    const m = ((await r.json()) as { marketing?: { meta_pixel_id?: string; meta_domain_verification?: string } }).marketing || {};
    return {
      meta_pixel_id: String(m.meta_pixel_id || '').replace(/\D/g, '') || env.meta_pixel_id,
      meta_domain_verification: String(m.meta_domain_verification || '').trim() || env.meta_domain_verification,
    };
  } catch {
    return env;
  }
}

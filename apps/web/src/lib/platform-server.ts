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

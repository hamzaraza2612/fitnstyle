import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Configuration is read at runtime, not baked in at build time, so one Docker image works on any server.
 *
 * Server: plain environment variables (see .env.example at the repo root).
 * Browser: the root layout writes the public values into window.__FNS before the app starts.
 * NEXT_PUBLIC_* variables still work as a fallback for a Vercel + Supabase Cloud setup.
 */
export type PublicConfig = { supabaseUrl: string; anonKey: string; siteUrl: string; supportWa: string; metaPixel?: string };

declare global {
  interface Window { __FNS?: Partial<PublicConfig> }
}

const clean = (u: string) => u.replace(/\/$/, '');

/** Public values, computed on the server from the environment. */
export function serverPublicConfig(): PublicConfig {
  const site = clean(process.env.PUBLIC_URL || process.env.NEXT_PUBLIC_SITE_URL || 'https://fitnstyle.fit');
  return {
    // Self-hosted: the gateway serves Supabase on the same domain as the site.
    supabaseUrl: clean(process.env.SUPABASE_PUBLIC_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || site),
    anonKey: process.env.ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
    siteUrl: site,
    supportWa: process.env.SUPPORT_WHATSAPP || process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '923000000000',
    metaPixel: (process.env.META_PIXEL_ID || '').replace(/\D/g, ''),
  };
}

export function publicConfig(): PublicConfig {
  if (typeof window === 'undefined') return serverPublicConfig();
  const w = window.__FNS || {};
  return {
    supabaseUrl: clean(w.supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL || window.location.origin),
    anonKey: w.anonKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
    siteUrl: clean(w.siteUrl || process.env.NEXT_PUBLIC_SITE_URL || window.location.origin),
    supportWa: w.supportWa || process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '923000000000',
    metaPixel: w.metaPixel || '',
  };
}

export const siteUrl = () => publicConfig().siteUrl;
export const supportWa = () => publicConfig().supportWa;
export const supabaseConfigured = () => !!publicConfig().anonKey;

let client: SupabaseClient | null = null;

/** Browser client. The session is kept in localStorage by supabase-js. */
export function sb(): SupabaseClient {
  const c = publicConfig();
  if (!c.anonKey) throw new Error('Supabase is not configured');
  if (!client) client = createClient(c.supabaseUrl, c.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}

/** Server-side client with the service role key. Only import from route handlers. */
export function sbAdmin(): SupabaseClient {
  const key = process.env.SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  // Inside Docker the web container talks to the gateway over the private network.
  const url = clean(process.env.SUPABASE_INTERNAL_URL || serverPublicConfig().supabaseUrl);
  if (!url || !key) throw new Error('SERVICE_ROLE_KEY is not set');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Origin used in links the customer receives (QR, WhatsApp). Demo mode uses the current address. */
export function publicOrigin(): string {
  if (typeof window !== 'undefined' && !supabaseConfigured()) return window.location.origin;
  return siteUrl();
}

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://fitnstyle.fit').replace(/\/$/, '');
export const SUPPORT_WA = process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '923000000000';

export const supabaseConfigured = () => !!(SUPABASE_URL && SUPABASE_ANON);

let client: SupabaseClient | null = null;

/** Browser client. The session is kept in localStorage by supabase-js. */
export function sb(): SupabaseClient {
  if (!supabaseConfigured()) throw new Error('Supabase is not configured');
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}

/** Server-side client with the service role key. Only import from route handlers. */
export function sbAdmin(): SupabaseClient {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false } });
}

/** Origin used in links the customer receives (QR, WhatsApp). */
export function publicOrigin(): string {
  if (typeof window !== 'undefined' && !supabaseConfigured()) return window.location.origin;
  return SITE_URL;
}

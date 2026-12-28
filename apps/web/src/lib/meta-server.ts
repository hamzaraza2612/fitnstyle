import 'server-only';
import { createHash } from 'node:crypto';

/**
 * Meta Conversions API: sends events from our server (needs META_CAPI_TOKEN in .env and a Pixel ID).
 * Email and phone are lower-cased / normalised and SHA-256 hashed before they leave the server, as Meta requires.
 */
const sha = (v: string) => createHash('sha256').update(v.trim().toLowerCase()).digest('hex');
export const hashEmail = (e?: string | null) => (e && /@/.test(e) && !/@phone\.fitnstyle\.fit$/i.test(e) ? sha(e) : undefined);
export function hashPhone(p?: string | null) {
  let d = String(p || '').replace(/\D/g, '');
  if (!d) return undefined;
  if (d.startsWith('0')) d = '92' + d.slice(1);
  return sha(d);
}

export type CapiEvent = {
  event_name: string; event_id: string; event_source_url?: string; action_source?: 'website' | 'system_generated';
  user_data: Record<string, unknown>; custom_data?: Record<string, unknown>;
};

export async function sendCapi(pixelId: string, ev: CapiEvent): Promise<boolean> {
  const token = process.env.META_CAPI_TOKEN;
  if (!token || !pixelId) return false;
  const body: Record<string, unknown> = { data: [{ action_source: 'website', event_time: Math.floor(Date.now() / 1000), ...ev }] };
  if (process.env.META_TEST_EVENT_CODE) body.test_event_code = process.env.META_TEST_EVENT_CODE;
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${pixelId}/events?access_token=${encodeURIComponent(token)}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) console.error('meta capi', r.status, (await r.text()).slice(0, 300));
    return r.ok;
  } catch (e) {
    console.error('meta capi', e instanceof Error ? e.message : e);
    return false;
  }
}

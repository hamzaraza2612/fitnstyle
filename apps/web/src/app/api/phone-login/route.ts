import { NextResponse } from 'next/server';
import { serverPublicConfig } from '@/lib/supabase';
import { normalizePk, phoneEmail, validPin } from '@/lib/phone';
import { pinPassword } from '@/lib/pin-server';
import { blocked, fail, hit, clear } from '@/lib/ratelimit';

import { serverFeature } from '@/lib/platform-server';

export const dynamic = 'force-dynamic';

/**
 * Mobile + PIN login. A 6-digit PIN is short, so wrong tries are limited here:
 * 5 wrong PINs lock that number for 15 minutes, and one address can try 30 times an hour.
 */
export async function POST(req: Request) {
  if (!(await serverFeature('phone_login'))) return NextResponse.json({ error: 'FEATURE_OFF' }, { status: 403 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  const b = (await req.json().catch(() => ({}))) as { phone?: string; pin?: string };
  const p = normalizePk(b.phone || '');
  if (!p || !validPin(String(b.pin || ''))) return NextResponse.json({ error: 'BAD_INPUT' }, { status: 400 });
  if (blocked(`pin:${p}`) || !hit(`pinip:${ip}`, 30, 3600_000)) return NextResponse.json({ error: 'LOCKED' }, { status: 429 });
  const cfg = serverPublicConfig();
  const base = (process.env.SUPABASE_INTERNAL_URL || cfg.supabaseUrl).replace(/\/+$/, '');
  const r = await fetch(`${base}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: cfg.anonKey, 'content-type': 'application/json' },
    body: JSON.stringify({ email: phoneEmail(p), password: pinPassword(p, String(b.pin)) }),
  }).catch(() => null);
  if (!r || !r.ok) {
    if (r && r.status === 400) fail(`pin:${p}`, 5, 15 * 60_000);
    return NextResponse.json({ error: 'AUTH_FAILED' }, { status: 401 });
  }
  clear(`pin:${p}`);
  const s = (await r.json()) as { access_token: string; refresh_token: string };
  return NextResponse.json({ access_token: s.access_token, refresh_token: s.refresh_token });
}

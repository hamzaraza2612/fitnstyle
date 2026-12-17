import { NextResponse } from 'next/server';
import { sbAdmin } from '@/lib/supabase';
import { normalizePk, phoneEmail, validPin } from '@/lib/phone';
import { pinPassword } from '@/lib/pin-server';
import { hit } from '@/lib/ratelimit';

import { serverFeature } from '@/lib/platform-server';

export const dynamic = 'force-dynamic';

/** Creates a mobile + PIN account. The client then logs in through /api/phone-login. */
export async function POST(req: Request) {
  if (!(await serverFeature('phone_login'))) return NextResponse.json({ error: 'FEATURE_OFF' }, { status: 403 });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  if (!hit(`su:${ip}`, 5, 3600_000)) return NextResponse.json({ error: 'TOO_MANY' }, { status: 429 });
  const b = (await req.json().catch(() => ({}))) as { phone?: string; pin?: string; name?: string };
  const p = normalizePk(b.phone || '');
  if (!p || !validPin(String(b.pin || ''))) return NextResponse.json({ error: 'BAD_INPUT' }, { status: 400 });
  try {
    const { error } = await sbAdmin().auth.admin.createUser({
      email: phoneEmail(p), password: pinPassword(p, String(b.pin)), email_confirm: true,
      user_metadata: { full_name: String(b.name || '').trim().slice(0, 80), phone: p },
    });
    if (error) {
      if (/already|registered|exists/i.test(error.message)) return NextResponse.json({ error: 'PHONE_TAKEN' }, { status: 409 });
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'failed' }, { status: 500 });
  }
}

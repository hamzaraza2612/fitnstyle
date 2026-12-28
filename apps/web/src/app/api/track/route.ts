import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { hashEmail, hashPhone, sendCapi } from '@/lib/meta-server';
import { serverMarketing } from '@/lib/platform-server';
import { hit } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

const ALLOWED = new Set(['PageView', 'ViewContent', 'Lead', 'Contact', 'CompleteRegistration', 'StartTrial', 'InitiateCheckout']);
const cookie = (h: string, k: string) => (h.match(new RegExp(`(?:^|; )${k}=([^;]+)`)) || [])[1];

/** Browser events, passed on to Meta's Conversions API with the visitor's IP, browser and Meta cookies. */
export async function POST(req: Request) {
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('x-real-ip') || '';
  if (!hit(`trk:${ip}`, 120, 60_000)) return new NextResponse(null, { status: 204 });
  const b = (await req.json().catch(() => ({}))) as { event?: string; event_id?: string; data?: Record<string, unknown>; url?: string; user?: { email?: string; phone?: string } };
  if (!b.event || !ALLOWED.has(b.event) || !b.event_id) return new NextResponse(null, { status: 204 });
  const m = await serverMarketing();
  if (!m.meta_pixel_id || !process.env.META_CAPI_TOKEN) return new NextResponse(null, { status: 204 });
  const ck = req.headers.get('cookie') || '';
  const data: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(b.data || {}).slice(0, 12)) if (['string', 'number', 'boolean'].includes(typeof v)) data[k] = v;
  await sendCapi(m.meta_pixel_id, {
    event_name: b.event, event_id: String(b.event_id).slice(0, 64), event_source_url: String(b.url || '').slice(0, 500),
    user_data: {
      client_ip_address: ip || undefined, client_user_agent: req.headers.get('user-agent') || undefined,
      fbp: cookie(ck, '_fbp'), fbc: cookie(ck, '_fbc'),
      em: hashEmail(b.user?.email) ? [hashEmail(b.user?.email)] : undefined,
      ph: hashPhone(b.user?.phone) ? [hashPhone(b.user?.phone)] : undefined,
      country: [createHash('sha256').update('pk').digest('hex')],
    },
    custom_data: data,
  });
  return new NextResponse(null, { status: 204 });
}

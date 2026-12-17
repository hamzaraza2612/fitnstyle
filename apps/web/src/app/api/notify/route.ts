import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import { garmentOf, orderDue, orderTotal, rs, trackUrl, type Order, type Payment, type Shop } from '@fitnstyle/core';
import { serverPublicConfig } from '@/lib/supabase';

import { serverFeature } from '@/lib/platform-server';

export const dynamic = 'force-dynamic';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const sent = new Map<string, number>();

/**
 * Emails a customer about their order (booked or ready).
 * The caller's own sign-in is used to read the order, so a user can only email about orders of their own shop.
 */
export async function POST(req: Request) {
  if (!(await serverFeature('order_email'))) return NextResponse.json({ error: 'FEATURE_OFF' }, { status: 403 });
  const host = process.env.SMTP_HOST, from = process.env.SMTP_ADMIN_EMAIL;
  if (!host || !from) return NextResponse.json({ ok: false, reason: 'smtp_not_set' }, { status: 200 });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const body = (await req.json().catch(() => ({}))) as { order_id?: string; kind?: string };
  if (!token || !body.order_id || !['booked', 'ready'].includes(String(body.kind))) return NextResponse.json({ ok: false }, { status: 400 });
  const key = `${body.order_id}:${body.kind}`;
  if (sent.has(key)) return NextResponse.json({ ok: true, repeat: true });

  const cfg = serverPublicConfig();
  const url = (process.env.SUPABASE_INTERNAL_URL || cfg.supabaseUrl).replace(/\/+$/, '');
  const c = createClient(url, cfg.anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: o } = await c.from('orders').select('*').eq('id', body.order_id).maybeSingle();
  if (!o) return NextResponse.json({ ok: false }, { status: 404 });
  const [{ data: cu }, { data: shop }, { data: pays }] = await Promise.all([
    c.from('customers').select('name, email').eq('id', o.customer_id).maybeSingle(),
    c.from('shops').select('*').eq('id', o.shop_id).maybeSingle(),
    c.from('payments').select('*').eq('order_id', o.id),
  ]);
  const to = String(cu?.email || '').trim();
  if (!shop || !/^\S+@\S+\.\S+$/.test(to) || !(shop as Shop).settings?.emailNotify) return NextResponse.json({ ok: false, reason: 'no_email' });

  const s = shop as Shop;
  const order = { ...o, discount: Number(o.discount) || 0 } as Order;
  const payments = ((pays || []) as Payment[]).map((p) => ({ ...p, amount: Number(p.amount) }));
  const total = orderTotal(order), due = orderDue(order, payments);
  const items = order.items.map((i) => `<li>${esc(i.qty)} × ${esc(garmentOf(s.settings.garments, i.garment).en)}${i.style ? ` <span style="color:#666">(${esc(i.style)})</span>` : ''}</li>`).join('');
  const link = trackUrl((process.env.SITE_URL || cfg.siteUrl || '').replace(/\/+$/, ''), order.track_code);
  const ready = body.kind === 'ready';
  const subject = ready ? `Your order #${order.no} is ready — ${s.name}` : `Order #${order.no} booked — ${s.name}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#111">
    <div style="background:#0A1325;color:#F2C96E;padding:18px 22px;border-radius:10px 10px 0 0"><b style="font-size:18px">${esc(s.name)}</b></div>
    <div style="border:1px solid #e5e0d4;border-top:0;padding:20px 22px;border-radius:0 0 10px 10px">
      <p>Assalam o Alaikum ${esc(cu?.name)},</p>
      <p>${ready ? `Your order <b>#${order.no}</b> is ready. You can collect it from the shop.` : `Thank you. Your order <b>#${order.no}</b> is booked for delivery on <b>${esc(order.delivery_date)}</b>.`}</p>
      <ul>${items}</ul>
      <p>Total: <b>${rs(total)}</b><br/>Balance: <b>${rs(due)}</b></p>
      <p><a href="${esc(link)}" style="background:#F2C96E;color:#1A1300;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold">Track your order</a></p>
      <p style="color:#666;font-size:13px">${esc(s.address)}${s.city ? ', ' + esc(s.city) : ''} · ${esc(s.phone)}</p>
    </div></div>`;
  try {
    const port = Number(process.env.SMTP_PORT || 587);
    const tx = nodemailer.createTransport({ host, port, secure: port === 465, auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' } : undefined });
    await tx.sendMail({ from: `"${(s.name || process.env.SMTP_SENDER_NAME || 'FitNStyle').replace(/"/g, '')}" <${from}>`, to, subject, html, replyTo: undefined });
    sent.set(key, Date.now());
    if (sent.size > 5000) sent.delete(sent.keys().next().value!);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('notify email failed', e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false, reason: 'send_failed' }, { status: 502 });
  }
}

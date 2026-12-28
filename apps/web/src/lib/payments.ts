import 'server-only';
import crypto from 'node:crypto';
import { priceFor } from '@fitnstyle/core';
import { sbAdmin, serverPublicConfig } from './supabase';
import { hashEmail, hashPhone, sendCapi } from './meta-server';
import { serverMarketing } from './platform-server';

const SITE = () => serverPublicConfig().siteUrl;

/* ------------------------------------------------------------------ shared */
export type StartBody = { shopId: string; plan: 'basic' | 'starter' | 'pro' | 'plus'; period: 'monthly' | 'yearly' };

export class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** Checks the caller's Supabase token and that they own or manage the shop. Creates a pending payment row. */
export async function createPending(req: Request, gateway: 'jazzcash' | 'easypaisa') {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Not signed in');
  const body = (await req.json()) as StartBody;
  if (!['basic', 'starter', 'pro', 'plus'].includes(body.plan) || !['monthly', 'yearly'].includes(body.period)) throw new HttpError(400, 'Bad plan');
  const admin = sbAdmin();
  const { data: u, error: ue } = await admin.auth.getUser(token);
  if (ue || !u.user) throw new HttpError(401, 'Session expired');
  const { data: m } = await admin.from('shop_members').select('role').eq('shop_id', body.shopId).eq('user_id', u.user.id).single();
  if (!m || !['owner', 'manager'].includes(m.role)) throw new HttpError(403, 'Only the owner or a manager can pay');
  // The owner sets prices in /admin → Settings; fall back to the built-in price list.
  const { data: cfg } = await admin.rpc('get_platform_settings');
  const pcfg = (cfg as { plans?: Record<string, Record<string, number | boolean>> } | null)?.plans?.[body.plan];
  if (pcfg && pcfg.visible === false) {
    // A hidden plan can only be renewed by a shop already on it.
    const { data: sh } = await admin.from('shops').select('plan').eq('id', body.shopId).single();
    if (sh?.plan !== body.plan) throw new HttpError(400, 'This plan is not offered right now');
  }
  const dbPrice = Number(pcfg?.[body.period]);
  const amount = Number.isFinite(dbPrice) && dbPrice > 0 ? dbPrice : priceFor(body.plan, body.period);
  const txnRef = 'FNS' + pkNow().stamp + crypto.randomBytes(2).toString('hex').toUpperCase();
  const { error } = await admin.from('subscription_payments').insert({
    shop_id: body.shopId, gateway, plan: body.plan, period: body.period, amount, status: 'pending', txn_ref: txnRef, created_by: u.user.id,
  });
  if (error) throw new HttpError(500, error.message);
  return { ...body, amount, txnRef, email: u.user.email || '' };
}

export async function markFailed(txnRef: string, response: unknown) {
  await sbAdmin().from('subscription_payments').update({ status: 'failed', gateway_response: response }).eq('txn_ref', txnRef).eq('status', 'pending');
}
export async function activate(txnRef: string, response: unknown): Promise<boolean> {
  const { data, error } = await sbAdmin().rpc('activate_subscription', { p_txn_ref: txnRef, p_response: response });
  const ok = !error && data === true;
  if (ok) void reportPurchase(txnRef);
  return ok;
}

/** Tells Meta ads about a paid plan (Conversions API), so campaigns can learn which ads bring paying shops. */
async function reportPurchase(txnRef: string) {
  try {
    const m = await serverMarketing();
    if (!m.meta_pixel_id || !process.env.META_CAPI_TOKEN) return;
    const a = sbAdmin();
    const { data: p } = await a.from('subscription_payments').select('amount, plan, period, shop_id').eq('txn_ref', txnRef).single();
    if (!p) return;
    const { data: shop } = await a.from('shops').select('phone, signup_source').eq('id', p.shop_id).single();
    const { data: own } = await a.from('shop_members').select('user_id').eq('shop_id', p.shop_id).eq('role', 'owner').limit(1).maybeSingle();
    let email: string | undefined;
    if (own?.user_id) { const u = await a.auth.admin.getUserById(own.user_id); email = u.data.user?.email || undefined; }
    const src = (shop?.signup_source || {}) as { fbclid?: string; at?: string };
    await sendCapi(m.meta_pixel_id, {
      event_name: 'Purchase', event_id: `pay-${txnRef}`, action_source: 'website', event_source_url: billingUrl('ok'),
      user_data: {
        em: hashEmail(email) ? [hashEmail(email)] : undefined, ph: hashPhone(shop?.phone) ? [hashPhone(shop?.phone)] : undefined,
        external_id: [crypto.createHash('sha256').update(String(p.shop_id)).digest('hex')],
        fbc: src.fbclid ? `fb.1.${new Date(src.at || Date.now()).getTime()}.${src.fbclid}` : undefined,
      },
      custom_data: { currency: 'PKR', value: Number(p.amount), content_name: `${p.plan} ${p.period}`, content_category: 'subscription' },
    });
  } catch (e) { console.error('purchase report', e instanceof Error ? e.message : e); }
}
export async function pendingRow(txnRef: string) {
  const { data } = await sbAdmin().from('subscription_payments').select('*').eq('txn_ref', txnRef).single();
  return data as { amount: number; status: string; shop_id: string } | null;
}

/** Pakistan time stamps (gateways expect local PKT, UTC+5). */
export function pkNow(addMinutes = 0) {
  const d = new Date(Date.now() + (5 * 60 + addMinutes) * 60000);
  const p = (n: number) => String(n).padStart(2, '0');
  const ymd = `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}`;
  const hms = `${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`;
  return { stamp: ymd + hms, ymd, hms };
}

export const billingUrl = (q: string) => `${SITE()}/app/billing?pay=${q}`;

/* ------------------------------------------------------------------ JazzCash (Hosted Checkout v1.1) */
const JC_URL = {
  sandbox: 'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/',
  live: 'https://payments.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform/',
};

function jcEnv() {
  const merchantId = process.env.JAZZCASH_MERCHANT_ID, password = process.env.JAZZCASH_PASSWORD, salt = process.env.JAZZCASH_INTEGRITY_SALT;
  if (!merchantId || !password || !salt) throw new HttpError(503, 'JazzCash is not configured');
  return { merchantId, password, salt, url: process.env.JAZZCASH_ENV === 'live' ? JC_URL.live : JC_URL.sandbox };
}

/** HMAC-SHA256 over salt & every non-empty pp_ field value, keys sorted A-Z. */
export function jazzcashHash(fields: Record<string, string>, salt: string): string {
  const str = Object.keys(fields)
    .filter((k) => k.toLowerCase().startsWith('pp_') && k !== 'pp_SecureHash' && fields[k] !== '' && fields[k] != null)
    .sort()
    .map((k) => fields[k])
    .join('&');
  return crypto.createHmac('sha256', salt).update(`${salt}&${str}`).digest('hex').toUpperCase();
}

export function jazzcashForm(p: { txnRef: string; amount: number; plan: string; period: string; shopId: string }) {
  const env = jcEnv();
  const now = pkNow(), exp = pkNow(60);
  const f: Record<string, string> = {
    pp_Version: '1.1',
    pp_TxnType: '',
    pp_Language: 'EN',
    pp_MerchantID: env.merchantId,
    pp_SubMerchantID: '',
    pp_Password: env.password,
    pp_BankID: '',
    pp_ProductID: '',
    pp_TxnRefNo: p.txnRef,
    pp_Amount: String(Math.round(p.amount * 100)), // paisa
    pp_TxnCurrency: 'PKR',
    pp_TxnDateTime: now.stamp,
    pp_BillReference: 'fitnstyle',
    pp_Description: `FitNStyle ${p.plan} ${p.period}`,
    pp_TxnExpiryDateTime: exp.stamp,
    pp_ReturnURL: `${SITE()}/api/pay/jazzcash/return`,
    ppmpf_1: p.shopId,
    ppmpf_2: p.plan,
    ppmpf_3: p.period,
    ppmpf_4: '',
    ppmpf_5: '',
  };
  f.pp_SecureHash = jazzcashHash(f, env.salt);
  return { action: env.url, fields: f };
}

export function jazzcashVerify(fields: Record<string, string>): boolean {
  const { salt } = jcEnv();
  const got = (fields.pp_SecureHash || '').toUpperCase();
  const want = jazzcashHash(fields, salt);
  return got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

/* ------------------------------------------------------------------ Easypaisa (Easypay hosted checkout) */
const EP = {
  sandbox: { base: 'https://easypaystg.easypaisa.com.pk', },
  live: { base: 'https://easypay.easypaisa.com.pk' },
};

function epEnv() {
  const storeId = process.env.EASYPAISA_STORE_ID, hashKey = process.env.EASYPAISA_HASH_KEY;
  if (!storeId || !hashKey) throw new HttpError(503, 'Easypaisa is not configured');
  // EASYPAISA_BASE_URL is only for automated tests against a mock gateway.
  const base = process.env.EASYPAISA_BASE_URL || (process.env.EASYPAISA_ENV === 'live' ? EP.live.base : EP.sandbox.base);
  return {
    storeId, hashKey, base,
    indexUrl: `${base}/easypay/Index.jsf`,
    confirmUrl: `${base}/easypay/Confirm.jsf`,
    inquireUrl: `${base}/easypay-service/rest/v4/inquire-transaction`,
  };
}

/** AES-128-ECB (PKCS5) of the alphabetically sorted query string, base64. */
export function easypaisaHash(params: Record<string, string>, hashKey: string): string {
  const str = Object.keys(params).filter((k) => params[k] !== '' && params[k] != null).sort().map((k) => `${k}=${params[k]}`).join('&');
  const key = Buffer.from(hashKey, 'utf8');
  const algo = key.length === 32 ? 'aes-256-ecb' : key.length === 24 ? 'aes-192-ecb' : 'aes-128-ecb';
  const c = crypto.createCipheriv(algo, key, null);
  return Buffer.concat([c.update(str, 'utf8'), c.final()]).toString('base64');
}

export function easypaisaForm(p: { txnRef: string; amount: number; email: string }) {
  const env = epEnv();
  const exp = pkNow(60);
  const params: Record<string, string> = {
    amount: p.amount.toFixed(1),
    autoRedirect: '1',
    emailAddr: p.email,
    expiryDate: `${exp.ymd} ${exp.hms}`,
    orderRefNum: p.txnRef,
    postBackURL: `${SITE()}/api/pay/easypaisa/return`,
    storeId: env.storeId,
  };
  return { action: env.indexUrl, fields: { ...params, merchantHashedReq: easypaisaHash(params, env.hashKey) } };
}

export function easypaisaConfirmForm(authToken: string) {
  const env = epEnv();
  return { action: env.confirmUrl, fields: { auth_token: authToken, postBackURL: `${SITE()}/api/pay/easypaisa/confirm` } };
}

/** Asks Easypaisa directly whether the order was paid. The browser redirect alone is never trusted. */
export async function easypaisaInquire(orderRef: string) {
  const env = epEnv();
  const user = process.env.EASYPAISA_API_USERNAME, pass = process.env.EASYPAISA_API_PASSWORD, acc = process.env.EASYPAISA_ACCOUNT_NUM;
  if (!user || !pass || !acc) throw new HttpError(503, 'Easypaisa inquiry API is not configured');
  const r = await fetch(env.inquireUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', Credentials: Buffer.from(`${user}:${pass}`).toString('base64') },
    body: JSON.stringify({ orderId: orderRef, storeId: env.storeId, accountNum: acc }),
    cache: 'no-store',
  });
  const j = (await r.json().catch(() => ({}))) as { responseCode?: string; transactionStatus?: string; transactionAmount?: string | number };
  return { paid: j.responseCode === '0000' && String(j.transactionStatus).toUpperCase() === 'PAID', amount: Number(j.transactionAmount || 0), raw: j };
}

/* ------------------------------------------------------------------ helpers */
export function autoPostHtml(action: string, fields: Record<string, string>): Response {
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
  const inputs = Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('');
  const html = `<!doctype html><meta charset="utf-8"><title>Redirecting</title><body style="font-family:sans-serif;text-align:center;padding:40px">Redirecting to payment…<form id="f" method="POST" action="${esc(action)}">${inputs}<noscript><button>Continue</button></noscript></form><script>document.getElementById('f').submit()</script></body>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}

export async function formFields(req: Request): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const url = new URL(req.url);
  url.searchParams.forEach((v, k) => (out[k] = v));
  if (req.method === 'POST') {
    const ct = req.headers.get('content-type') || '';
    if (ct.includes('application/json')) Object.assign(out, await req.json());
    else (await req.formData()).forEach((v, k) => (out[k] = String(v)));
  }
  return out;
}

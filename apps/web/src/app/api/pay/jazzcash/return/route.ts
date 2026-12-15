import { NextResponse } from 'next/server';
import { activate, billingUrl, formFields, jazzcashVerify, markFailed, pendingRow } from '@/lib/payments';

export const runtime = 'nodejs';

/** JazzCash posts the result here. We verify the secure hash and the amount before turning the plan on. */
async function handle(req: Request) {
  const f = await formFields(req);
  const ref = f.pp_TxnRefNo || '';
  if (!ref || !jazzcashVerify(f)) return NextResponse.redirect(billingUrl('failed'), 303);
  const row = await pendingRow(ref);
  const amountOk = row && Math.round(Number(row.amount) * 100) === Number(f.pp_Amount);
  if (f.pp_ResponseCode === '000' && amountOk) {
    const ok = await activate(ref, f);
    return NextResponse.redirect(billingUrl(ok ? 'ok' : 'failed'), 303);
  }
  await markFailed(ref, f);
  return NextResponse.redirect(billingUrl('failed'), 303);
}

export const POST = handle;
export const GET = handle;

import { NextResponse } from 'next/server';
import { activate, billingUrl, easypaisaInquire, formFields, markFailed, pendingRow } from '@/lib/payments';

export const runtime = 'nodejs';

/** Step 3: Easypay sends the customer back. We confirm with the inquiry API before activating. */
async function handle(req: Request) {
  const f = await formFields(req);
  const ref = f.orderRefNumber || f.orderRefNum || '';
  if (!ref) return NextResponse.redirect(billingUrl('failed'), 303);
  const row = await pendingRow(ref);
  if (!row) return NextResponse.redirect(billingUrl('failed'), 303);
  if (row.status === 'paid') return NextResponse.redirect(billingUrl('ok'), 303);
  try {
    const q = await easypaisaInquire(ref);
    if (q.paid && Math.round(q.amount) >= Math.round(Number(row.amount))) {
      const ok = await activate(ref, { redirect: f, inquiry: q.raw });
      return NextResponse.redirect(billingUrl(ok ? 'ok' : 'failed'), 303);
    }
    await markFailed(ref, { redirect: f, inquiry: q.raw });
  } catch (e) {
    console.error('easypaisa inquiry failed', e);
  }
  return NextResponse.redirect(billingUrl('failed'), 303);
}

export const POST = handle;
export const GET = handle;

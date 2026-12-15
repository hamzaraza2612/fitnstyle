import { NextResponse } from 'next/server';
import { autoPostHtml, billingUrl, easypaisaConfirmForm, formFields } from '@/lib/payments';

export const runtime = 'nodejs';

/** Step 2 of Easypay: we receive auth_token and send the customer on to Confirm.jsf. */
async function handle(req: Request) {
  const f = await formFields(req);
  if (!f.auth_token) return NextResponse.redirect(billingUrl('failed'), 303);
  const { action, fields } = easypaisaConfirmForm(f.auth_token);
  return autoPostHtml(action, fields);
}

export const POST = handle;
export const GET = handle;

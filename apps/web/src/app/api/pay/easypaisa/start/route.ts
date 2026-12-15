import { NextResponse } from 'next/server';
import { createPending, easypaisaForm, HttpError } from '@/lib/payments';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const p = await createPending(req, 'easypaisa');
    return NextResponse.json(easypaisaForm(p));
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}

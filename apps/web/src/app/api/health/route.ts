import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Used by the Docker health check. */
export function GET() {
  return NextResponse.json({ ok: true, time: new Date().toISOString() });
}

import { NextResponse, type NextRequest } from 'next/server';

// "?lang=ur" or "?lang=en" opens the site in that language and remembers it. Search engines use
// /?lang=ur to index the Urdu home page, since they do not keep the language cookie.
export function proxy(req: NextRequest) {
  const lang = req.nextUrl.searchParams.get('lang');
  if (lang !== 'ur' && lang !== 'en') return NextResponse.next();
  const headers = new Headers(req.headers);
  headers.set('x-fns-lang', lang);
  const res = NextResponse.next({ request: { headers } });
  res.cookies.set('fns-lang', lang, { path: '/', maxAge: 31536000, sameSite: 'lax' });
  return res;
}

export const config = { matcher: ['/((?!api|_next|media|brand|.*\\..*).*)'] };

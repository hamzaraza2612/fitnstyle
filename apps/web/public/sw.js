/* FitNStyle offline support.
 * - Built files (/_next/static, logo, fonts) come from the cache first: their names change with every release.
 * - Pages are fetched fresh when online and the last copy is used when offline, so the app opens without internet.
 * - Data (auth, database, storage, our API) is never cached here; the app keeps its own offline copy.
 */
const CACHE = 'fns-v2';
const SHELL = ['/app', '/login', '/brand/mark-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const skip = (u) => /^\/(api|auth|rest|storage|realtime|pg|functions)\//.test(u.pathname) || u.pathname.startsWith('/admin');

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin || skip(u)) return;

  if (u.pathname.startsWith('/_next/static/') || u.pathname.startsWith('/brand/') || /\.(woff2?|ttf|png|svg|ico|webp)$/.test(u.pathname)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return r;
    })));
    return;
  }

  const isPage = req.mode === 'navigate';
  const isRsc = req.headers.get('RSC') === '1' || u.searchParams.has('_rsc');
  if (isPage || isRsc) {
    // Only the app and sign-in pages are kept; the website itself needs no offline copy.
    const keep = u.pathname === '/app' || u.pathname.startsWith('/app/') || u.pathname === '/login';
    e.respondWith(fetch(req).then((r) => {
      if (keep && r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return r;
    }).catch(async () => {
      const hit = await caches.match(req, { ignoreVary: true });
      if (hit) return hit;
      if (isPage && u.pathname.startsWith('/app')) {
        const shell = await caches.match('/app', { ignoreSearch: true, ignoreVary: true });
        if (shell) return shell;
      }
      return new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain' } });
    }));
  }
});

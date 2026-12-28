/* FitNStyle offline support.
 * - On install, the app's pages and every file they need are saved on the device, so the installed app
 *   opens without internet even if it was installed from the website and never opened online.
 * - Built files (/_next/static, logo, fonts) come from the cache first: their names change with every release.
 * - App pages are fetched fresh when online and the saved copy is used when offline.
 * - Data (auth, database, storage, our API) is never cached here; the app keeps its own offline copy.
 */
const CACHE = 'fns-v5';
const PAGES = ['/app', '/app/orders', '/app/customers', '/app/karigar', '/app/stock', '/app/expenses', '/app/reports',
  '/app/branches', '/app/settings', '/app/billing', '/app/my-work', '/login'];
const FILES = ['/brand/mark-192.png', '/brand/mark-512.png', '/manifest.webmanifest'];

/** Every /_next/static file a page's HTML points at (scripts, styles, fonts preloads). */
function assetsIn(html) {
  const out = new Set();
  const re = /(?:src|href)="(\/_next\/static\/[^"]+)"/g;
  let m;
  while ((m = re.exec(html))) out.add(m[1].replace(/&amp;/g, '&'));
  // chunks listed inside the inline flight data
  const re2 = /\\?"(\/_next\/static\/chunks\/[^"\\]+\.js)\\?"/g;
  while ((m = re2.exec(html))) out.add(m[1]);
  return [...out];
}

async function saveApp() {
  const c = await caches.open(CACHE);
  await c.addAll(FILES).catch(() => {});
  const assets = new Set();
  await Promise.all(PAGES.map(async (p) => {
    try {
      const r = await fetch(p, { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) return;
      const html = await r.clone().text();
      await c.put(p, r);
      assetsIn(html).forEach((a) => assets.add(a));
    } catch { /* offline right now: the pages are saved on the next visit */ }
  }));
  await Promise.all([...assets].map(async (a) => {
    if (await c.match(a)) return;
    try { const r = await fetch(a); if (r.ok) await c.put(a, r); } catch {}
  }));
}

self.addEventListener('install', (e) => { e.waitUntil(saveApp().finally(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// The page tells us which files it has loaded (fonts, lazily loaded chunks), so those are kept too.
self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'keep' && Array.isArray(d.urls)) {
    e.waitUntil(caches.open(CACHE).then(async (c) => {
      for (const u of d.urls.slice(0, 300)) {
        try {
          const url = new URL(u, self.location.origin);
          if (url.origin !== self.location.origin || !url.pathname.startsWith('/_next/static/')) continue;
          if (!(await c.match(url.pathname))) { const r = await fetch(url.pathname); if (r.ok) await c.put(url.pathname, r); }
        } catch {}
      }
    }));
  }
  if (d.type === 'save-app') e.waitUntil(saveApp());
});

const skip = (u) => /^\/(api|auth|rest|storage|realtime|pg|functions)\//.test(u.pathname) || u.pathname.startsWith('/admin');
const isAppPage = (p) => p === '/app' || p.startsWith('/app/') || p === '/login';

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin || skip(u)) return;

  if (u.pathname.startsWith('/_next/static/') || u.pathname.startsWith('/brand/') || /\.(woff2?|ttf|png|svg|ico|webp)$/.test(u.pathname)) {
    e.respondWith(caches.match(req, { ignoreSearch: u.pathname.startsWith('/_next/static/') }).then((hit) => hit || fetch(req).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return r;
    })));
    return;
  }

  const isPage = req.mode === 'navigate';
  const isRsc = req.headers.get('RSC') === '1' || u.searchParams.has('_rsc');
  if (isPage || isRsc) {
    const keep = isAppPage(u.pathname);
    // Saved under the plain path (no ?source=pwa or other extras), so the installed app finds it.
    const key = isPage && keep ? u.pathname : req;
    e.respondWith(fetch(req).then((r) => {
      if (keep && r.ok && isPage) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
      return r;
    }).catch(async () => {
      if (isRsc) {
        // Offline client-side navigation: make the router do a full page load, which the cache can serve.
        return new Response('', { status: 503 });
      }
      const hit = (await caches.match(key, { ignoreVary: true })) || (await caches.match(u.pathname, { ignoreSearch: true, ignoreVary: true }));
      if (hit) return hit;
      if (u.pathname.startsWith('/app')) {
        const shell = await caches.match('/app', { ignoreSearch: true, ignoreVary: true });
        if (shell) return shell;
      }
      return new Response('<!doctype html><meta name="viewport" content="width=device-width"><body style="font:16px system-ui;background:#0A1325;color:#F5EFE0;display:grid;place-items:center;height:100vh;margin:0;text-align:center"><div><h2>No internet</h2><p>Open FitNStyle once with internet, then it works offline.</p></div>', { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } });
    }));
  }
});

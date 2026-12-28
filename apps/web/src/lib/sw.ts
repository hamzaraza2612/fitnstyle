'use client';
/** Registers the offline helper and tells it which built files this page has loaded, so it keeps them. */
export function registerSW() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return;
  navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
    const send = () => {
      const urls = performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.includes('/_next/static/'));
      reg.active?.postMessage({ type: 'keep', urls });
    };
    if (document.readyState === 'complete') setTimeout(send, 1500); else window.addEventListener('load', () => setTimeout(send, 1500), { once: true });
    setTimeout(send, 8000);
  }).catch(() => {});
}

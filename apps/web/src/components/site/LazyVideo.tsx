'use client';
import { useEffect, useRef, useState } from 'react';

/** Silent looping clip that downloads only when it scrolls near the screen, so the first page load stays light. */
export function LazyVideo({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) { setOn(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setOn(true); io.disconnect(); } }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!on || !el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    el.play().catch(() => {});
  }, [on]);
  return <video ref={ref} src={on ? src : undefined} poster={poster} muted loop playsInline preload="none" aria-hidden="true" />;
}

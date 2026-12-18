'use client';
import { useEffect, useState } from 'react';

/** App colour mode: light, dark, or follow the phone. Remembered on this device. */
export type ThemePick = 'system' | 'light' | 'dark';
const KEY = 'fns-theme';

const resolve = (p: ThemePick): 'light' | 'dark' =>
  p === 'system' ? (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : p;

function apply(p: ThemePick) {
  const t = resolve(p);
  document.documentElement.dataset.theme = t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'light' ? '#F7F3EA' : '#0A1325');
}

/** Used by the app shell: applies the saved mode, follows the phone when on "system", and clears it on the website. */
export function useAppTheme() {
  const [pick, setPick] = useState<ThemePick>('system');
  useEffect(() => {
    let p: ThemePick = 'system';
    try { p = (localStorage.getItem(KEY) as ThemePick) || 'system'; } catch {}
    setPick(p);
    apply(p);
    const mq = window.matchMedia?.('(prefers-color-scheme: light)');
    const on = () => { let cur: ThemePick = 'system'; try { cur = (localStorage.getItem(KEY) as ThemePick) || 'system'; } catch {} if (cur === 'system') apply('system'); };
    mq?.addEventListener?.('change', on);
    return () => { mq?.removeEventListener?.('change', on); delete document.documentElement.dataset.theme; };
  }, []);
  useEffect(() => {
    const f = (e: Event) => setPick((e as CustomEvent<ThemePick>).detail);
    window.addEventListener('fns-theme', f);
    return () => window.removeEventListener('fns-theme', f);
  }, []);
  return { pick, choose: chooseTheme };
}

export function chooseTheme(p: ThemePick) {
  try { localStorage.setItem(KEY, p); } catch {}
  apply(p);
  window.dispatchEvent(new CustomEvent('fns-theme', { detail: p }));
}

/** For other screens (Settings): the current choice, kept in step with the app shell. */
export function useThemePick() {
  const [pick, setPick] = useState<ThemePick>('system');
  useEffect(() => {
    try { setPick((localStorage.getItem(KEY) as ThemePick) || 'system'); } catch {}
    const f = (e: Event) => setPick((e as CustomEvent<ThemePick>).detail);
    window.addEventListener('fns-theme', f);
    return () => window.removeEventListener('fns-theme', f);
  }, []);
  return { pick, choose: chooseTheme };
}

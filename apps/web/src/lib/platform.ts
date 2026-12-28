'use client';
import { useEffect, useState } from 'react';
import { PLANS, TRIAL_DAYS, type Plan } from '@fitnstyle/core';
import { sb, supabaseConfigured } from './supabase';

/** Settings the owner controls from /admin → Settings. Stored in the database; these are the defaults. */
export interface PlanSetting { monthly: number; yearly: number; max_users: number | null; max_orders: number | null }
export interface PlatformSettings {
  trial_days: number;
  trial_max_users: number;
  signups_open: boolean;
  support_whatsapp: string;
  announcement: { on: boolean; tone: 'info' | 'warn'; en: string; ur: string };
  plans: Record<Plan['key'], PlanSetting>;
  /** Free forever, with small limits, for shops that have not paid. */
  free_plan: { on: boolean; max_customers: number; max_orders: number };
  /** Owner console switches for every shop. */
  features: Features;
  /** Meta (Facebook / Instagram) ads and the website WhatsApp button. */
  marketing: { meta_pixel_id: string; meta_domain_verification: string; whatsapp_button: boolean; whatsapp_text: string };
}

export const FEATURE_KEYS = [
  'barcode', 'scan', 'family', 'measure_history', 'rush', 'invoice_a4', 'slip_58', 'cash_drawer', 'karigar_wages',
  'karigar_login', 'stock', 'branches', 'offline', 'phone_login', 'order_email', 'import', 'backup_restore',
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];
export type Features = Record<FeatureKey, boolean>;
export const ALL_ON = Object.fromEntries(FEATURE_KEYS.map((k) => [k, true])) as Features;

export const DEFAULT_PLATFORM: PlatformSettings = {
  trial_days: TRIAL_DAYS,
  trial_max_users: 5,
  signups_open: true,
  support_whatsapp: '',
  announcement: { on: false, tone: 'info', en: '', ur: '' },
  free_plan: { on: true, max_customers: 30, max_orders: 30 },
  features: ALL_ON,
  marketing: { meta_pixel_id: '', meta_domain_verification: '', whatsapp_button: true, whatsapp_text: 'Assalam o Alaikum, mujhe FitNStyle ke baare mein maloomat chahiye.' },
  plans: Object.fromEntries(PLANS.map((p) => [p.key, { monthly: p.monthly, yearly: p.yearly, max_users: p.maxUsers, max_orders: p.maxOrdersPerMonth }])) as PlatformSettings['plans'],
};

/** The plan cards with the owner's prices and limits applied. */
export function plansFrom(s: PlatformSettings): Plan[] {
  return PLANS.map((p) => {
    const o = s.plans[p.key];
    return o ? { ...p, monthly: Number(o.monthly), yearly: Number(o.yearly), maxUsers: o.max_users, maxOrdersPerMonth: o.max_orders } : p;
  });
}

let cache: PlatformSettings | null = null;
let inflight: Promise<PlatformSettings> | null = null;
const listeners = new Set<(s: PlatformSettings) => void>();

export function loadPlatform(force = false): Promise<PlatformSettings> {
  if (cache && !force) return Promise.resolve(cache);
  if (inflight && !force) return inflight;
  if (!supabaseConfigured()) return Promise.resolve((cache = DEFAULT_PLATFORM));
  inflight = (async () => {
    try {
      const { data, error } = await sb().rpc('get_platform_settings');
      const d = data as PlatformSettings | null;
      cache = error || !d ? DEFAULT_PLATFORM : { ...DEFAULT_PLATFORM, ...d, free_plan: { ...DEFAULT_PLATFORM.free_plan, ...(d.free_plan || {}) }, features: { ...ALL_ON, ...(d.features || {}) }, marketing: { ...DEFAULT_PLATFORM.marketing, ...(d.marketing || {}) } };
    } catch {
      cache = DEFAULT_PLATFORM;
    }
    inflight = null;
    listeners.forEach((l) => l(cache!));
    return cache;
  })();
  return inflight;
}

/** Saved settings put straight into the cache, so open pages update at once. */
export function setPlatformCache(s: PlatformSettings) {
  cache = s;
  listeners.forEach((l) => l(s));
}

export function usePlatform(): PlatformSettings {
  const [s, setS] = useState<PlatformSettings>(cache || DEFAULT_PLATFORM);
  useEffect(() => {
    listeners.add(setS);
    void loadPlatform().then(setS);
    return () => { listeners.delete(setS); };
  }, []);
  return s;
}

/** Is this feature switched on in the Owner console? (Everything is on until the owner turns it off.) */
export function useFeature(k: FeatureKey): boolean {
  return usePlatform().features?.[k] !== false;
}

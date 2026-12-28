'use client';
import { useEffect, useState } from 'react';
import { PLANS, TRIAL_DAYS, type Plan } from '@fitnstyle/core';
import { sb, supabaseConfigured } from './supabase';

/** Settings the owner controls from /admin → Settings. Stored in the database; these are the defaults. */
export interface PlanSetting {
  monthly: number; yearly: number; max_users: number | null; max_orders: number | null;
  /** Shown on the website and billing page (hidden plans stay valid for shops already on them). */
  visible?: boolean;
  /** "Most popular" badge. */
  highlight?: boolean;
  /** Name on the cards; empty = the built-in name. */
  name_en?: string; name_ur?: string;
}
export interface PlatformSettings {
  trial_days: number;
  trial_max_users: number;
  signups_open: boolean;
  support_whatsapp: string;
  announcement: { on: boolean; tone: 'info' | 'warn'; en: string; ur: string };
  plans: Record<Plan['key'], PlanSetting>;
  /** Months charged for a yearly plan (10 = 2 months free). The Owner console works out yearly prices from it. */
  yearly_months: number;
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
  yearly_months: 10,
  plans: {
    basic: { monthly: 499, yearly: 4990, max_users: 2, max_orders: null, visible: true, highlight: true, name_en: 'Basic', name_ur: 'بیسک' },
    starter: { monthly: 999, yearly: 9990, max_users: null, max_orders: null, visible: true, highlight: false, name_en: 'Unlimited', name_ur: 'ان لمیٹڈ' },
    pro: { monthly: 1999, yearly: 19990, max_users: 5, max_orders: null, visible: false, highlight: false },
    plus: { monthly: 2999, yearly: 29990, max_users: null, max_orders: null, visible: false, highlight: false },
  },
};

/** The plan cards with the owner's prices and limits applied. */
export type ShownPlan = Plan & { visible: boolean; name_en: string; name_ur: string };

/** The plans with the owner's prices, limits, names and badges. Only plans set to show, unless all = true. */
export function plansFrom(s: PlatformSettings, all = false): ShownPlan[] {
  const out = PLANS.map((p) => {
    const o = { ...DEFAULT_PLATFORM.plans[p.key], ...(s.plans?.[p.key] || {}) };
    return {
      ...p, monthly: Number(o.monthly), yearly: Number(o.yearly), maxUsers: o.max_users ?? null, maxOrdersPerMonth: o.max_orders ?? null,
      highlight: o.highlight ?? p.highlight, visible: o.visible !== false, name_en: o.name_en || '', name_ur: o.name_ur || '',
    };
  });
  return all ? out : out.filter((p) => p.visible);
}

/** A plan's name in the chosen language (owner's name if set). */
export function planName(s: PlatformSettings, key: string, lang: 'en' | 'ur', fallback: string): string {
  const o = (s.plans as Record<string, PlanSetting | undefined>)?.[key];
  return (lang === 'ur' ? o?.name_ur : o?.name_en) || (DEFAULT_PLATFORM.plans as Record<string, PlanSetting>)[key]?.[lang === 'ur' ? 'name_ur' : 'name_en'] || fallback;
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
      cache = error || !d ? DEFAULT_PLATFORM : { ...DEFAULT_PLATFORM, ...d, free_plan: { ...DEFAULT_PLATFORM.free_plan, ...(d.free_plan || {}) }, features: { ...ALL_ON, ...(d.features || {}) }, yearly_months: Number(d.yearly_months) || 10, marketing: { ...DEFAULT_PLATFORM.marketing, ...(d.marketing || {}) } };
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

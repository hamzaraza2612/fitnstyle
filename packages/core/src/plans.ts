import type { PlanKey } from './types';

export interface Plan {
  key: Exclude<PlanKey, 'trial'>;
  monthly: number;
  yearly: number; // 10 x monthly (2 months free)
  maxUsers: number | null;
  maxOrdersPerMonth: number | null;
  features: string[]; // i18n keys
  highlight?: boolean;
}

export const TRIAL_DAYS = 14;

export const PLANS: Plan[] = [
  {
    key: 'basic', monthly: 499, yearly: 4990, maxUsers: 1, maxOrdersPerMonth: 100,
    features: ['pf_users1', 'pf_orders100', 'pf_customersUnl', 'pf_slips', 'pf_whatsapp', 'pf_urdu', 'pf_offline'],
  },
  {
    key: 'starter', monthly: 999, yearly: 9990, maxUsers: 1, maxOrdersPerMonth: 300,
    features: ['pf_users1', 'pf_orders300', 'pf_slips', 'pf_whatsapp', 'pf_urdu', 'pf_family', 'pf_offline'],
  },
  {
    key: 'pro', monthly: 1999, yearly: 19990, maxUsers: 5, maxOrdersPerMonth: null, highlight: true,
    features: ['pf_users5', 'pf_ordersUnl', 'pf_qr', 'pf_karigar', 'pf_wages', 'pf_stock', 'pf_reports', 'pf_expenses'],
  },
  {
    key: 'plus', monthly: 2999, yearly: 29990, maxUsers: null, maxOrdersPerMonth: null,
    features: ['pf_usersUnl', 'pf_everythingPro', 'pf_branches', 'pf_backup', 'pf_mobile', 'pf_support'],
  },
];

export function planOf(key: PlanKey): Plan | null {
  return PLANS.find((p) => p.key === key) || null;
}

export function priceFor(key: Plan['key'], period: 'monthly' | 'yearly'): number {
  const p = PLANS.find((x) => x.key === key);
  if (!p) throw new Error('Unknown plan');
  return period === 'yearly' ? p.yearly : p.monthly;
}

/** Returns access state for a shop based on trial and paid dates. */
export function accessState(shop: { plan: PlanKey; trial_ends_at: string | null; paid_until: string | null }, now = new Date(), freePlan = false) {
  const t = now.getTime();
  const paid = shop.paid_until ? new Date(shop.paid_until).getTime() : 0;
  const trial = shop.trial_ends_at ? new Date(shop.trial_ends_at).getTime() : 0;
  if (paid > t) return { active: true, mode: 'paid' as const, daysLeft: Math.ceil((paid - t) / 86400000) };
  if (trial > t) return { active: true, mode: 'trial' as const, daysLeft: Math.ceil((trial - t) / 86400000) };
  if (freePlan) return { active: true, mode: 'free' as const, daysLeft: 0 };
  return { active: false, mode: 'expired' as const, daysLeft: 0 };
}

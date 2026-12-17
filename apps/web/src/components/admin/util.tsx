'use client';
import { accessState, rs } from '@fitnstyle/core';
import { sb } from '@/lib/supabase';

/** Calls an admin database function and throws a readable error. */
export async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb().rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const when = (d?: string | null) => (d ? new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
export const day = (d?: string | null) => (d ? new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const money = (n: unknown) => rs(Number(n || 0));
export const ago = (d?: string | null) => {
  if (!d) return 'never';
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 60) return `${Math.max(m, 0)} min ago`;
  if (m < 60 * 24) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} days ago`;
};

/** A date input value (YYYY-MM-DD) from a timestamp, and back to an end-of-day timestamp. */
export const toDateInput = (d?: string | null) => (d ? new Date(d).toISOString().slice(0, 10) : '');
export const fromDateInput = (v: string) => (v ? new Date(`${v}T23:59:00+05:00`).toISOString() : null);

export function ShopStatus({ plan, trial_ends_at, paid_until, suspended }: { plan: string; trial_ends_at: string | null; paid_until: string | null; suspended: boolean }) {
  if (suspended) return <span className="pill s-late">Suspended</span>;
  const a = accessState({ plan: plan as 'pro', trial_ends_at, paid_until });
  if (a.mode === 'paid') return <span className="pill s-ready">Paid, {a.daysLeft}d</span>;
  if (a.mode === 'trial') return <span className="pill s-cutting">Trial, {a.daysLeft}d</span>;
  return <span className="pill s-delivered">Expired</span>;
}

/** Downloads rows as a CSV file that opens in Excel. */
export function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = '\uFEFF' + [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <label className="search"><input placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} /></label>;
}

export const match = (q: string, ...parts: unknown[]) => !q || parts.map((p) => String(p ?? '')).join(' ').toLowerCase().includes(q.toLowerCase());

import 'server-only';
import { createHmac } from 'node:crypto';

/**
 * The account password for a mobile + PIN login: a keyed hash of number and PIN.
 * Only this server can work it out, so the PIN cannot be guessed against the auth service directly,
 * and every guess has to come through /api/phone-login with its lock.
 */
export function pinPassword(phone: string, pin: string): string {
  const key = process.env.PIN_SECRET || process.env.SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('PIN_SECRET is not set');
  return 'fnspin.' + createHmac('sha256', key).update(`${phone}:${pin}`).digest('base64url');
}

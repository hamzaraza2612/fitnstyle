/** Mobile number + PIN accounts. Under the hood each is a normal account with a private address. */
export function normalizePk(phone: string): string | null {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('0092')) d = d.slice(4);
  else if (d.startsWith('92')) d = d.slice(2);
  else if (d.startsWith('0')) d = d.slice(1);
  return /^3\d{9}$/.test(d) ? '0' + d : null; // 03XXXXXXXXX
}
export const phoneEmail = (p: string) => `${p}@phone.fitnstyle.fit`;
export const isPhoneEmail = (e: string) => /@phone\.fitnstyle\.fit$/i.test(e);
export const validPin = (pin: string) => /^\d{6}$/.test(pin);

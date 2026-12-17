import type { Customer, Karigar, Order, Payment, ShopData, Expense, OrderStatus, InventoryItem, Sale, KarigarEntry } from './types';
import { defaultSettings, DEFAULT_GARMENTS } from './garments';
import { addDaysISO, randomCode, uid, statusIndex } from './calc';

function mk(garment: string, vals: (number | string)[]): Record<string, string> {
  const g = DEFAULT_GARMENTS.find((x) => x.key === garment)!;
  const o: Record<string, string> = {};
  g.fields.forEach((f, i) => (o[f.key] = vals[i] != null ? String(vals[i]) : ''));
  return o;
}

/** Sample shop used by demo mode (no signup) and by the demo video. */
export function demoData(): ShopData {
  const cust = (name: string, phone: string, address: string, measurements: Customer['measurements'], notes = ''): Customer => ({
    id: uid(), name, phone, address, notes, measurements, created_at: addDaysISO(-90),
  });
  const A = cust('Ahmed Raza', '0300-1234567', 'Street 12, Model Colony', { sk: mk('sk', [40, 18, 24, 42, 38, 24, 15.5, 40, 8]), wc: mk('wc', [28, 42, 38, 18, 15.5]) });
  const B = cust('Bilal Hussain', '0321-7654321', 'Main Bazaar', { sk: mk('sk', [41, 18.5, 24.5, 44, 40, 25, 16, 41, 8.5]), sh: mk('sh', [44, 18.5, 24.5, 44, 40, 44, 16]) });
  const U = cust('Usman Tariq', '0333-2468101', 'Block C, Satellite Town', { ps: mk('ps', [30, 17.5, 24, 40, 34, 15.5, 40, 34, 39, 23, 15]) });
  const F = cust('Faisal Mehmood', '0345-1357913', 'Railway Road', { wc: mk('wc', [27, 40, 36, 17.5, 15]) });
  const H = cust('Hamza Siddiqui', '0312-5556677', 'Street 3, Garden Town', { sk: mk('sk', [39, 17, 23.5, 40, 35, 23, 15, 39, 7.5]) }, 'Likes a loose fit');
  const I = cust('Imran Qureshi', '0301-9988776', 'College Road', { sk: mk('sk', [42, 19, 25, 46, 42, 26, 16.5, 42, 9]), wc: mk('wc', [29, 46, 42, 19, 16.5]) });
  const Z = cust('Zeeshan Ali', '0322-4433221', 'Chowk Bazaar', { sk: mk('sk', [40, 18, 24, 42, 37, 24, 15.5, 40, 8]) });
  A.family = [{ id: 'fam-daniyal', name: 'Daniyal', relation: 'son', measurements: { sk: mk('sk', [33, 14.5, 20, 32, 28, 19, 13, 33, 7]) } }];
  A.measure_log = [{ at: addDaysISO(-200), member: '', garment: 'sk', values: mk('sk', [40, 17.5, 24, 41, 36, 24, 15.5, 40, 8]) }];
  const S = cust('Sana Iqbal', '0346-1122334', 'Street 9, New Town', { ladies: mk('ladies', [40, 14.5, 21, 11, 36, 31, 39, 7, 6, 38, 7]) });

  const k1: Karigar = { id: uid(), name: 'Ustad Rafiq', phone: '0300-5551212', active: true, skill: 'stitching', wage_type: 'piece', salary: 0, rates: { sk: 700, ps: 600, wc: 800, sh: 3000, kurta: 450, ladies: 650 } };
  const k2: Karigar = { id: uid(), name: 'Shakeel', phone: '0301-5553434', active: true, skill: 'cutting', wage_type: 'piece', salary: 0, rates: { sk: 650, ps: 650, wc: 750, sh: 2500, kurta: 400, ladies: 600 } };
  const k3: Karigar = { id: uid(), name: 'Naveed', phone: '0302-5557878', active: true, skill: 'stitching', wage_type: 'piece', salary: 0, rates: { sk: 600, ps: 550, wc: 700, sh: 2500, kurta: 400, ladies: 700 } };

  const payments: Payment[] = [];
  const O = (no: number, c: Customer, items: [string, number, number, string][], b: number, d: number, status: OrderStatus, pays: [number, number, string][], k: Karigar | null, notes = ''): Order => {
    const id = uid();
    pays.forEach(([amount, off, note]) => payments.push({ id: uid(), order_id: id, amount, method: 'cash', paid_on: addDaysISO(off), note }));
    return {
      id, no, customer_id: c.id, karigar_id: k ? k.id : null, notes, discount: 0, track_code: randomCode(),
      items: items.map(([garment, qty, rate, style]) => ({ garment, qty, rate, style })),
      booking_date: addDaysISO(b), delivery_date: addDaysISO(d), status,
      ready_at: statusIndex(status) >= 3 ? addDaysISO(Math.min(d, 0) - 1) : null,
      delivered_at: status === 'delivered' ? addDaysISO(d) : null,
      created_at: addDaysISO(b),
    };
  };
  const orders: Order[] = [
    O(1041, A, [['sk', 2, 2800, 'Ban collar, Round cuff, Front pocket']], -9, -1, 'stitching', [[2000, -9, 'Advance']], k1),
    { ...O(1042, B, [['sh', 1, 14000, 'Embroidered, Lining']], -6, 12, 'cutting', [[7000, -6, 'Advance']], k1, 'Wedding outfit, must be on time'), urgent: true },
    O(1043, U, [['ps', 2, 3200, 'Slim fit, Full sleeve']], -8, 0, 'ready', [[3000, -8, 'Advance']], k2),
    O(1044, F, [['wc', 1, 3500, 'Ban collar, 5 buttons']], -2, 3, 'booked', [[1000, -2, 'Advance']], null),
    O(1045, H, [['sk', 3, 2800, 'Shirt collar, Square cuff']], -4, 5, 'cutting', [[4000, -4, 'Advance']], k1),
    O(1046, I, [['sk', 1, 3000, 'Ban collar, Double stitch'], ['wc', 1, 3500, 'V neck']], -14, -3, 'delivered', [[3000, -14, 'Advance'], [3500, -3, 'On delivery']], k3),
    O(1047, Z, [['sk', 2, 2800, 'Round neck, Side pocket']], -7, 1, 'ready', [[2600, -7, 'Advance']], k3),
    O(1048, S, [['ladies', 2, 2500, 'Lining, Piping']], -5, 4, 'stitching', [[2000, -5, 'Advance']], k3),
    O(1049, A, [['wc', 1, 3500, 'Ban collar']], -25, -15, 'delivered', [[1500, -25, 'Advance'], [2000, -15, 'On delivery']], k2),
    O(1050, U, [['kurta', 2, 1800, 'Round neck, Side slits']], -12, -6, 'delivered', [[3600, -12, 'Full']], k2),
    O(1051, A, [['sk', 1, 2200, 'Round neck']], 0, 6, 'booked', [[1000, 0, 'Advance']], null, 'For his son Daniyal'),
  ];
  orders[orders.length - 1].items[0].member = 'fam-daniyal';
  // A few payments by phone wallets, so the cash drawer report has every method.
  if (payments[1]) payments[1].method = 'easypaisa';
  if (payments[3]) payments[3].method = 'jazzcash';
  if (payments[5]) payments[5].method = 'bank';
  const inventory: InventoryItem[] = [
    { id: uid(), name: 'Wash and wear, white', category: 'fabric', unit: 'meter', sku: 'WW-WHT', qty: 42, cost: 420, price: 650, low_at: 10, active: true },
    { id: uid(), name: 'Boski, cream', category: 'fabric', unit: 'meter', sku: 'BSK-CRM', qty: 6, cost: 1100, price: 1600, low_at: 8, active: true },
    { id: uid(), name: 'Karandi, navy', category: 'fabric', unit: 'meter', sku: 'KRD-NVY', qty: 25, cost: 900, price: 1350, low_at: 8, active: true },
    { id: uid(), name: 'Shirt buttons (dozen)', category: 'accessory', unit: 'set', sku: 'BTN-12', qty: 30, cost: 60, price: 120, low_at: 10, active: true },
  ];
  const sales: Sale[] = [
    { id: uid(), no: 1, customer_id: A.id, items: [{ item_id: inventory[0].id, name: inventory[0].name, qty: 4.5, price: 650 }], discount: 0, total: 2925, method: 'cash', sold_on: addDaysISO(-1), note: '' },
  ];
  const karigar_ledger: KarigarEntry[] = [
    { id: uid(), karigar_id: k1.id, kind: 'advance', amount: 2000, on_date: addDaysISO(-5), note: 'Advance' },
    { id: uid(), karigar_id: k2.id, kind: 'payout', amount: 3000, on_date: addDaysISO(-8), note: 'Weekly wages' },
  ];
  const expenses: Expense[] = [
    { id: uid(), category: 'rent', amount: 25000, spent_on: addDaysISO(-10), note: 'Shop rent' },
    { id: uid(), category: 'electricity', amount: 6200, spent_on: addDaysISO(-6), note: 'Bill' },
    { id: uid(), category: 'material', amount: 3400, spent_on: addDaysISO(-3), note: 'Buttons, thread, lining' },
  ];
  return {
    role: 'owner',
    shop: {
      id: 'demo', name: 'Al-Noor Tailors', phone: '0300-0000000', address: 'Shop 4, Main Bazaar', city: 'Lahore',
      slip_note: 'Please bring this slip at delivery. The shop is not responsible for items left over 30 days.',
      plan: 'pro', trial_ends_at: addDaysISO(14), paid_until: null, settings: defaultSettings(),
    },
    customers: [A, B, U, F, H, I, Z, S], karigars: [k1, k2, k3], orders, payments, expenses, karigar_ledger, inventory, sales,
  };
}

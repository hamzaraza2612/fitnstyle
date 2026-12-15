export type Lang = 'en' | 'ur';

export type OrderStatus = 'booked' | 'cutting' | 'stitching' | 'ready' | 'delivered';
export const STATUSES: OrderStatus[] = ['booked', 'cutting', 'stitching', 'ready', 'delivered'];

export type PlanKey = 'trial' | 'starter' | 'pro' | 'plus';
export type Role = 'owner' | 'manager' | 'staff';
export type PayMethod = 'cash' | 'jazzcash' | 'easypaisa' | 'bank';

export interface MeasureField {
  key: string;
  en: string;
  ur: string;
}

export interface GarmentType {
  key: string;
  en: string;
  ur: string;
  rate: number;
  fields: MeasureField[];
  chips: { en: string; ur: string }[];
  active: boolean;
}

export interface WaTemplates {
  booked: string;
  ready: string;
  delivered: string;
  due: string;
}

export interface ShopSettings {
  garments: GarmentType[];
  wa: WaTemplates;
  slipShowQr: boolean;
  slipKarigarCopy: boolean;
}

export interface Shop {
  id: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  slip_note: string;
  plan: PlanKey;
  trial_ends_at: string | null;
  paid_until: string | null;
  settings: ShopSettings;
  created_at?: string;
}

export type Measurements = Record<string, Record<string, string>>;

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  measurements: Measurements;
  created_at: string;
}

export interface Karigar {
  id: string;
  name: string;
  phone: string;
  rates: Record<string, number>;
  active: boolean;
}

export interface OrderItem {
  garment: string;
  qty: number;
  rate: number;
  style: string;
  photo?: string | null;
}

export interface Payment {
  id: string;
  order_id: string;
  amount: number;
  method: PayMethod;
  paid_on: string;
  note: string;
}

export interface Order {
  id: string;
  no: number;
  customer_id: string;
  items: OrderItem[];
  booking_date: string;
  delivery_date: string;
  status: OrderStatus;
  karigar_id: string | null;
  notes: string;
  discount: number;
  ready_at: string | null;
  delivered_at: string | null;
  track_code: string;
  created_at?: string;
}

export interface Expense {
  id: string;
  category: string;
  amount: number;
  spent_on: string;
  note: string;
}

export interface Member {
  user_id: string;
  email: string;
  name: string;
  role: Role;
}

export interface Invite {
  id: string;
  email: string;
  role: Role;
  created_at: string;
}

/** Everything the app needs for one shop, loaded once and kept in memory. */
export interface ShopData {
  shop: Shop;
  role: Role;
  customers: Customer[];
  karigars: Karigar[];
  orders: Order[];
  payments: Payment[];
  expenses: Expense[];
}

export interface PublicTrack {
  shop_name: string;
  shop_phone: string;
  no: number;
  status: OrderStatus;
  delivery_date: string;
  customer_first_name: string;
  items: { garment: string; qty: number }[];
  total: number;
  paid: number;
}

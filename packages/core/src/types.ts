export type Lang = 'en' | 'ur';

export type OrderStatus = 'booked' | 'cutting' | 'stitching' | 'ready' | 'delivered';
export const STATUSES: OrderStatus[] = ['booked', 'cutting', 'stitching', 'ready', 'delivered'];

export type PlanKey = 'trial' | 'basic' | 'starter' | 'pro' | 'plus';
export type Role = 'owner' | 'manager' | 'staff' | 'karigar';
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
  /** Measurements are stored in inches; 'cm' shows and takes them in centimetres. */
  unit?: 'in' | 'cm';
  /** Thermal paper width for slips. */
  slipSize?: '80' | '58';
  /** Barcode with the order number on slips. */
  slipBarcode?: boolean;
  /** Email customers (who have an email) when an order is booked and when it is ready. */
  emailNotify?: boolean;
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

/** Someone the customer orders for: a son, brother, father… with their own measurements. */
export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  measurements: Measurements;
}

/** An earlier set of measurements, kept when they change. member '' is the customer. */
export interface MeasureLogEntry {
  at: string;
  member: string;
  garment: string;
  values: Record<string, string>;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  measurements: Measurements;
  family?: FamilyMember[];
  measure_log?: MeasureLogEntry[];
  email?: string;
  created_at: string;
}

export type KarigarSkill = 'cutting' | 'stitching' | 'finishing' | 'pressing' | 'embroidery' | 'alteration';
export const KARIGAR_SKILLS: KarigarSkill[] = ['cutting', 'stitching', 'finishing', 'pressing', 'embroidery', 'alteration'];

export interface Karigar {
  id: string;
  name: string;
  phone: string;
  rates: Record<string, number>;
  active: boolean;
  skill?: KarigarSkill;
  /** 'piece' = paid per piece from rates; 'monthly' = fixed salary. */
  wage_type?: 'piece' | 'monthly';
  salary?: number;
  user_id?: string | null;
}

/** Money given to a karigar: an advance (taken out of wages) or a wage payout. */
export interface KarigarEntry {
  id: string;
  karigar_id: string;
  kind: 'advance' | 'payout';
  amount: number;
  on_date: string;
  note: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'fabric' | 'accessory' | 'ready' | 'other';
  unit: 'meter' | 'yard' | 'piece' | 'set';
  sku: string;
  qty: number;
  cost: number;
  price: number;
  low_at: number;
  active: boolean;
}

export interface SaleLine { item_id: string | null; name: string; qty: number; price: number }

export interface Sale {
  id: string;
  no: number;
  customer_id: string | null;
  items: SaleLine[];
  discount: number;
  total: number;
  method: PayMethod;
  sold_on: string;
  note: string;
  created_at?: string;
}

export interface OrderItem {
  garment: string;
  qty: number;
  rate: number;
  style: string;
  photo?: string | null;
  /** Family member this piece is for (FamilyMember.id); empty = the customer. */
  member?: string;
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
  /** Rush order: shown first and marked on slips. */
  urgent?: boolean;
  created_at?: string;
  /** Saved on this device and still waiting to reach the server. */
  pending?: boolean;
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
  karigar_ledger: KarigarEntry[];
  inventory: InventoryItem[];
  sales: Sale[];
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

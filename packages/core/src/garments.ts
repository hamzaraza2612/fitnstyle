import type { GarmentType, ShopSettings, WaTemplates } from './types';

const f = (key: string, en: string, ur: string) => ({ key, en, ur });
const c = (en: string, ur: string) => ({ en, ur });

export const DEFAULT_GARMENTS: GarmentType[] = [
  {
    key: 'sk', en: 'Shalwar Kameez', ur: 'شلوار قمیض', rate: 2800, active: true,
    fields: [
      f('k_len', 'Kameez length', 'قمیض لمبائی'), f('teera', 'Shoulder (teera)', 'تیرا'), f('bazu', 'Sleeve', 'بازو'),
      f('chest', 'Chest', 'چھاتی'), f('kamar', 'Waist', 'کمر'), f('ghera', 'Hem (ghera)', 'گھیرا'),
      f('gala', 'Collar (gala)', 'گلا'), f('s_len', 'Shalwar length', 'شلوار لمبائی'), f('paincha', 'Paincha', 'پائنچہ'),
      f('hip', 'Hip', 'ہپ'), f('patti', 'Front patti', 'پٹی'), f('cuff', 'Cuff', 'کف'), f('asan', 'Asan (crotch)', 'آسن'), f('belt', 'Shalwar belt', 'شلوار بیلٹ'),
    ],
    chips: [
      c('Ban collar', 'بین کالر'), c('Shirt collar', 'شرٹ کالر'), c('Round neck', 'گول گلا'), c('Round cuff', 'گول کف'),
      c('Square cuff', 'چوکور کف'), c('Front pocket', 'سامنے جیب'), c('Side pocket', 'سائیڈ جیب'),
      c('Round hem', 'گول دامن'), c('Straight hem', 'سیدھا دامن'), c('Double stitch', 'ڈبل سلائی'),
    ],
  },
  {
    key: 'ps', en: 'Pant Shirt', ur: 'پینٹ شرٹ', rate: 3200, active: true,
    fields: [
      f('sh_len', 'Shirt length', 'شرٹ لمبائی'), f('teera', 'Shoulder', 'تیرا'), f('bazu', 'Sleeve', 'بازو'),
      f('chest', 'Chest', 'چھاتی'), f('kamar', 'Waist', 'کمر'), f('collar', 'Collar', 'کالر'),
      f('p_len', 'Pant length', 'پینٹ لمبائی'), f('p_kamar', 'Pant waist', 'پینٹ کمر'), f('hip', 'Hip', 'ہپ'),
      f('thigh', 'Thigh', 'ران'), f('bottom', 'Bottom', 'موری'),
    ],
    chips: [c('Slim fit', 'سلم فٹ'), c('Regular fit', 'ریگولر فٹ'), c('Full sleeve', 'پوری بازو'), c('Half sleeve', 'آدھی بازو'), c('Pleats', 'پلیٹس'), c('No pleats', 'بغیر پلیٹس')],
  },
  {
    key: 'suit', en: 'Coat Pant Suit', ur: 'کوٹ پینٹ سوٹ', rate: 12000, active: true,
    fields: [
      f('j_len', 'Jacket length', 'کوٹ لمبائی'), f('teera', 'Shoulder', 'تیرا'), f('cross_back', 'Cross back', 'کمر چوڑائی'), f('half_back', 'Half back', 'آدھی کمر'),
      f('bazu', 'Sleeve', 'بازو'), f('bicep', 'Bicep', 'ڈولا'), f('chest', 'Chest', 'چھاتی'), f('kamar', 'Waist', 'کمر'), f('hip', 'Hip', 'ہپ'),
      f('p_kamar', 'Trouser waist', 'پینٹ کمر'), f('inseam', 'Inseam', 'اندرونی لمبائی'), f('outseam', 'Outseam', 'بیرونی لمبائی'),
      f('thigh', 'Thigh', 'ران'), f('knee', 'Knee', 'گھٹنا'), f('bottom', 'Bottom', 'موری'),
    ],
    chips: [c('2 piece', '2 پیس'), c('3 piece', '3 پیس'), c('Single breasted', 'سنگل بریسٹ'), c('Double breasted', 'ڈبل بریسٹ'), c('Notch lapel', 'نوچ لیپل'), c('Peak lapel', 'پیک لیپل'), c('Side vents', 'سائیڈ چاک')],
  },
  {
    key: 'wc', en: 'Waistcoat', ur: 'واسکٹ', rate: 3500, active: true,
    fields: [f('len', 'Length', 'لمبائی'), f('chest', 'Chest', 'چھاتی'), f('kamar', 'Waist', 'کمر'), f('teera', 'Shoulder', 'تیرا'), f('gala', 'Collar', 'گلا')],
    chips: [c('Ban collar', 'بین کالر'), c('V neck', 'وی گلا'), c('3 buttons', '3 بٹن'), c('5 buttons', '5 بٹن'), c('Inner pocket', 'اندر جیب')],
  },
  {
    key: 'sh', en: 'Sherwani', ur: 'شیروانی', rate: 14000, active: true,
    fields: [f('len', 'Length', 'لمبائی'), f('teera', 'Shoulder', 'تیرا'), f('bazu', 'Sleeve', 'بازو'), f('chest', 'Chest', 'چھاتی'), f('kamar', 'Waist', 'کمر'), f('hip', 'Hip', 'ہپ'), f('gala', 'Collar', 'گلا')],
    chips: [c('Ban collar', 'بین کالر'), c('Embroidered', 'کڑھائی والی'), c('Plain', 'سادہ'), c('Lining', 'استر')],
  },
  {
    key: 'kurta', en: 'Kurta', ur: 'کرتا', rate: 1800, active: true,
    fields: [f('len', 'Length', 'لمبائی'), f('teera', 'Shoulder', 'تیرا'), f('bazu', 'Sleeve', 'بازو'), f('chest', 'Chest', 'چھاتی'), f('kamar', 'Waist', 'کمر'), f('gala', 'Collar', 'گلا')],
    chips: [c('Ban collar', 'بین کالر'), c('Round neck', 'گول گلا'), c('Side slits', 'سائیڈ چاک')],
  },
  {
    key: 'ladies', en: 'Ladies Suit', ur: 'لیڈیز سوٹ', rate: 2500, active: true,
    fields: [
      f('shirt_len', 'Shirt length', 'قمیض لمبائی'), f('teera', 'Shoulder', 'تیرا'), f('bazu', 'Sleeve', 'بازو'), f('mori', 'Sleeve opening', 'بازو موری'),
      f('chest', 'Chest', 'چھاتی'), f('kamar', 'Waist', 'کمر'), f('hip', 'Hip', 'ہپ'), f('gala_f', 'Front neck', 'آگے گلا'),
      f('gala_b', 'Back neck', 'پیچھے گلا'), f('trouser_len', 'Trouser length', 'ٹراؤزر لمبائی'), f('paincha', 'Paincha', 'پائنچہ'),
    ],
    chips: [c('Lining', 'استر'), c('Piping', 'پائپنگ'), c('Lace', 'لیس'), c('Straight trouser', 'سیدھا ٹراؤزر'), c('Shalwar', 'شلوار'), c('Zip', 'زپ')],
  },
];

export const DEFAULT_WA: WaTemplates = {
  booked: 'Assalam o Alaikum {name}, {shop} se. Aapka order #{no} book ho gaya hai ({items}). Delivery: {date}. Total {total}, advance {paid}, baqi {due}. Status yahan dekhein: {link}',
  ready: 'Assalam o Alaikum {name}, {shop} se. Aapka order #{no} tayyar hai, aap kisi bhi waqt le ja sakte hain. Baqi: {due}. Shukriya!',
  delivered: 'Assalam o Alaikum {name}, {shop} se. Order #{no} lene ka shukriya. Umeed hai silai pasand aayi!',
  due: 'Assalam o Alaikum {name}, {shop} se. Order #{no} ki baqi raqam {due} hai. Shukriya!',
};

export function defaultSettings(): ShopSettings {
  return {
    garments: JSON.parse(JSON.stringify(DEFAULT_GARMENTS)),
    wa: { ...DEFAULT_WA },
    slipShowQr: true,
    slipKarigarCopy: true,
  };
}

/**
 * Adds measurement points and garments introduced after a shop was created, so older shops get them too.
 * New garments arrive switched off; the shop turns them on in Settings.
 */
export function withDefaultGarments(list: GarmentType[]): GarmentType[] {
  const out = list.map((g) => {
    const d = DEFAULT_GARMENTS.find((x) => x.key === g.key);
    if (!d) return g;
    const have = new Set(g.fields.map((x) => x.key));
    const add = d.fields.filter((x) => !have.has(x.key));
    return add.length ? { ...g, fields: [...g.fields, ...add] } : g;
  });
  for (const d of DEFAULT_GARMENTS) if (!out.some((g) => g.key === d.key)) out.push({ ...JSON.parse(JSON.stringify(d)), active: false });
  return out;
}

/** Measurement shown in the shop's unit. Values are kept in inches. */
export function showMeasure(v: string | undefined, unit: 'in' | 'cm' = 'in'): string {
  if (v == null || v === '') return '';
  if (unit !== 'cm') return v;
  const n = Number(v);
  return Number.isFinite(n) ? String(Math.round(n * 2.54 * 10) / 10) : v;
}

/** A value typed in the shop's unit, turned back into inches for saving. */
export function saveMeasure(v: string, unit: 'in' | 'cm' = 'in'): string {
  if (unit !== 'cm' || v.trim() === '') return v;
  const n = Number(v);
  return Number.isFinite(n) ? String(Math.round((n / 2.54) * 100) / 100) : v;
}

export function garmentOf(list: GarmentType[], key: string): GarmentType {
  return list.find((g) => g.key === key) || { key, en: key, ur: key, rate: 0, fields: [], chips: [], active: false };
}

export const EXPENSE_CATEGORIES = ['rent', 'salary', 'electricity', 'material', 'karigar', 'other'] as const;

import type { Lang } from './types';

const en = {
  app_name: 'FitNStyle',
  nav_dashboard: 'Dashboard', nav_orders: 'Orders', nav_customers: 'Customers', nav_karigar: 'Karigar',
  nav_expenses: 'Expenses', nav_reports: 'Reports', nav_settings: 'Settings', nav_billing: 'Plan & billing', nav_admin: 'Admin',
  logout: 'Log out', language: 'Language', english: 'English', urdu: 'اردو',
  save: 'Save', cancel: 'Cancel', delete: 'Delete', edit: 'Edit', add: 'Add', search: 'Search', back: 'Back', close: 'Close',
  print: 'Print', whatsapp: 'WhatsApp', loading: 'Loading…', saved: 'Saved', deleted: 'Deleted', more: 'More',
  confirm_delete: 'Delete this? This cannot be undone.', yes_delete: 'Yes, delete', required: 'Please fill this in',
  error_generic: 'Something went wrong. Check your internet and try again.', read_only: 'Your plan has ended. You can view data but not change it.',
  demo_banner: 'Demo mode: sample shop, data stays in this browser.', demo_signup: 'Create your shop',

  st_booked: 'Booked', st_cutting: 'Cutting', st_stitching: 'Stitching', st_ready: 'Ready', st_delivered: 'Delivered',

  dash_active: 'Orders in progress', dash_today: 'Due today', dash_late: 'Late orders', dash_due: 'Owed by customers',
  dash_schedule: 'Delivery schedule', dash_ready_notify: 'Ready: tell the customer', dash_none_pending: 'No pending orders. Book a new one.',
  dash_none_ready: 'Nothing is ready yet.', new_order: 'New order', new_customer: 'New customer', all_orders: 'All orders',
  dash_month_income: 'Received this month',

  u_late: '{n} days late', u_late_1: '1 day late', u_today: 'Today', u_tomorrow: 'Tomorrow', u_days: '{n} days left', u_delivered: 'Delivered',
  paid: 'Paid', due_label: 'due',

  orders_title: 'Orders', orders_count: '{n} orders in total', f_active: 'In progress', f_late: 'Late', f_due: 'Payment due', f_all: 'All',
  orders_search: 'Name, phone or order number', orders_empty: 'No orders match this filter.',
  order_no: 'Order #{n}', booking: 'Booking', delivery: 'Delivery', items_label: 'Items', subtotal: 'Subtotal', total: 'Total', received: 'Received',
  balance: 'Balance', discount: 'Discount', take_payment: 'Take payment', amount: 'Amount', method: 'Method',
  m_cash: 'Cash', m_jazzcash: 'JazzCash', m_easypaisa: 'Easypaisa', m_bank: 'Bank',
  karigar: 'Karigar', karigar_none: 'Not assigned yet', notes: 'Note', receipt_slip: 'Receipt slip', measure_slip: 'Measurement slip',
  design: 'Design', qty: 'Qty', rate_per: 'Rate per piece', add_item: 'Add another item', no_style: 'No design note',
  measure_missing: '{name} has no saved {garment} measurements.', add_measure: 'Add measurements',
  book_order: 'Book order', choose_customer: 'Choose customer', add_customer_first: 'New customer? Add them first',
  delivery_date: 'Delivery date', advance: 'Advance (Rs)', assign_later: 'Assign later', note_ph: 'e.g. needed before Eid',
  status_changed: 'Status: {s}', payment_received: '{a} received', order_booked: 'Order #{n} booked', order_deleted: 'Order deleted',
  what_to_make: 'What to make', style_ph: 'Pick below or type your own', photo: 'Photo', add_photo: 'Add fabric/design photo', remove: 'Remove',
  pay_history: 'Payments', send_reminder: 'Payment reminder', share_track: 'Tracking link',
  limit_orders: 'Your Starter plan allows 300 orders a month. Upgrade to Pro for unlimited orders.',

  customers_title: 'Customers', customers_sub: '{n} customers with measurements', cust_search: 'Name or phone number',
  cust_name: 'Name', phone: 'Phone (WhatsApp)', address: 'Address', cust_notes_ph: 'e.g. likes a loose fit',
  measurements_inch: 'Measurements (inches)', order_history: 'Order history', no_orders: 'No orders yet.',
  cust_saved: 'Customer saved', cust_deleted: 'Customer deleted', cust_delete_with_orders: 'This also deletes {n} orders of this customer. Continue?',
  measure_none: 'Not taken', measure_label: 'Measurements', orders_label: 'Orders', due_short: 'Due', cust_profile: 'Customer profile',
  cust_new_title: 'Customer details', cust_empty: 'No customers found.',

  karigar_title: 'Karigar', karigar_sub: '{m}: pay by pieces finished', in_hand: 'Work in hand', done_month: 'Finished this month',
  earns: 'Earned', rate_per_piece: 'Per-piece rate (Rs)', karigar_saved: 'Karigar saved', karigar_new: 'New karigar', pieces: '{n} pieces', pieces_1: '1 piece',
  current_orders: 'Current orders', karigar_empty: 'No karigar added yet.', karigar_none_orders: 'No orders with this karigar.',

  expenses_title: 'Expenses', expense_add: 'Add expense', category: 'Category', spent_on: 'Date',
  cat_rent: 'Rent', cat_salary: 'Salary', cat_electricity: 'Electricity', cat_material: 'Material', cat_karigar: 'Karigar pay', cat_other: 'Other',
  expenses_month: 'Spent this month', expenses_empty: 'No expenses this month.',

  reports_title: 'Reports', reports_sub: 'Monthly accounts', r_booked: 'Orders booked', r_value: 'Booking value', r_received: 'Money received',
  r_delivered: 'Orders delivered', r_by_type: 'By garment', r_karigar_pay: 'Karigar pay', r_total_due: 'Total owed by customers',
  r_all_orders: 'Across all orders', r_expenses: 'Expenses', r_net: 'Received minus expenses and karigar pay', prev_month: 'Previous month', next_month: 'Next month',

  settings_title: 'Settings', settings_sub: 'Shop details print on every slip', shop_name: 'Shop name', shop_phone: 'Shop phone', shop_address: 'Address',
  city: 'City', slip_note: 'Note at the bottom of the slip', garments_title: 'Garments and measurement fields',
  garments_sub: 'Add your own garment types, rates and measurement fields.', garment_add: 'Add garment', garment_name_en: 'Name (English)',
  garment_name_ur: 'Name (Urdu)', default_rate: 'Default rate', fields: 'Measurement fields', field_add: 'Add field', styles: 'Design options',
  style_add: 'Add option', active: 'Active', wa_templates: 'WhatsApp messages', wa_help: 'Use {name} {shop} {no} {items} {date} {total} {paid} {due} {link}',
  wa_booked: 'When booked', wa_ready: 'When ready', wa_delivered: 'After delivery', wa_due: 'Payment reminder',
  slip_options: 'Slip options', slip_qr: 'Print QR code so customers can track their order', slip_karigar: 'Print karigar copy with full measurements',
  staff_title: 'Staff', staff_sub: 'People who can log in to this shop', staff_invite: 'Invite', email: 'Email', role: 'Role',
  role_owner: 'Owner', role_manager: 'Manager', role_staff: 'Staff', invite_sent: 'Invite saved. Ask them to sign up with this email.',
  pending_invites: 'Waiting to join', staff_limit: 'Your plan allows {n} users. Upgrade to add more.',
  export_title: 'Backup and export', export_sub: 'Download your data any time.', export_csv: 'Orders (CSV)', export_customers: 'Customers (CSV)', export_json: 'Full backup (JSON)',
  demo_reset: 'Reset demo data', you: 'You',

  billing_title: 'Plan & billing', plan_current: 'Current plan', trial_left: 'Free trial: {n} days left', paid_until: 'Active until {d}',
  expired_banner: 'Your plan has ended. Renew to keep adding orders.', renew: 'Renew', choose_plan: 'Choose a plan', monthly: 'Monthly', yearly: 'Yearly',
  save_2_months: '2 months free', per_month: '/month', per_year: '/year', pay_jazzcash: 'Pay with JazzCash', pay_easypaisa: 'Pay with Easypaisa',
  pay_note: 'You will be taken to the secure JazzCash or Easypaisa page. Your plan turns on as soon as payment is confirmed.',
  pay_success: 'Payment received. Your plan is active.', pay_failed: 'Payment did not go through. No money was taken. Try again.',
  pay_history_title: 'Payment history', plan_trial: 'Free trial', plan_starter: 'Starter', plan_pro: 'Pro', plan_plus: 'Shop Plus', most_popular: 'Most popular',
  pf_users1: '1 user', pf_users5: 'Up to 5 users', pf_usersUnl: 'Unlimited users', pf_orders300: '300 orders a month', pf_ordersUnl: 'Unlimited orders',
  pf_slips: 'Receipt and measurement slips', pf_whatsapp: 'WhatsApp messages', pf_urdu: 'English and Urdu', pf_qr: 'QR order tracking',
  pf_karigar: 'Karigar accounts', pf_reports: 'Monthly reports', pf_expenses: 'Expense tracking', pf_everythingPro: 'Everything in Pro',
  pf_mobile: 'Android and iPhone app', pf_export: 'Backup and Excel export', pf_support: 'Priority WhatsApp support',

  login_title: 'Log in to your shop', signup_title: 'Start your 14-day free trial', password: 'Password', login_btn: 'Log in', signup_btn: 'Create account',
  no_account: 'New here? Create an account', have_account: 'Already have an account? Log in', shop_setup: 'Set up your shop', your_name: 'Your name',
  create_shop: 'Create shop', demo_try: 'Try the demo without signing up', check_email: 'Check your email to confirm your account, then log in.',
  auth_failed: 'Email or password is wrong.', not_configured: 'Online accounts are not set up yet. You can use the demo.', password_hint: 'At least 8 characters',

  track_title: 'Order status', track_ready_msg: 'Your order is ready. You can collect it any time.', track_contact: 'Call the shop',
  track_not_found: 'This order was not found. Check the link on your slip.', track_progress: 'Progress',

  slip_order_number: 'Order number', slip_customer: 'Customer', slip_karigar_copy: 'karigar copy', slip_measure_title: 'Measurement slip',
  slip_bring_back: 'Bring this slip next time. No need to measure again.', slip_scan: 'Scan to track your order', slip_date: 'Date',
  slip_no_measure: 'No saved {g} measurements', slip_print_hint: 'Sized for 80mm thermal printers.', inch: 'inches',
} as const;

export type I18nKey = keyof typeof en;

const ur: Record<I18nKey, string> = {
  app_name: 'فٹ این اسٹائل',
  nav_dashboard: 'ڈیش بورڈ', nav_orders: 'آرڈرز', nav_customers: 'کسٹمرز', nav_karigar: 'کاریگر',
  nav_expenses: 'اخراجات', nav_reports: 'رپورٹس', nav_settings: 'سیٹنگز', nav_billing: 'پلان اور ادائیگی', nav_admin: 'ایڈمن',
  logout: 'لاگ آؤٹ', language: 'زبان', english: 'English', urdu: 'اردو',
  save: 'محفوظ کریں', cancel: 'منسوخ', delete: 'ڈیلیٹ', edit: 'تبدیل کریں', add: 'شامل کریں', search: 'تلاش', back: 'واپس', close: 'بند کریں',
  print: 'پرنٹ', whatsapp: 'واٹس ایپ', loading: 'لوڈ ہو رہا ہے…', saved: 'محفوظ ہو گیا', deleted: 'ڈیلیٹ ہو گیا', more: 'مزید',
  confirm_delete: 'کیا اسے ڈیلیٹ کر دیں؟ یہ واپس نہیں آئے گا۔', yes_delete: 'جی، ڈیلیٹ کریں', required: 'یہ خانہ بھریں',
  error_generic: 'کچھ غلط ہو گیا۔ انٹرنیٹ چیک کر کے دوبارہ کوشش کریں۔', read_only: 'آپ کا پلان ختم ہو گیا ہے۔ آپ ڈیٹا دیکھ سکتے ہیں مگر تبدیل نہیں کر سکتے۔',
  demo_banner: 'ڈیمو موڈ: نمونے کی دکان، ڈیٹا صرف اسی براؤزر میں رہتا ہے۔', demo_signup: 'اپنی دکان بنائیں',

  st_booked: 'بک', st_cutting: 'کٹنگ', st_stitching: 'سلائی', st_ready: 'تیار', st_delivered: 'ڈیلیور',

  dash_active: 'کام میں آرڈرز', dash_today: 'آج کی ڈیلیوری', dash_late: 'لیٹ آرڈرز', dash_due: 'کسٹمرز پر باقی',
  dash_schedule: 'ڈیلیوری کا شیڈول', dash_ready_notify: 'تیار ہیں، کسٹمر کو بتائیں', dash_none_pending: 'کوئی آرڈر باقی نہیں۔ نیا آرڈر بک کریں۔',
  dash_none_ready: 'ابھی کوئی آرڈر تیار نہیں۔', new_order: 'نیا آرڈر', new_customer: 'نیا کسٹمر', all_orders: 'سب آرڈرز',
  dash_month_income: 'اس مہینے وصولی',

  u_late: '{n} دن لیٹ', u_late_1: '1 دن لیٹ', u_today: 'آج', u_tomorrow: 'کل', u_days: '{n} دن باقی', u_delivered: 'ڈیلیور',
  paid: 'ادا', due_label: 'باقی',

  orders_title: 'آرڈرز', orders_count: 'کل {n} آرڈرز', f_active: 'کام میں', f_late: 'لیٹ', f_due: 'باقی والے', f_all: 'سب',
  orders_search: 'نام، فون یا آرڈر نمبر', orders_empty: 'اس فلٹر میں کوئی آرڈر نہیں۔',
  order_no: 'آرڈر \u2066#{n}\u2069', booking: 'بکنگ', delivery: 'ڈیلیوری', items_label: 'کپڑے', subtotal: 'جمع', total: 'کل', received: 'وصول',
  balance: 'باقی', discount: 'رعایت', take_payment: 'رقم وصول کریں', amount: 'رقم', method: 'طریقہ',
  m_cash: 'نقد', m_jazzcash: 'جاز کیش', m_easypaisa: 'ایزی پیسہ', m_bank: 'بینک',
  karigar: 'کاریگر', karigar_none: 'ابھی کسی کو نہیں دیا', notes: 'نوٹ', receipt_slip: 'رسید سلپ', measure_slip: 'ناپ کی سلپ',
  design: 'ڈیزائن', qty: 'تعداد', rate_per: 'ریٹ فی سوٹ', add_item: 'اور کپڑا شامل کریں', no_style: 'کوئی ڈیزائن نوٹ نہیں',
  measure_missing: '{name} کا {garment} کا ناپ محفوظ نہیں۔', add_measure: 'ناپ شامل کریں',
  book_order: 'آرڈر بک کریں', choose_customer: 'کسٹمر چنیں', add_customer_first: 'نیا کسٹمر ہے؟ پہلے کسٹمر شامل کریں',
  delivery_date: 'ڈیلیوری کی تاریخ', advance: 'ایڈوانس (روپے)', assign_later: 'بعد میں دیں', note_ph: 'مثلاً: عید سے پہلے چاہیے',
  status_changed: 'اسٹیٹس: {s}', payment_received: '{a} وصول ہو گئے', order_booked: 'آرڈر #{n} بک ہو گیا', order_deleted: 'آرڈر ڈیلیٹ ہو گیا',
  what_to_make: 'کیا بنانا ہے', style_ph: 'نیچے سے چنیں یا خود لکھیں', photo: 'تصویر', add_photo: 'کپڑے/ڈیزائن کی تصویر', remove: 'ہٹائیں',
  pay_history: 'ادائیگیاں', send_reminder: 'باقی رقم کی یاد دہانی', share_track: 'ٹریکنگ لنک',
  limit_orders: 'اسٹارٹر پلان میں مہینے کے 300 آرڈرز ہیں۔ لامحدود آرڈرز کے لیے پرو لیں۔',

  customers_title: 'کسٹمرز', customers_sub: '{n} کسٹمرز، ناپ کے ساتھ', cust_search: 'نام یا فون نمبر',
  cust_name: 'نام', phone: 'فون (واٹس ایپ)', address: 'پتہ', cust_notes_ph: 'مثلاً: ڈھیلا پسند کرتے ہیں',
  measurements_inch: 'ناپ (انچ)', order_history: 'آرڈرز کی ہسٹری', no_orders: 'ابھی کوئی آرڈر نہیں۔',
  cust_saved: 'کسٹمر محفوظ ہو گیا', cust_deleted: 'کسٹمر ڈیلیٹ ہو گیا', cust_delete_with_orders: 'اس کسٹمر کے {n} آرڈرز بھی ڈیلیٹ ہو جائیں گے۔ آگے بڑھیں؟',
  measure_none: 'نہیں لیا', measure_label: 'ناپ', orders_label: 'آرڈرز', due_short: 'باقی', cust_profile: 'کسٹمر پروفائل',
  cust_new_title: 'کسٹمر کی معلومات', cust_empty: 'کوئی کسٹمر نہیں ملا۔',

  karigar_title: 'کاریگر', karigar_sub: '{m}: تیار پیسز کے حساب سے', in_hand: 'ہاتھ میں کام', done_month: 'اس مہینے تیار',
  earns: 'بنتا ہے', rate_per_piece: 'فی پیس ریٹ (روپے)', karigar_saved: 'کاریگر محفوظ ہو گیا', karigar_new: 'نیا کاریگر', pieces: '{n} پیس', pieces_1: '1 پیس',
  current_orders: 'موجودہ آرڈرز', karigar_empty: 'ابھی کوئی کاریگر شامل نہیں۔', karigar_none_orders: 'اس کاریگر کے پاس کوئی آرڈر نہیں۔',

  expenses_title: 'اخراجات', expense_add: 'خرچہ شامل کریں', category: 'قسم', spent_on: 'تاریخ',
  cat_rent: 'کرایہ', cat_salary: 'تنخواہ', cat_electricity: 'بجلی', cat_material: 'سامان', cat_karigar: 'کاریگر کی ادائیگی', cat_other: 'دیگر',
  expenses_month: 'اس مہینے خرچ', expenses_empty: 'اس مہینے کوئی خرچہ نہیں۔',

  reports_title: 'رپورٹس', reports_sub: 'مہینے کا حساب کتاب', r_booked: 'بک ہوئے آرڈرز', r_value: 'بکنگ کی مالیت', r_received: 'وصول رقم',
  r_delivered: 'ڈیلیور ہوئے', r_by_type: 'کپڑوں کے حساب سے', r_karigar_pay: 'کاریگروں کی ادائیگی', r_total_due: 'کسٹمرز پر کل باقی',
  r_all_orders: 'تمام آرڈرز ملا کر', r_expenses: 'اخراجات', r_net: 'وصولی میں سے اخراجات اور کاریگر کی ادائیگی نکال کر', prev_month: 'پچھلا مہینہ', next_month: 'اگلا مہینہ',

  settings_title: 'سیٹنگز', settings_sub: 'دکان کی معلومات ہر سلپ پر چھپتی ہیں', shop_name: 'دکان کا نام', shop_phone: 'دکان کا فون', shop_address: 'پتہ',
  city: 'شہر', slip_note: 'سلپ کے نیچے نوٹ', garments_title: 'کپڑے اور ناپ کے خانے',
  garments_sub: 'اپنے کپڑوں کی قسمیں، ریٹ اور ناپ کے خانے خود بنائیں۔', garment_add: 'کپڑا شامل کریں', garment_name_en: 'نام (انگریزی)',
  garment_name_ur: 'نام (اردو)', default_rate: 'عام ریٹ', fields: 'ناپ کے خانے', field_add: 'خانہ شامل کریں', styles: 'ڈیزائن کے آپشن',
  style_add: 'آپشن شامل کریں', active: 'فعال', wa_templates: 'واٹس ایپ میسج', wa_help: 'یہ استعمال کریں: {name} {shop} {no} {items} {date} {total} {paid} {due} {link}',
  wa_booked: 'بکنگ پر', wa_ready: 'تیار ہونے پر', wa_delivered: 'ڈیلیوری کے بعد', wa_due: 'باقی رقم کی یاد دہانی',
  slip_options: 'سلپ کے آپشن', slip_qr: 'QR کوڈ چھاپیں تاکہ کسٹمر آرڈر ٹریک کر سکے', slip_karigar: 'کاریگر کاپی پورے ناپ کے ساتھ چھاپیں',
  staff_title: 'اسٹاف', staff_sub: 'جو لوگ اس دکان میں لاگ ان کر سکتے ہیں', staff_invite: 'دعوت دیں', email: 'ای میل', role: 'عہدہ',
  role_owner: 'مالک', role_manager: 'مینیجر', role_staff: 'اسٹاف', invite_sent: 'دعوت محفوظ ہو گئی۔ انہیں اسی ای میل سے سائن اپ کرنے کا کہیں۔',
  pending_invites: 'شامل ہونے کے منتظر', staff_limit: 'آپ کے پلان میں {n} یوزرز ہیں۔ مزید کے لیے پلان بڑھائیں۔',
  export_title: 'بیک اپ اور ایکسپورٹ', export_sub: 'اپنا ڈیٹا کسی بھی وقت ڈاؤن لوڈ کریں۔', export_csv: 'آرڈرز (CSV)', export_customers: 'کسٹمرز (CSV)', export_json: 'مکمل بیک اپ (JSON)',
  demo_reset: 'ڈیمو ڈیٹا واپس لائیں', you: 'آپ',

  billing_title: 'پلان اور ادائیگی', plan_current: 'موجودہ پلان', trial_left: 'مفت ٹرائل: {n} دن باقی', paid_until: '{d} تک فعال',
  expired_banner: 'آپ کا پلان ختم ہو گیا ہے۔ آرڈرز جاری رکھنے کے لیے تجدید کریں۔', renew: 'تجدید کریں', choose_plan: 'پلان چنیں', monthly: 'ماہانہ', yearly: 'سالانہ',
  save_2_months: '2 مہینے مفت', per_month: '/مہینہ', per_year: '/سال', pay_jazzcash: 'جاز کیش سے ادا کریں', pay_easypaisa: 'ایزی پیسہ سے ادا کریں',
  pay_note: 'آپ جاز کیش یا ایزی پیسہ کے محفوظ صفحے پر جائیں گے۔ ادائیگی کی تصدیق ہوتے ہی پلان شروع ہو جائے گا۔',
  pay_success: 'ادائیگی وصول ہو گئی۔ آپ کا پلان فعال ہے۔', pay_failed: 'ادائیگی مکمل نہیں ہوئی۔ کوئی رقم نہیں کٹی۔ دوبارہ کوشش کریں۔',
  pay_history_title: 'ادائیگیوں کی ہسٹری', plan_trial: 'مفت ٹرائل', plan_starter: 'اسٹارٹر', plan_pro: 'پرو', plan_plus: 'شاپ پلس', most_popular: 'سب سے مقبول',
  pf_users1: '1 یوزر', pf_users5: '5 یوزرز تک', pf_usersUnl: 'لامحدود یوزرز', pf_orders300: 'مہینے کے 300 آرڈرز', pf_ordersUnl: 'لامحدود آرڈرز',
  pf_slips: 'رسید اور ناپ کی سلپ', pf_whatsapp: 'واٹس ایپ میسج', pf_urdu: 'انگریزی اور اردو', pf_qr: 'QR سے آرڈر ٹریکنگ',
  pf_karigar: 'کاریگروں کا حساب', pf_reports: 'ماہانہ رپورٹس', pf_expenses: 'اخراجات کا حساب', pf_everythingPro: 'پرو کی ہر چیز',
  pf_mobile: 'اینڈرائیڈ اور آئی فون ایپ', pf_export: 'بیک اپ اور ایکسل ایکسپورٹ', pf_support: 'ترجیحی واٹس ایپ سپورٹ',

  login_title: 'اپنی دکان میں لاگ ان کریں', signup_title: '14 دن کا مفت ٹرائل شروع کریں', password: 'پاس ورڈ', login_btn: 'لاگ ان', signup_btn: 'اکاؤنٹ بنائیں',
  no_account: 'نئے ہیں؟ اکاؤنٹ بنائیں', have_account: 'پہلے سے اکاؤنٹ ہے؟ لاگ ان کریں', shop_setup: 'اپنی دکان سیٹ کریں', your_name: 'آپ کا نام',
  create_shop: 'دکان بنائیں', demo_try: 'سائن اپ کے بغیر ڈیمو دیکھیں', check_email: 'اکاؤنٹ کی تصدیق کے لیے ای میل دیکھیں، پھر لاگ ان کریں۔',
  auth_failed: 'ای میل یا پاس ورڈ غلط ہے۔', not_configured: 'آن لائن اکاؤنٹس ابھی سیٹ نہیں ہوئے۔ آپ ڈیمو استعمال کر سکتے ہیں۔', password_hint: 'کم از کم 8 حروف',

  track_title: 'آرڈر کا اسٹیٹس', track_ready_msg: 'آپ کا آرڈر تیار ہے۔ آپ کسی بھی وقت لے جا سکتے ہیں۔', track_contact: 'دکان کو فون کریں',
  track_not_found: 'یہ آرڈر نہیں ملا۔ سلپ پر دیا لنک چیک کریں۔', track_progress: 'پیش رفت',

  slip_order_number: 'آرڈر نمبر', slip_customer: 'کسٹمر', slip_karigar_copy: 'کاریگر کاپی', slip_measure_title: 'ناپ کی سلپ',
  slip_bring_back: 'اگلی بار یہ سلپ ساتھ لائیں، ناپ دوبارہ لینے کی ضرورت نہیں۔', slip_scan: 'آرڈر ٹریک کرنے کے لیے اسکین کریں', slip_date: 'تاریخ',
  slip_no_measure: '{g} کا ناپ محفوظ نہیں', slip_print_hint: '80mm تھرمل پرنٹر کے سائز پر۔', inch: 'انچ',
};

export const DICT: Record<Lang, Record<I18nKey, string>> = { en, ur };

export function translate(lang: Lang, key: I18nKey, vars?: Record<string, string | number>): string {
  const one = vars && Number(vars.n) === 1 ? (DICT[lang] as Record<string, string>)[key + '_1'] : undefined;
  const s = one ?? DICT[lang][key] ?? DICT.en[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

export const isRtl = (lang: Lang) => lang === 'ur';

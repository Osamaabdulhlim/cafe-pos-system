import { RepositoryState } from '../types/pos';
import { getLocalDateKey } from '../utils/format';

export const IMG_ESPRESSO = '/src/assets/images/coffee_espresso_1798605051577.jpg';
export const IMG_LATTE = '/src/assets/images/coffee_latte_1798605050887.jpg';
export const IMG_ICED = '/src/assets/images/coffee_iced_1798605050201.jpg';
export const IMG_POUROVER = '/src/assets/images/coffee_pourover_1798605052048.jpg';
export const IMG_MATCHA = '/src/assets/images/coffee_matcha_1798605051679.jpg';
export const IMG_CROISSANT = '/src/assets/images/bakery_croissant_1798605052777.jpg';

export function buildSeedState(): RepositoryState {
  const now = new Date();
  const today = getLocalDateKey(now);
  const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterday = getLocalDateKey(yesterdayDate);

  const minsAgo = (m: number) => new Date(now.getTime() - m * 60 * 1000).toISOString();

  const shiftYesterdayId = 'shift_demo_prev';
  const shiftTodayId = 'shift_demo_open';

  return {
    store_settings: {
      id: 'default',
      cafe_name: 'محمصة وكافية إرث البن',
      base_currency: 'YER',
      secondary_currency: 'USD',
      exchange_rate: 530,
      tax_rate: 5,
      printer_width: '80mm',
      receipt_footer: 'شكراً لزيارتكم — نتمنى لكم وقتاً ممتعاً مع قهوتكم المختصة',
      updated_at: now.toISOString(),
    },
    categories: [
      { id: 'cat_espresso', name: 'إسبريسو وحار', sort_order: 1, image_url: IMG_ESPRESSO },
      { id: 'cat_latte', name: 'لاتيه وحليب', sort_order: 2, image_url: IMG_LATTE },
      { id: 'cat_iced', name: 'مشروبات باردة', sort_order: 3, image_url: IMG_ICED },
      { id: 'cat_pourover', name: 'قهوة مقطرة', sort_order: 4, image_url: IMG_POUROVER },
      { id: 'cat_tea', name: 'ماتشا وشاي', sort_order: 5, image_url: IMG_MATCHA },
      { id: 'cat_bakery', name: 'مخبوزات وحلى', sort_order: 6, image_url: IMG_CROISSANT },
    ],
    products: [
      // Espresso & Hot
      { id: 'prod_esp_single', category_id: 'cat_espresso', name: 'إسبريسو دبل', description: 'شوت مزدوج من بن حرازي مختص', price: 1200, is_available: true, sort_order: 1, image_url: IMG_ESPRESSO },
      { id: 'prod_americano', category_id: 'cat_espresso', name: 'أمريكانو حار', description: 'إسبريسو مزدوج مع ماء ساخن نقي', price: 1400, is_available: true, sort_order: 2, image_url: IMG_ESPRESSO },
      { id: 'prod_turkish', category_id: 'cat_espresso', name: 'قهوة يمنية بالهيل', description: 'تحضير تقليدي على نار هادئة', price: 1100, is_available: true, sort_order: 3, image_url: IMG_ESPRESSO },
      { id: 'prod_cortado', category_id: 'cat_espresso', name: 'كورتادو', description: 'توازن مثالي بين الإسبريسو والحليب', price: 1600, is_available: true, sort_order: 4, image_url: IMG_LATTE },

      // Latte & Milk
      { id: 'prod_flatwhite', category_id: 'cat_latte', name: 'فلات وايت', description: 'حليب مخملي مع ريستريتو مزدوج', price: 1900, is_available: true, sort_order: 1, image_url: IMG_LATTE },
      { id: 'prod_latte', category_id: 'cat_latte', name: 'كافيه لاتيه', description: 'ناعم وكريمي بحليب طازج مبخر', price: 2000, is_available: true, sort_order: 2, image_url: IMG_LATTE },
      { id: 'prod_cappuccino', category_id: 'cat_latte', name: 'كابتشينو', description: 'رغوة كثيفة ومتوازنة', price: 1900, is_available: true, sort_order: 3, image_url: IMG_LATTE },
      { id: 'prod_spanish_hot', category_id: 'cat_latte', name: 'سبانش لاتيه حار', description: 'حلاوة خفيفة مع حليب مكثف محلى', price: 2300, is_available: true, sort_order: 4, image_url: IMG_LATTE },

      // Iced Drinks
      { id: 'prod_iced_spanish', category_id: 'cat_iced', name: 'آيس سبانش لاتيه', description: 'أكثر مشروب مبيعاً بطبقات باردة', price: 2500, is_available: true, sort_order: 1, image_url: IMG_ICED },
      { id: 'prod_iced_latte', category_id: 'cat_iced', name: 'آيس لاتيه كلاسيك', description: 'حليب بارد منعش مع إسبريسو طازج', price: 2200, is_available: true, sort_order: 2, image_url: IMG_ICED },
      { id: 'prod_iced_americano', category_id: 'cat_iced', name: 'آيس أمريكانو', description: 'نقي ومنعش مع مكعبات ثلج صافية', price: 1600, is_available: true, sort_order: 3, image_url: IMG_ICED },
      { id: 'prod_salted_caramel', category_id: 'cat_iced', name: 'آيس كراميل مملح', description: 'كريمة كراميل منزلية وإسبريسو', price: 2700, is_available: false, sort_order: 4, image_url: IMG_ICED },

      // Pour Over
      { id: 'prod_v60_harazi', category_id: 'cat_pourover', name: 'V60 حراز طبيعي', description: 'إيحاءات توت أحمر وعسل جبلي', price: 2800, is_available: true, sort_order: 1, image_url: IMG_POUROVER },
      { id: 'prod_chemex', category_id: 'cat_pourover', name: 'كيميكس لشخصين', description: 'استخلاص نظيف بنكهات زهرية', price: 4200, is_available: true, sort_order: 2, image_url: IMG_POUROVER },

      // Matcha & Tea
      { id: 'prod_iced_matcha', category_id: 'cat_tea', name: 'آيس ماتشا لاتيه', description: 'ماتشا يابانية فاخرة مع حليب بارد', price: 2800, is_available: true, sort_order: 1, image_url: IMG_MATCHA },
      { id: 'prod_hot_matcha', category_id: 'cat_tea', name: 'ماتشا حارة', description: 'مخفوقة يدوياً بحليب مخملي', price: 2600, is_available: true, sort_order: 2, image_url: IMG_MATCHA },

      // Bakery & Desserts
      { id: 'prod_croissant', category_id: 'cat_bakery', name: 'كرواسون زبدة فرنسي', description: 'مخبوز طازجاً صباح كل يوم', price: 1500, is_available: true, sort_order: 1, image_url: IMG_CROISSANT },
      { id: 'prod_cheese_croissant', category_id: 'cat_bakery', name: 'كرواسون جبن وزعتر', description: 'مقرمش ومحشو بجبن كريمي وزعتر', price: 1800, is_available: false, sort_order: 2, image_url: IMG_CROISSANT },
      { id: 'prod_dates_cake', category_id: 'cat_bakery', name: 'كيكة تمر بالكراميل', description: 'تقدم دافئة مع صوص الكراميل', price: 2200, is_available: true, sort_order: 3, image_url: IMG_CROISSANT },
    ],
    modifier_groups: [
      { id: 'mg_size', name: 'حجم الكوب', is_required: true, max_select: 1, sort_order: 1 },
      { id: 'mg_milk', name: 'نوع الحليب', is_required: true, max_select: 1, sort_order: 2 },
      { id: 'mg_sweetness', name: 'مستوى الحلاوة', is_required: false, max_select: 1, sort_order: 3 },
      { id: 'mg_extras', name: 'إضافات أخرى', is_required: false, max_select: 3, sort_order: 4 },
    ],
    modifiers: [
      // Sizes
      { id: 'mod_size_s', group_id: 'mg_size', name: 'صغير', price_delta: 0, is_available: true, sort_order: 1 },
      { id: 'mod_size_m', group_id: 'mg_size', name: 'وسط', price_delta: 300, is_available: true, sort_order: 2 },
      { id: 'mod_size_l', group_id: 'mg_size', name: 'كبير', price_delta: 600, is_available: true, sort_order: 3 },
      // Milk
      { id: 'mod_milk_full', group_id: 'mg_milk', name: 'كامل الدسم', price_delta: 0, is_available: true, sort_order: 1 },
      { id: 'mod_milk_low', group_id: 'mg_milk', name: 'قليل الدسم', price_delta: 0, is_available: true, sort_order: 2 },
      { id: 'mod_milk_oat', group_id: 'mg_milk', name: 'حليب شوفان', price_delta: 500, is_available: true, sort_order: 3 },
      { id: 'mod_milk_almond', group_id: 'mg_milk', name: 'حليب لوز', price_delta: 500, is_available: true, sort_order: 4 },
      { id: 'mod_milk_lacfree', group_id: 'mg_milk', name: 'خالٍ من اللاكتوز', price_delta: 400, is_available: true, sort_order: 5 },
      // Sweetness
      { id: 'mod_sw_none', group_id: 'mg_sweetness', name: 'بدون سكر', price_delta: 0, is_available: true, sort_order: 1 },
      { id: 'mod_sw_low', group_id: 'mg_sweetness', name: 'سكر خفيف', price_delta: 0, is_available: true, sort_order: 2 },
      { id: 'mod_sw_mid', group_id: 'mg_sweetness', name: 'سكر وسط', price_delta: 0, is_available: true, sort_order: 3 },
      { id: 'mod_sw_extra', group_id: 'mg_sweetness', name: 'سكر زيادة', price_delta: 0, is_available: true, sort_order: 4 },
      // Extras
      { id: 'mod_ext_shot', group_id: 'mg_extras', name: 'شوت إسبريسو إضافي', price_delta: 400, is_available: true, sort_order: 1 },
      { id: 'mod_ext_caramel', group_id: 'mg_extras', name: 'صوص كراميل', price_delta: 300, is_available: true, sort_order: 2 },
      { id: 'mod_ext_vanilla', group_id: 'mg_extras', name: 'شراب فانيليا', price_delta: 300, is_available: true, sort_order: 3 },
      { id: 'mod_ext_date', group_id: 'mg_extras', name: 'دبس تمر عضوي', price_delta: 300, is_available: true, sort_order: 4 },
      { id: 'mod_ext_cream', group_id: 'mg_extras', name: 'كريمة مخفوقة', price_delta: 350, is_available: true, sort_order: 5 },
    ],
    product_modifier_groups: [
      // Hot coffee with size + extras/sweetness
      { product_id: 'prod_americano', modifier_group_id: 'mg_size' },
      { product_id: 'prod_americano', modifier_group_id: 'mg_sweetness' },
      { product_id: 'prod_americano', modifier_group_id: 'mg_extras' },
      { product_id: 'prod_turkish', modifier_group_id: 'mg_sweetness' },
      { product_id: 'prod_cortado', modifier_group_id: 'mg_milk' },
      { product_id: 'prod_cortado', modifier_group_id: 'mg_extras' },

      // Latte & milk drinks
      { product_id: 'prod_flatwhite', modifier_group_id: 'mg_milk' },
      { product_id: 'prod_flatwhite', modifier_group_id: 'mg_extras' },
      { product_id: 'prod_latte', modifier_group_id: 'mg_size' },
      { product_id: 'prod_latte', modifier_group_id: 'mg_milk' },
      { product_id: 'prod_latte', modifier_group_id: 'mg_sweetness' },
      { product_id: 'prod_latte', modifier_group_id: 'mg_extras' },
      { product_id: 'prod_cappuccino', modifier_group_id: 'mg_size' },
      { product_id: 'prod_cappuccino', modifier_group_id: 'mg_milk' },
      { product_id: 'prod_cappuccino', modifier_group_id: 'mg_sweetness' },
      { product_id: 'prod_spanish_hot', modifier_group_id: 'mg_size' },
      { product_id: 'prod_spanish_hot', modifier_group_id: 'mg_milk' },
      { product_id: 'prod_spanish_hot', modifier_group_id: 'mg_extras' },

      // Iced drinks
      { product_id: 'prod_iced_spanish', modifier_group_id: 'mg_size' },
      { product_id: 'prod_iced_spanish', modifier_group_id: 'mg_milk' },
      { product_id: 'prod_iced_spanish', modifier_group_id: 'mg_extras' },
      { product_id: 'prod_iced_latte', modifier_group_id: 'mg_size' },
      { product_id: 'prod_iced_latte', modifier_group_id: 'mg_milk' },
      { product_id: 'prod_iced_latte', modifier_group_id: 'mg_sweetness' },
      { product_id: 'prod_iced_americano', modifier_group_id: 'mg_size' },
      { product_id: 'prod_iced_americano', modifier_group_id: 'mg_sweetness' },

      // Matcha
      { product_id: 'prod_iced_matcha', modifier_group_id: 'mg_size' },
      { product_id: 'prod_iced_matcha', modifier_group_id: 'mg_milk' },
      { product_id: 'prod_iced_matcha', modifier_group_id: 'mg_sweetness' },
      { product_id: 'prod_hot_matcha', modifier_group_id: 'mg_milk' },
      { product_id: 'prod_hot_matcha', modifier_group_id: 'mg_sweetness' },
    ],
    shifts: [
      {
        id: shiftYesterdayId,
        opened_by: 'أحمد العولقي (صباحية)',
        opening_cash: 40000,
        closing_cash_actual: 52500,
        closing_cash_expected: 52800,
        status: 'closed',
        opened_at: new Date(yesterdayDate.getTime() - 4 * 3600 * 1000).toISOString(),
        closed_at: new Date(yesterdayDate.getTime() + 4 * 3600 * 1000).toISOString(),
        notes: 'إغلاق هادئ — فرق 300 ريال بسيط',
      },
      {
        id: shiftTodayId,
        opened_by: 'أحمد العولقي',
        opening_cash: 50000,
        closing_cash_actual: null,
        closing_cash_expected: null,
        status: 'open',
        opened_at: minsAgo(165),
        closed_at: null,
        notes: 'وردية الصباح',
      },
    ],
    cash_movements: [
      {
        id: 'cm_demo_1',
        shift_id: shiftTodayId,
        type: 'out',
        amount: 6500,
        reason: 'شراء حليب طازج وثلج',
        created_at: minsAgo(110),
      },
      {
        id: 'cm_demo_2',
        shift_id: shiftTodayId,
        type: 'in',
        amount: 10000,
        reason: 'تعزيز فكة الصندوق',
        created_at: minsAgo(90),
      },
    ],
    orders: [
      {
        id: 'ord_yest_1',
        order_number: 1,
        order_date: yesterday,
        shift_id: shiftYesterdayId,
        order_type: 'dine_in',
        table_number: '2',
        status: 'completed',
        subtotal: 4400,
        discount_amount: 0,
        tax_amount: 220,
        total: 4620,
        currency: 'YER',
        exchange_rate: 530,
        notes: '',
        created_at: new Date(yesterdayDate.getTime() - 2 * 3600 * 1000).toISOString(),
        updated_at: new Date(yesterdayDate.getTime() - 1.5 * 3600 * 1000).toISOString(),
      },
      {
        id: 'ord_yest_2',
        order_number: 2,
        order_date: yesterday,
        shift_id: shiftYesterdayId,
        order_type: 'takeaway',
        table_number: '',
        status: 'completed',
        subtotal: 7800,
        discount_amount: 0,
        tax_amount: 390,
        total: 8190,
        currency: 'YER',
        exchange_rate: 530,
        notes: '',
        created_at: new Date(yesterdayDate.getTime() - 1 * 3600 * 1000).toISOString(),
        updated_at: new Date(yesterdayDate.getTime() - 0.5 * 3600 * 1000).toISOString(),
      },
      {
        id: 'ord_demo_1',
        order_number: 1,
        order_date: today,
        shift_id: shiftTodayId,
        order_type: 'dine_in',
        table_number: '4',
        status: 'completed',
        subtotal: 6800,
        discount_amount: 0,
        tax_amount: 340,
        total: 7140,
        currency: 'YER',
        exchange_rate: 530,
        notes: '',
        created_at: minsAgo(75),
        updated_at: minsAgo(62),
      },
      {
        id: 'ord_demo_2',
        order_number: 2,
        order_date: today,
        shift_id: shiftTodayId,
        order_type: 'takeaway',
        table_number: '',
        status: 'completed',
        subtotal: 5300,
        discount_amount: 300,
        tax_amount: 250,
        total: 5250,
        currency: 'YER',
        exchange_rate: 530,
        notes: 'توصيل للمكتب المجاور',
        created_at: minsAgo(48),
        updated_at: minsAgo(36),
      },
      {
        id: 'ord_demo_3',
        order_number: 3,
        order_date: today,
        shift_id: shiftTodayId,
        order_type: 'dine_in',
        table_number: '7',
        status: 'ready',
        subtotal: 4900,
        discount_amount: 0,
        tax_amount: 245,
        total: 5145,
        currency: 'YER',
        exchange_rate: 530,
        notes: 'تقديم المخبوزات دافئة',
        created_at: minsAgo(12),
        updated_at: minsAgo(3),
      },
      {
        id: 'ord_demo_4',
        order_number: 4,
        order_date: today,
        shift_id: shiftTodayId,
        order_type: 'delivery',
        table_number: '',
        status: 'preparing',
        subtotal: 6300,
        discount_amount: 0,
        tax_amount: 315,
        total: 6615,
        currency: 'YER',
        exchange_rate: 530,
        notes: 'الاتصال بالعميل عند الجاهزية',
        created_at: minsAgo(7),
        updated_at: minsAgo(4),
      },
      {
        id: 'ord_demo_5',
        order_number: 5,
        order_date: today,
        shift_id: shiftTodayId,
        order_type: 'dine_in',
        table_number: '1',
        status: 'new',
        subtotal: 5100,
        discount_amount: 0,
        tax_amount: 255,
        total: 5355,
        currency: 'YER',
        exchange_rate: 530,
        notes: '',
        created_at: minsAgo(2),
        updated_at: minsAgo(2),
      },
    ],
    order_items: [
      { id: 'oi_y1', order_id: 'ord_yest_1', product_id: 'prod_latte', product_name: 'كافيه لاتيه', unit_price: 2000, quantity: 1, line_total: 2300, notes: '' },
      { id: 'oi_y2', order_id: 'ord_yest_1', product_id: 'prod_croissant', product_name: 'كرواسون زبدة فرنسي', unit_price: 1500, quantity: 1, line_total: 1500, notes: '' },
      { id: 'oi_y3', order_id: 'ord_yest_1', product_id: 'prod_esp_single', product_name: 'إسبريسو دبل', unit_price: 1200, quantity: 1, line_total: 1200, notes: '' },

      { id: 'oi_y4', order_id: 'ord_yest_2', product_id: 'prod_iced_spanish', product_name: 'آيس سبانش لاتيه', unit_price: 2500, quantity: 2, line_total: 5600, notes: '' },
      { id: 'oi_y5', order_id: 'ord_yest_2', product_id: 'prod_dates_cake', product_name: 'كيكة تمر بالكراميل', unit_price: 2200, quantity: 1, line_total: 2200, notes: '' },

      { id: 'oi_1', order_id: 'ord_demo_1', product_id: 'prod_iced_spanish', product_name: 'آيس سبانش لاتيه', unit_price: 2500, quantity: 2, line_total: 5600, notes: 'ثلج قليل' },
      { id: 'oi_2', order_id: 'ord_demo_1', product_id: 'prod_esp_single', product_name: 'إسبريسو دبل', unit_price: 1200, quantity: 1, line_total: 1200, notes: '' },

      { id: 'oi_3', order_id: 'ord_demo_2', product_id: 'prod_v60_harazi', product_name: 'V60 حراز طبيعي', unit_price: 2800, quantity: 1, line_total: 2800, notes: '' },
      { id: 'oi_4', order_id: 'ord_demo_2', product_id: 'prod_iced_latte', product_name: 'آيس لاتيه كلاسيك', unit_price: 2200, quantity: 1, line_total: 2500, notes: '' },

      { id: 'oi_5', order_id: 'ord_demo_3', product_id: 'prod_flatwhite', product_name: 'فلات وايت', unit_price: 1900, quantity: 1, line_total: 2400, notes: 'سخونة متوسطة' },
      { id: 'oi_6', order_id: 'ord_demo_3', product_id: 'prod_croissant', product_name: 'كرواسون زبدة فرنسي', unit_price: 1500, quantity: 1, line_total: 1500, notes: 'تسخين خفيف' },
      { id: 'oi_7', order_id: 'ord_demo_3', product_id: 'prod_esp_single', product_name: 'إسبريسو دبل', unit_price: 1200, quantity: 1, line_total: 1200, notes: '' },

      { id: 'oi_8', order_id: 'ord_demo_4', product_id: 'prod_iced_matcha', product_name: 'آيس ماتشا لاتيه', unit_price: 2800, quantity: 1, line_total: 3600, notes: '' },
      { id: 'oi_9', order_id: 'ord_demo_4', product_id: 'prod_dates_cake', product_name: 'كيكة تمر بالكراميل', unit_price: 2200, quantity: 1, line_total: 2200, notes: '' },
      { id: 'oi_10', order_id: 'ord_demo_4', product_id: 'prod_americano', product_name: 'أمريكانو حار', unit_price: 1400, quantity: 1, line_total: 1400, notes: '' },

      { id: 'oi_11', order_id: 'ord_demo_5', product_id: 'prod_latte', product_name: 'كافيه لاتيه', unit_price: 2000, quantity: 1, line_total: 2900, notes: 'رسم قلب في الرغوة' },
      { id: 'oi_12', order_id: 'ord_demo_5', product_id: 'prod_croissant', product_name: 'كرواسون زبدة فرنسي', unit_price: 1500, quantity: 1, line_total: 1500, notes: '' },
      { id: 'oi_13', order_id: 'ord_demo_5', product_id: 'prod_turkish', product_name: 'قهوة يمنية بالهيل', unit_price: 1100, quantity: 1, line_total: 1100, notes: '' },
    ],
    order_item_modifiers: [
      { id: 'oim_y1', order_item_id: 'oi_y1', modifier_id: 'mod_size_m', modifier_name: 'وسط', price_delta: 300 },
      { id: 'oim_y2', order_item_id: 'oi_y1', modifier_id: 'mod_milk_full', modifier_name: 'كامل الدسم', price_delta: 0 },
      { id: 'oim_y3', order_item_id: 'oi_y4', modifier_id: 'mod_size_m', modifier_name: 'وسط', price_delta: 300 },
      { id: 'oim_y4', order_item_id: 'oi_y4', modifier_id: 'mod_milk_full', modifier_name: 'كامل الدسم', price_delta: 0 },

      { id: 'oim_1', order_item_id: 'oi_1', modifier_id: 'mod_size_m', modifier_name: 'وسط', price_delta: 300 },
      { id: 'oim_2', order_item_id: 'oi_1', modifier_id: 'mod_milk_full', modifier_name: 'كامل الدسم', price_delta: 0 },
      { id: 'oim_3', order_item_id: 'oi_4', modifier_id: 'mod_size_m', modifier_name: 'وسط', price_delta: 300 },
      { id: 'oim_4', order_item_id: 'oi_4', modifier_id: 'mod_milk_full', modifier_name: 'كامل الدسم', price_delta: 0 },
      { id: 'oim_5', order_item_id: 'oi_5', modifier_id: 'mod_milk_oat', modifier_name: 'حليب شوفان', price_delta: 500 },
      { id: 'oim_6', order_item_id: 'oi_8', modifier_id: 'mod_size_m', modifier_name: 'وسط', price_delta: 300 },
      { id: 'oim_7', order_item_id: 'oi_8', modifier_id: 'mod_milk_oat', modifier_name: 'حليب شوفان', price_delta: 500 },
      { id: 'oim_8', order_item_id: 'oi_8', modifier_id: 'mod_sw_low', modifier_name: 'سكر خفيف', price_delta: 0 },
      { id: 'oim_9', order_item_id: 'oi_11', modifier_id: 'mod_size_l', modifier_name: 'كبير', price_delta: 600 },
      { id: 'oim_10', order_item_id: 'oi_11', modifier_id: 'mod_milk_full', modifier_name: 'كامل الدسم', price_delta: 0 },
      { id: 'oim_11', order_item_id: 'oi_11', modifier_id: 'mod_ext_caramel', modifier_name: 'صوص كراميل', price_delta: 300 },
    ],
    payments: [
      { id: 'pay_y1', order_id: 'ord_yest_1', method: 'cash', amount: 4620, amount_tendered: 5000, change_given: 380, reference_code: '', created_at: new Date(yesterdayDate.getTime() - 2 * 3600 * 1000).toISOString() },
      { id: 'pay_y2', order_id: 'ord_yest_2', method: 'cash', amount: 8190, amount_tendered: 10000, change_given: 1810, reference_code: '', created_at: new Date(yesterdayDate.getTime() - 1 * 3600 * 1000).toISOString() },

      { id: 'pay_1', order_id: 'ord_demo_1', method: 'cash', amount: 7140, amount_tendered: 10000, change_given: 2860, reference_code: '', created_at: minsAgo(75) },
      { id: 'pay_2', order_id: 'ord_demo_2', method: 'transfer', amount: 5250, amount_tendered: 5250, change_given: 0, reference_code: 'KUR-48291', created_at: minsAgo(48) },
      // Split payment demo order
      { id: 'pay_3a', order_id: 'ord_demo_3', method: 'cash', amount: 3000, amount_tendered: 3000, change_given: 0, reference_code: '', created_at: minsAgo(12) },
      { id: 'pay_3b', order_id: 'ord_demo_3', method: 'wallet', amount: 2145, amount_tendered: 2145, change_given: 0, reference_code: 'JEB-90312', created_at: minsAgo(12) },
      { id: 'pay_4', order_id: 'ord_demo_4', method: 'card', amount: 6615, amount_tendered: 6615, change_given: 0, reference_code: 'POS-7712', created_at: minsAgo(7) },
      { id: 'pay_5', order_id: 'ord_demo_5', method: 'cash', amount: 5355, amount_tendered: 6000, change_given: 645, reference_code: '', created_at: minsAgo(2) },
    ],
    held_orders: [],
  };
}

// Mirrors the exact PostgreSQL / Supabase schema & RPC contract.
// Swap the local adapter in src/services/posRepository.ts with Supabase calls without touching UI components.

export type UserRole = 'admin' | 'cashier' | 'barista';

export type OrderType = 'dine_in' | 'takeaway' | 'delivery';

export type OrderStatus = 'new' | 'preparing' | 'ready' | 'completed' | 'cancelled';

export type PaymentMethod = 'cash' | 'transfer' | 'wallet' | 'card';

export type PrinterWidth = '80mm' | '58mm';

export type CashMovementType = 'in' | 'out';

export type ShiftStatus = 'open' | 'closed';

export interface StaffUser {
  id: string;
  full_name: string;
  role: UserRole;
  pin: string; // Stored only in repository; never exposed to login/non-admin UI
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PublicStaffUser {
  id: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
}

export interface SessionUser {
  id: string;
  full_name: string;
  role: UserRole;
  logged_in_at: string;
}

// Price-free sanitized order view for KDS & Barista role
export interface KdsOrderItemModifier {
  id: string;
  modifier_name: string;
}

export interface KdsOrderItem {
  id: string;
  product_name: string;
  quantity: number;
  notes: string;
  modifiers: KdsOrderItemModifier[];
}

export interface KdsOrder {
  id: string;
  order_number: number;
  order_date: string;
  order_type: OrderType;
  table_number: string;
  status: Extract<OrderStatus, 'new' | 'preparing' | 'ready'>;
  notes: string;
  created_at: string;
  updated_at: string;
  items: KdsOrderItem[];
}

export interface StoreSettings {
  id: string;
  cafe_name: string;
  base_currency: 'YER';
  secondary_currency: 'USD';
  exchange_rate: number; // YER per 1 USD
  tax_rate: number; // percentage e.g. 5 for 5%
  printer_width: PrinterWidth;
  receipt_footer: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  sort_order: number;
  image_url?: string;
}

export interface Product {
  id: string;
  category_id: string;
  name: string;
  description?: string;
  price: number;
  is_available: boolean;
  sort_order: number;
  image_url?: string;
}

export interface ModifierGroup {
  id: string;
  name: string;
  is_required: boolean;
  max_select: number;
  sort_order: number;
}

export interface Modifier {
  id: string;
  group_id: string;
  name: string;
  price_delta: number;
  is_available: boolean;
  sort_order: number;
}

export interface ProductModifierGroup {
  product_id: string;
  modifier_group_id: string;
}

export interface Shift {
  id: string;
  opened_by: string;
  opened_by_user_id?: string;
  opening_cash: number;
  closing_cash_actual: number | null;
  closing_cash_expected: number | null;
  status: ShiftStatus;
  opened_at: string;
  closed_at: string | null;
  notes: string;
}

export interface CashMovement {
  id: string;
  shift_id: string;
  type: CashMovementType;
  amount: number;
  reason: string;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: number; // atomic daily sequential number
  order_date: string; // YYYY-MM-DD local cafe date
  shift_id: string;
  order_type: OrderType;
  table_number: string;
  status: OrderStatus;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
  currency: 'YER';
  exchange_rate: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string; // immutable snapshot
  unit_price: number; // immutable snapshot
  quantity: number;
  line_total: number;
  notes: string;
}

export interface OrderItemModifier {
  id: string;
  order_item_id: string;
  modifier_id: string;
  modifier_name: string; // immutable snapshot
  price_delta: number; // immutable snapshot
}

export interface Payment {
  id: string;
  order_id: string;
  method: PaymentMethod;
  amount: number; // net applied toward order total
  amount_tendered: number; // actual cash handed over (for cash)
  change_given: number;
  reference_code: string;
  created_at: string;
}

// Hydrated aggregate returned by repository read queries
export interface OrderItemDetail extends OrderItem {
  modifiers: OrderItemModifier[];
}

export interface OrderDetail extends Order {
  items: OrderItemDetail[];
  payments: Payment[];
}

export interface ModifierGroupWithOptions extends ModifierGroup {
  modifiers: Modifier[];
}

// Cart & Held Order local working state
export interface CartModifierSelection {
  modifier_id: string;
  group_id: string;
  modifier_name: string;
  price_delta: number;
}

export interface CartItem {
  cart_id: string;
  product_id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  notes: string;
  modifiers: CartModifierSelection[];
}

export interface HeldOrder {
  id: string;
  label: string;
  order_type: OrderType;
  table_number: string;
  discount_amount: number;
  notes: string;
  items: CartItem[];
  held_at: string;
}

// RPC Input Contracts
export interface CreatePosOrderItemInput {
  product_id: string;
  quantity: number;
  notes?: string;
  modifier_ids: string[];
}

export interface CreatePosOrderPaymentInput {
  method: PaymentMethod;
  amount: number;
  amount_tendered?: number;
  reference_code?: string;
}

export interface CreatePosOrderInput {
  shift_id: string;
  order_type: OrderType;
  table_number?: string;
  discount_amount?: number;
  notes?: string;
  items: CreatePosOrderItemInput[];
  payments: CreatePosOrderPaymentInput[];
}

export interface ShiftSummary {
  shift: Shift;
  orders_count: number;
  cancelled_orders_count: number;
  gross_sales: number;
  discounts_total: number;
  tax_total: number;
  net_sales: number;
  payment_totals: Record<PaymentMethod, number>;
  net_cash_from_orders: number;
  cash_in_total: number;
  cash_out_total: number;
  expected_drawer_cash: number;
  movements: CashMovement[];
}

export interface RepositoryState {
  store_settings: StoreSettings;
  categories: Category[];
  products: Product[];
  modifier_groups: ModifierGroup[];
  modifiers: Modifier[];
  product_modifier_groups: ProductModifierGroup[];
  shifts: Shift[];
  cash_movements: CashMovement[];
  orders: Order[];
  order_items: OrderItem[];
  order_item_modifiers: OrderItemModifier[];
  payments: Payment[];
  held_orders: HeldOrder[];
  users?: StaffUser[];
  demo_pins_modified?: boolean;
}

export type AppTab = 'pos' | 'kds' | 'shifts' | 'orders' | 'admin';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'مدير',
  cashier: 'كاشير',
  barista: 'باريستا',
};

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  dine_in: 'محلي',
  takeaway: 'سفري',
  delivery: 'توصيل',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'جديد',
  preparing: 'قيد التحضير',
  ready: 'جاهز',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'نقداً',
  transfer: 'تحويل بنكي',
  wallet: 'محفظة إلكترونية',
  card: 'بطاقة',
};

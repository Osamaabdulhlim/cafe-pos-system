import { useMemo, useState } from 'react';
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  PauseCircle,
  MessageSquare,
  X,
  Percent,
  Check,
  AlertCircle,
} from 'lucide-react';
import {
  CartItem,
  Category,
  HeldOrder,
  ModifierGroupWithOptions,
  ORDER_TYPE_LABELS,
  OrderType,
  Product,
  Shift,
  StoreSettings,
} from '../types/pos';
import { formatUsdFromYer, formatYer, generateId } from '../utils/format';
import { ProductImage } from './ProductImage';
import { ModifierModal } from './ModifierModal';
import { HeldOrdersDrawer } from './HeldOrdersDrawer';

interface PosScreenProps {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  getProductModifierGroups: (productId: string) => ModifierGroupWithOptions[];
  cart: CartItem[];
  onCartChange: (next: CartItem[]) => void;
  orderType: OrderType;
  onOrderTypeChange: (next: OrderType) => void;
  tableNumber: string;
  onTableNumberChange: (next: string) => void;
  discountAmount: number;
  onDiscountAmountChange: (next: number) => void;
  orderNotes: string;
  onOrderNotesChange: (next: string) => void;
  heldOrders: HeldOrder[];
  onHoldCurrentOrder: (label: string) => void;
  onRecallHeldOrder: (order: HeldOrder) => void;
  onDeleteHeldOrder: (id: string) => void;
  openShift: Shift | null;
  onOpenCheckout: () => void;
  onGoToShifts: () => void;
}

export function PosScreen({
  settings,
  categories,
  products,
  getProductModifierGroups,
  cart,
  onCartChange,
  orderType,
  onOrderTypeChange,
  tableNumber,
  onTableNumberChange,
  discountAmount,
  onDiscountAmountChange,
  orderNotes,
  onOrderNotesChange,
  heldOrders,
  onHoldCurrentOrder,
  onRecallHeldOrder,
  onDeleteHeldOrder,
  openShift,
  onOpenCheckout,
  onGoToShifts,
}: PosScreenProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [activeProductForMods, setActiveProductForMods] = useState<Product | null>(null);
  const [heldDrawerOpen, setHeldDrawerOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [holdPromptOpen, setHoldPromptOpen] = useState(false);
  const [holdLabel, setHoldLabel] = useState('');

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'all' && p.category_id !== selectedCategory) return false;
      if (q && !p.name.toLowerCase().includes(q) && !(p.description || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [products, selectedCategory, search]);

  const subtotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const modDelta = item.modifiers.reduce((ms, m) => ms + m.price_delta, 0);
        return sum + (item.unit_price + modDelta) * item.quantity;
      }, 0),
    [cart]
  );

  const clampedDiscount = Math.max(0, Math.min(subtotal, discountAmount));
  const taxable = Math.max(0, subtotal - clampedDiscount);
  const taxAmount = Math.round((taxable * settings.tax_rate) / 100);
  const total = taxable + taxAmount;
  const totalItemsCount = cart.reduce((s, it) => s + it.quantity, 0);

  const handleProductTap = (product: Product) => {
    if (!product.is_available) return;
    const modGroups = getProductModifierGroups(product.id);
    if (modGroups.length > 0) {
      setActiveProductForMods(product);
      return;
    }
    // Straight to cart if no modifiers
    const existingIdx = cart.findIndex(
      (it) => it.product_id === product.id && it.modifiers.length === 0 && !it.notes
    );
    if (existingIdx !== -1) {
      const next = [...cart];
      next[existingIdx] = { ...next[existingIdx], quantity: next[existingIdx].quantity + 1 };
      onCartChange(next);
    } else {
      onCartChange([
        ...cart,
        {
          cart_id: generateId('ci'),
          product_id: product.id,
          product_name: product.name,
          unit_price: product.price,
          quantity: 1,
          notes: '',
          modifiers: [],
        },
      ]);
    }
  };

  const handleAddWithModifiers = (payload: {
    modifiers: CartItem['modifiers'];
    quantity: number;
    notes: string;
  }) => {
    if (!activeProductForMods) return;
    const sortedModKey = payload.modifiers
      .map((m) => m.modifier_id)
      .sort()
      .join('|');
    const matchIdx = cart.findIndex((it) => {
      if (it.product_id !== activeProductForMods.id) return false;
      if (it.notes !== payload.notes) return false;
      const key = it.modifiers
        .map((m) => m.modifier_id)
        .sort()
        .join('|');
      return key === sortedModKey;
    });

    if (matchIdx !== -1) {
      const next = [...cart];
      next[matchIdx] = {
        ...next[matchIdx],
        quantity: next[matchIdx].quantity + payload.quantity,
      };
      onCartChange(next);
    } else {
      onCartChange([
        ...cart,
        {
          cart_id: generateId('ci'),
          product_id: activeProductForMods.id,
          product_name: activeProductForMods.name,
          unit_price: activeProductForMods.price,
          quantity: payload.quantity,
          notes: payload.notes,
          modifiers: payload.modifiers,
        },
      ]);
    }
    setActiveProductForMods(null);
  };

  const updateCartQty = (cartId: string, delta: number) => {
    const next = cart
      .map((it) => (it.cart_id === cartId ? { ...it, quantity: it.quantity + delta } : it))
      .filter((it) => it.quantity > 0);
    onCartChange(next);
  };

  const updateCartNote = (cartId: string, notes: string) => {
    onCartChange(cart.map((it) => (it.cart_id === cartId ? { ...it, notes } : it)));
  };

  const removeCartItem = (cartId: string) => {
    onCartChange(cart.filter((it) => it.cart_id !== cartId));
  };

  const submitHold = () => {
    const defaultLabel =
      tableNumber && orderType === 'dine_in'
        ? `طاولة ${tableNumber}`
        : `طلب معلق #${heldOrders.length + 1}`;
    onHoldCurrentOrder(holdLabel.trim() || defaultLabel);
    setHoldLabel('');
    setHoldPromptOpen(false);
    setMobileCartOpen(false);
  };

  const cartPanelContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#1B1613] border-r border-[#E7DFD3] dark:border-[#2E251F]">
      {/* Cart Header */}
      <div className="p-4 border-b border-[#EDE5DA] dark:border-[#2E251F] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
              الطلب الحالي
            </h2>
            {totalItemsCount > 0 && (
              <span className="text-xs font-bold text-[#9A5323] dark:text-[#DF915B] tabular-nums">
                ({totalItemsCount} أصناف)
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setHeldDrawerOpen(true)}
              className="relative min-h-[38px] px-3 rounded-xl bg-[#F4ECE1] dark:bg-[#28211C] text-[#4E3C2E] dark:text-[#E5D7C7] hover:bg-[#EAE0D2] dark:hover:bg-[#352C25] text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <PauseCircle className="w-4 h-4" />
              <span>المعلقة</span>
              {heldOrders.length > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#B86A35] text-white text-[10px] tabular-nums flex items-center justify-center">
                  {heldOrders.length}
                </span>
              )}
            </button>
            {mobileCartOpen && (
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                aria-label="إغلاق السلة"
                className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center text-[#6F6053] hover:bg-[#F3ECE2] dark:hover:bg-[#2C241E]"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Order Type Segmented Control */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F3ECE2] dark:bg-[#26201B]">
          {(['dine_in', 'takeaway', 'delivery'] as OrderType[]).map((type) => {
            const active = orderType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => onOrderTypeChange(type)}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  active
                    ? 'bg-white dark:bg-[#B86A35] text-[#211A15] dark:text-white shadow-xs'
                    : 'text-[#6A5A4C] dark:text-[#B4A698] hover:text-[#211A15] dark:hover:text-white'
                }`}
              >
                {ORDER_TYPE_LABELS[type]}
              </button>
            );
          })}
        </div>

        {/* Table number for dine-in */}
        {orderType === 'dine_in' && (
          <input
            type="text"
            value={tableNumber}
            onChange={(e) => onTableNumberChange(e.target.value)}
            placeholder="رقم الطاولة (مثال: 4)"
            aria-label="رقم الطاولة"
            className="w-full min-h-[40px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#E2D8C9] dark:border-[#382E26] text-sm font-semibold text-[#211A15] dark:text-[#F3ECE4] placeholder:text-[#9C8D7E] focus:outline-none focus:border-[#B86A35]"
          />
        )}
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {cart.length === 0 ? (
          <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-[#F4ECE1] dark:bg-[#26201B] text-[#B86A35] flex items-center justify-center mb-3">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-[#493C31] dark:text-[#DFD3C6]">
              السلة فارغة
            </p>
            <p className="text-xs text-[#8A7A6B] dark:text-[#9E9082] mt-1">
              اضغط على أي مشروب أو منتج لإضافته مباشرة.
            </p>
          </div>
        ) : (
          cart.map((item) => {
            const modDelta = item.modifiers.reduce((s, m) => s + m.price_delta, 0);
            const lineTotal = (item.unit_price + modDelta) * item.quantity;
            const isEditingNote = editingNoteId === item.cart_id;

            return (
              <div
                key={item.cart_id}
                className="p-3 rounded-xl bg-[#FAF8F4] dark:bg-[#241E1A] border border-[#EAE0D3] dark:border-[#332A23] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-bold text-[#211A15] dark:text-[#F3ECE4] leading-snug">
                      {item.product_name}
                    </h4>
                    {item.modifiers.length > 0 && (
                      <p className="text-[11px] text-[#7D6D5F] dark:text-[#B0A192] mt-0.5 leading-relaxed">
                        {item.modifiers.map((m) => m.modifier_name).join(' · ')}
                      </p>
                    )}
                    {item.notes && !isEditingNote && (
                      <p className="text-[11px] font-semibold text-[#9A5323] dark:text-[#DF915B] mt-0.5">
                        ملاحظة: {item.notes}
                      </p>
                    )}
                  </div>
                  <span className="text-sm font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4] shrink-0">
                    {formatYer(lineTotal)}
                  </span>
                </div>

                {isEditingNote && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={item.notes}
                      onChange={(e) => updateCartNote(item.cart_id, e.target.value)}
                      placeholder="ملاحظة للصنف..."
                      autoFocus
                      className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-white dark:bg-[#1B1613] border border-[#DFD5C7] dark:border-[#3A3028] text-xs text-[#211A15] dark:text-[#F3ECE4] focus:outline-none focus:border-[#B86A35]"
                    />
                    <button
                      type="button"
                      onClick={() => setEditingNoteId(null)}
                      aria-label="حفظ الملاحظة"
                      className="w-8 h-8 rounded-lg bg-[#2A1F18] dark:bg-[#B86A35] text-white flex items-center justify-center shrink-0"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.cart_id, -1)}
                      aria-label="إنقاص الكمية"
                      className="w-8 h-8 rounded-lg bg-white dark:bg-[#1B1613] border border-[#DFD5C7] dark:border-[#3A3028] flex items-center justify-center text-[#3D3026] dark:text-[#E9DFD4] hover:border-[#B86A35] transition-colors"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-7 text-center text-sm font-extrabold tabular-nums text-[#211A15] dark:text-[#F3ECE4]">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.cart_id, 1)}
                      aria-label="زيادة الكمية"
                      className="w-8 h-8 rounded-lg bg-white dark:bg-[#1B1613] border border-[#DFD5C7] dark:border-[#3A3028] flex items-center justify-center text-[#3D3026] dark:text-[#E9DFD4] hover:border-[#B86A35] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingNoteId(isEditingNote ? null : item.cart_id)
                      }
                      aria-label="إضافة ملاحظة"
                      className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                        item.notes || isEditingNote
                          ? 'text-[#9A5323] dark:text-[#DF915B] bg-[#EFE3D5] dark:bg-[#35281F]'
                          : 'text-[#7A6A5C] hover:bg-[#EFE6DA] dark:hover:bg-[#312822]'
                      }`}
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCartItem(item.cart_id)}
                      aria-label="إزالة الصنف"
                      className="w-8 h-8 rounded-lg text-[#7A6A5C] hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Totals & Actions */}
      <div className="p-4 border-t border-[#EDE5DA] dark:border-[#2E251F] bg-[#FAF8F4] dark:bg-[#171310] space-y-3">
        {/* Discount + Order Note */}
        {cart.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            <div className="relative">
              <Percent className="w-3.5 h-3.5 text-[#8A7A6B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="number"
                min={0}
                max={subtotal}
                value={discountAmount > 0 ? discountAmount : ''}
                onChange={(e) =>
                  onDiscountAmountChange(Math.max(0, Number(e.target.value) || 0))
                }
                placeholder="خصم (ر.ي)"
                aria-label="خصم على الطلب بالريال"
                className="w-full min-h-[38px] pr-8 pl-2.5 rounded-xl bg-white dark:bg-[#231D19] border border-[#E2D8C9] dark:border-[#362C25] text-xs font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4] focus:outline-none focus:border-[#B86A35]"
              />
            </div>
            <input
              type="text"
              value={orderNotes}
              onChange={(e) => onOrderNotesChange(e.target.value)}
              placeholder="ملاحظة عامة..."
              aria-label="ملاحظة عامة على الطلب"
              className="w-full min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#231D19] border border-[#E2D8C9] dark:border-[#362C25] text-xs text-[#211A15] dark:text-[#F3ECE4] focus:outline-none focus:border-[#B86A35]"
            />
          </div>
        )}

        <div className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between text-[#6A5A4C] dark:text-[#B4A698]">
            <span>المجموع الفرعي</span>
            <span className="font-mono tabular-nums">{formatYer(subtotal)}</span>
          </div>
          {clampedDiscount > 0 && (
            <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
              <span>الخصم</span>
              <span className="font-mono tabular-nums">-{formatYer(clampedDiscount)}</span>
            </div>
          )}
          {settings.tax_rate > 0 && (
            <div className="flex items-center justify-between text-[#6A5A4C] dark:text-[#B4A698]">
              <span>الضريبة ({settings.tax_rate}%)</span>
              <span className="font-mono tabular-nums">{formatYer(taxAmount)}</span>
            </div>
          )}
          <div className="pt-2 border-t border-[#E6DDD0] dark:border-[#312822] flex items-baseline justify-between">
            <span className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
              الإجمالي
            </span>
            <div className="text-left">
              <p className="text-xl font-extrabold font-mono tabular-nums text-[#9A5323] dark:text-[#DF915B]">
                {formatYer(total)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-[#827366] dark:text-[#9E9082]">
                ≈ {formatUsdFromYer(total, settings.exchange_rate)}
              </p>
            </div>
          </div>
        </div>

        {/* Hold inline prompt */}
        {holdPromptOpen && (
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={holdLabel}
              onChange={(e) => setHoldLabel(e.target.value)}
              placeholder="اسم للتعريف (مثال: طاولة 4)"
              autoFocus
              className="flex-1 min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#231D19] border border-[#B86A35] text-xs text-[#211A15] dark:text-[#F3ECE4]"
            />
            <button
              type="button"
              onClick={submitHold}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#2A1F18] dark:bg-[#B86A35] text-white text-xs font-bold whitespace-nowrap"
            >
              حفظ
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => setHoldPromptOpen((v) => !v)}
            className="min-h-[50px] px-3.5 rounded-xl border border-[#DFD5C7] dark:border-[#3A3028] bg-white dark:bg-[#241E1A] text-[#493B2F] dark:text-[#E7DDD2] hover:bg-[#F3ECE2] dark:hover:bg-[#312822] disabled:opacity-40 text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <PauseCircle className="w-4 h-4" />
            <span>تعليق</span>
          </button>
          <button
            type="button"
            disabled={cart.length === 0}
            onClick={() => {
              setMobileCartOpen(false);
              onOpenCheckout();
            }}
            className="flex-1 min-h-[50px] px-5 rounded-xl bg-[#9A5323] hover:bg-[#82441B] dark:bg-[#B86A35] dark:hover:bg-[#C97942] disabled:opacity-40 disabled:cursor-not-allowed text-white text-base font-extrabold transition-colors active:scale-[0.99]"
          >
            الدفع وإصدار الفاتورة
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-[calc(100vh-4rem)] flex overflow-hidden">
      {/* Main Menu Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Shift closed reminder strip */}
        {!openShift && (
          <div className="mx-3 sm:mx-5 mt-3 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>الوردية مغلقة — يرجى فتح وردية لإتمام المبيعات.</span>
            </div>
            <button
              type="button"
              onClick={onGoToShifts}
              className="min-h-[34px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold whitespace-nowrap shrink-0"
            >
              فتح وردية
            </button>
          </div>
        )}

        {/* Search + Category Bar */}
        <div className="p-3 sm:p-5 pb-3 space-y-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8C7B6C] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث عن مشروب أو صنف..."
                aria-label="البحث في القائمة"
                className="w-full min-h-[46px] pr-10 pl-4 rounded-xl bg-white dark:bg-[#1E1916] border border-[#E4DACB] dark:border-[#332A23] text-sm text-[#211A15] dark:text-[#F3ECE4] placeholder:text-[#9A8B7C] focus:outline-none focus:border-[#B86A35]"
              />
            </div>

            <button
              type="button"
              onClick={() => setHeldDrawerOpen(true)}
              className="lg:hidden relative min-h-[46px] px-3.5 rounded-xl bg-white dark:bg-[#1E1916] border border-[#E4DACB] dark:border-[#332A23] text-[#3C3026] dark:text-[#E7DDD2] flex items-center gap-1.5 text-xs font-bold shrink-0"
            >
              <PauseCircle className="w-4 h-4" />
              {heldOrders.length > 0 && (
                <span className="tabular-nums">{heldOrders.length}</span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[40px] px-4 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-[#2A1F18] text-white dark:bg-[#B86A35]'
                  : 'bg-white dark:bg-[#1E1916] border border-[#E5DACB] dark:border-[#332A23] text-[#5B4C3F] dark:text-[#C5B7A9] hover:border-[#B86A35]'
              }`}
            >
              الكل ({products.length})
            </button>
            {categories.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[40px] px-4 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-[#2A1F18] text-white dark:bg-[#B86A35]'
                      : 'bg-white dark:bg-[#1E1916] border border-[#E5DACB] dark:border-[#332A23] text-[#5B4C3F] dark:text-[#C5B7A9] hover:border-[#B86A35]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-5 pb-36 lg:pb-6">
          {filteredProducts.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-base font-bold text-[#4A3D32] dark:text-[#DDD1C4]">
                لا توجد أصناف مطابقة للبحث
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedCategory('all');
                }}
                className="mt-3 min-h-[42px] px-5 rounded-xl bg-[#2A1F18] dark:bg-[#B86A35] text-white text-sm font-bold"
              >
                عرض جميع الأصناف
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {filteredProducts.map((product) => {
                const modCount = getProductModifierGroups(product.id).length;
                const qtyInCart = cart
                  .filter((it) => it.product_id === product.id)
                  .reduce((s, it) => s + it.quantity, 0);

                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={!product.is_available}
                    onClick={() => handleProductTap(product)}
                    className={`group relative text-right rounded-2xl bg-white dark:bg-[#1E1916] border overflow-hidden flex flex-col transition-all duration-150 ${
                      !product.is_available
                        ? 'border-[#E7DFD3] dark:border-[#2E251F] opacity-60 cursor-not-allowed'
                        : qtyInCart > 0
                          ? 'border-[#B86A35] ring-1 ring-[#B86A35]/40 active:scale-[0.98]'
                          : 'border-[#E7DFD3] dark:border-[#2E251F] hover:border-[#B86A35]/70 active:scale-[0.98]'
                    }`}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFE8DE] dark:bg-[#26201B]">
                      <ProductImage
                        src={product.image_url}
                        alt={product.name}
                        className={`w-full h-full transition-transform duration-200 ${
                          product.is_available ? 'group-hover:scale-[1.03]' : 'grayscale'
                        }`}
                      />
                      {!product.is_available && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <span className="px-3 py-1 rounded-lg bg-red-600 text-white text-xs font-extrabold">
                            نفد من المخزون
                          </span>
                        </div>
                      )}
                      {qtyInCart > 0 && product.is_available && (
                        <span className="absolute top-2 left-2 min-w-[26px] h-[26px] px-1.5 rounded-full bg-[#2A1F18] dark:bg-[#B86A35] text-white text-xs font-extrabold tabular-nums flex items-center justify-center shadow-md">
                          {qtyInCart}
                        </span>
                      )}
                    </div>

                    <div className="p-3 flex-1 flex flex-col justify-between gap-2 w-full">
                      <div>
                        <h3 className="text-sm sm:text-[15px] font-bold text-[#211A15] dark:text-[#F3ECE4] leading-snug line-clamp-2">
                          {product.name}
                        </h3>
                        {modCount > 0 && product.is_available && (
                          <p className="text-[11px] text-[#8A7A6B] dark:text-[#9E9082] mt-0.5">
                            خيارات متعددة
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold font-mono tabular-nums text-[#9A5323] dark:text-[#DF915B]">
                          {formatYer(product.price)}
                        </span>
                        {product.is_available && (
                          <span className="w-7 h-7 rounded-lg bg-[#F4ECE1] dark:bg-[#2B231E] text-[#4E3B2D] dark:text-[#E5D7C7] group-hover:bg-[#9A5323] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                            <Plus className="w-4 h-4" />
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Desktop Side Cart */}
      <aside className="hidden lg:block w-[360px] xl:w-[400px] shrink-0 h-full">
        {cartPanelContent}
      </aside>

      {/* Mobile Floating Cart Bar (above bottom nav) */}
      {cart.length > 0 && !mobileCartOpen && (
        <div className="lg:hidden fixed bottom-[72px] inset-x-3 z-20 no-print">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full min-h-[52px] px-4 rounded-2xl bg-[#2A1F18] dark:bg-[#B86A35] text-white shadow-xl flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-2.5">
              <span className="min-w-[26px] h-[26px] px-1.5 rounded-lg bg-white/20 text-xs font-extrabold tabular-nums flex items-center justify-center">
                {totalItemsCount}
              </span>
              <span className="text-sm font-bold">عرض الطلب الحالي</span>
            </div>
            <span className="text-base font-extrabold font-mono tabular-nums">
              {formatYer(total)}
            </span>
          </button>
        </div>
      )}

      {/* Mobile Cart Sheet */}
      {mobileCartOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex flex-col justify-end no-print"
          onClick={() => setMobileCartOpen(false)}
        >
          <div
            className="h-[88vh] rounded-t-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {cartPanelContent}
          </div>
        </div>
      )}

      {/* Modifier Modal */}
      {activeProductForMods && (
        <ModifierModal
          product={activeProductForMods}
          groups={getProductModifierGroups(activeProductForMods.id)}
          onClose={() => setActiveProductForMods(null)}
          onConfirm={handleAddWithModifiers}
        />
      )}

      {/* Held Orders Drawer */}
      <HeldOrdersDrawer
        open={heldDrawerOpen}
        heldOrders={heldOrders}
        onClose={() => setHeldDrawerOpen(false)}
        onRecall={(h) => {
          onRecallHeldOrder(h);
          setHeldDrawerOpen(false);
        }}
        onDelete={onDeleteHeldOrder}
      />
    </div>
  );
}

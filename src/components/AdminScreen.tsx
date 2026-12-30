import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  UtensilsCrossed,
  SlidersHorizontal,
  Users,
  Download,
  Upload,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  Save,
  X,
} from 'lucide-react';
import {
  Category,
  Modifier,
  ModifierGroupWithOptions,
  ORDER_TYPE_LABELS,
  OrderDetail,
  OrderType,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  PrinterWidth,
  Product,
  StaffUser,
  StoreSettings,
  UserRole,
} from '../types/pos';
import { formatUsdFromYer, formatYer, getLocalDateKey } from '../utils/format';
import { downloadCsv } from '../utils/export';
import {
  IMG_CROISSANT,
  IMG_ESPRESSO,
  IMG_ICED,
  IMG_LATTE,
  IMG_MATCHA,
  IMG_POUROVER,
} from '../services/seedData';
import { ProductImage } from './ProductImage';
import { ConfirmDialog } from './ConfirmDialog';
import { StaffManagementTab } from './StaffManagementTab';

interface AdminScreenProps {
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  modifierGroups: ModifierGroupWithOptions[];
  getProductModifierGroupIds: (productId: string) => string[];
  orders: OrderDetail[];
  onSaveSettings: (patch: Partial<StoreSettings>) => void;
  onToggleAvailability: (productId: string) => void;
  onUpsertCategory: (input: { id?: string; name: string; image_url?: string }) => void;
  onDeleteCategory: (id: string) => void;
  onUpsertProduct: (input: {
    id?: string;
    category_id: string;
    name: string;
    description?: string;
    price: number;
    is_available: boolean;
    image_url?: string;
    modifier_group_ids: string[];
  }) => void;
  onDeleteProduct: (id: string) => void;
  onUpsertModifierGroup: (input: {
    id?: string;
    name: string;
    is_required: boolean;
    max_select: number;
  }) => void;
  onDeleteModifierGroup: (id: string) => void;
  onUpsertModifier: (input: {
    id?: string;
    group_id: string;
    name: string;
    price_delta: number;
    is_available: boolean;
  }) => void;
  onDeleteModifier: (id: string) => void;
  staffUsers: StaffUser[];
  currentUserId: string;
  onUpsertUser: (input: {
    id?: string;
    full_name: string;
    role: UserRole;
    pin?: string;
    is_active: boolean;
  }) => boolean;
  onDeleteUser: (userId: string) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonRaw: string) => void;
  onResetDemoData: () => void;
}

type AdminTab = 'reports' | 'menu' | 'staff' | 'settings';
type ReportRange = 'today' | '7d' | 'all';

const PRESET_IMAGES = [
  { label: 'إسبريسو', url: IMG_ESPRESSO },
  { label: 'لاتيه', url: IMG_LATTE },
  { label: 'بارد', url: IMG_ICED },
  { label: 'مقطرة', url: IMG_POUROVER },
  { label: 'ماتشا', url: IMG_MATCHA },
  { label: 'مخبوزات', url: IMG_CROISSANT },
];

export function AdminScreen({
  settings,
  categories,
  products,
  modifierGroups,
  getProductModifierGroupIds,
  orders,
  onSaveSettings,
  onToggleAvailability,
  onUpsertCategory,
  onDeleteCategory,
  onUpsertProduct,
  onDeleteProduct,
  onUpsertModifierGroup,
  onDeleteModifierGroup,
  onUpsertModifier,
  onDeleteModifier,
  staffUsers,
  currentUserId,
  onUpsertUser,
  onDeleteUser,
  onExportBackup,
  onImportBackup,
  onResetDemoData,
}: AdminScreenProps) {
  const [tab, setTab] = useState<AdminTab>('reports');
  const [range, setRange] = useState<ReportRange>('all');
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  // Settings draft
  const [draftSettings, setDraftSettings] = useState(settings);
  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  // Menu form states
  const [newCategoryName, setNewCategoryName] = useState('');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<{
    id?: string;
    name: string;
    description: string;
    category_id: string;
    price: string;
    is_available: boolean;
    image_url: string;
    modifier_group_ids: string[];
  } | null>(null);

  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupRequired, setNewGroupRequired] = useState(false);
  const [newGroupMax, setNewGroupMax] = useState('1');
  const [newModDraft, setNewModDraft] = useState<Record<string, { name: string; price: string }>>({});

  const [confirmReset, setConfirmReset] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'product' | 'category' | 'group' | 'modifier';
    id: string;
    label: string;
  } | null>(null);

  // ===== Reports Computation =====
  const reportData = useMemo(() => {
    const todayKey = getLocalDateKey();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).getTime();

    const activeOrders = orders.filter((o) => {
      if (o.status === 'cancelled') return false;
      if (range === 'today') return o.order_date === todayKey;
      if (range === '7d') return new Date(o.created_at).getTime() >= sevenDaysAgo;
      return true;
    });

    const totalRevenue = activeOrders.reduce((s, o) => s + o.total, 0);
    const totalOrders = activeOrders.length;
    const avgTicket = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const totalDiscount = activeOrders.reduce((s, o) => s + o.discount_amount, 0);
    const totalTax = activeOrders.reduce((s, o) => s + o.tax_amount, 0);

    const paymentBreakdown: Record<PaymentMethod, number> = {
      cash: 0,
      transfer: 0,
      wallet: 0,
      card: 0,
    };
    const typeBreakdown: Record<OrderType, { count: number; total: number }> = {
      dine_in: { count: 0, total: 0 },
      takeaway: { count: 0, total: 0 },
      delivery: { count: 0, total: 0 },
    };
    const productStats = new Map<string, { name: string; qty: number; revenue: number }>();

    for (const o of activeOrders) {
      typeBreakdown[o.order_type].count += 1;
      typeBreakdown[o.order_type].total += o.total;
      for (const p of o.payments) {
        paymentBreakdown[p.method] += p.amount;
      }
      for (const it of o.items) {
        const cur = productStats.get(it.product_id) ?? {
          name: it.product_name,
          qty: 0,
          revenue: 0,
        };
        cur.qty += it.quantity;
        cur.revenue += it.line_total;
        productStats.set(it.product_id, cur);
      }
    }

    const topProducts = Array.from(productStats.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    return {
      activeOrders,
      totalRevenue,
      totalOrders,
      avgTicket,
      totalDiscount,
      totalTax,
      paymentBreakdown,
      typeBreakdown,
      topProducts,
    };
  }, [orders, range]);

  const handleExportCsv = () => {
    downloadCsv(
      `cafe-pos-orders-${getLocalDateKey()}.csv`,
      ['رقم الطلب', 'التاريخ', 'النوع', 'الحالة', 'الفرعي', 'الخصم', 'الضريبة', 'الإجمالي (YER)', 'طرق الدفع'],
      reportData.activeOrders.map((o) => [
        o.order_number,
        o.order_date,
        ORDER_TYPE_LABELS[o.order_type],
        o.status,
        o.subtotal,
        o.discount_amount,
        o.tax_amount,
        o.total,
        o.payments.map((p) => `${PAYMENT_METHOD_LABELS[p.method]} (${p.amount})`).join(' + '),
      ])
    );
  };

  const openNewProduct = () => {
    const firstCat = categories[0];
    setEditingProduct({
      name: '',
      description: '',
      category_id: firstCat?.id ?? '',
      price: '1500',
      is_available: true,
      image_url: firstCat?.image_url ?? IMG_LATTE,
      modifier_group_ids: [],
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct({
      id: p.id,
      name: p.name,
      description: p.description ?? '',
      category_id: p.category_id,
      price: String(p.price),
      is_available: p.is_available,
      image_url: p.image_url ?? IMG_LATTE,
      modifier_group_ids: getProductModifierGroupIds(p.id),
    });
    setProductModalOpen(true);
  };

  const saveProductModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    onUpsertProduct({
      id: editingProduct.id,
      name: editingProduct.name,
      description: editingProduct.description,
      category_id: editingProduct.category_id,
      price: Number(editingProduct.price) || 0,
      is_available: editingProduct.is_available,
      image_url: editingProduct.image_url,
      modifier_group_ids: editingProduct.modifier_group_ids,
    });
    setProductModalOpen(false);
    setEditingProduct(null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
            الإدارة والتقارير
          </h1>
          <p className="text-xs sm:text-sm text-[#7A6A5C] dark:text-[#ABA094] mt-0.5">
            تحليلات المبيعات، إدارة القائمة والإضافات، وإعدادات المتجر والطباعة
          </p>
        </div>

        <div className="flex items-center p-1 rounded-xl bg-white dark:bg-[#1E1916] border border-[#E5DACB] dark:border-[#332A23] overflow-x-auto no-scrollbar">
          {(
            [
              ['reports', 'التقارير', BarChart3],
              ['menu', 'إدارة القائمة', UtensilsCrossed],
              ['staff', 'الموظفين والصلاحيات', Users],
              ['settings', 'الإعدادات', SlidersHorizontal],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                if (key === 'settings') setDraftSettings(settings);
              }}
              className={`min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                tab === key
                  ? 'bg-[#2A1F18] dark:bg-[#B86A35] text-white'
                  : 'text-[#6A5A4C] dark:text-[#B4A698] hover:text-[#211A15] dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ===== TAB 1: REPORTS ===== */}
      {tab === 'reports' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center p-1 rounded-xl bg-white dark:bg-[#1E1916] border border-[#E5DACB] dark:border-[#332A23]">
              {(
                [
                  ['today', 'اليوم'],
                  ['7d', 'آخر 7 أيام'],
                  ['all', 'الكل'],
                ] as [ReportRange, string][]
              ).map(([r, label]) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`min-h-[38px] px-4 rounded-lg text-xs font-bold transition-colors ${
                    range === r
                      ? 'bg-[#2A1F18] dark:bg-[#B86A35] text-white'
                      : 'text-[#6A5A4C] dark:text-[#B4A698]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[42px] px-4 rounded-xl border border-[#DFD5C7] dark:border-[#3A3028] bg-white dark:bg-[#1E1916] text-sm font-bold text-[#3C3026] dark:text-[#E7DDD2] hover:bg-[#F3ECE2] flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              تصدير CSV
            </button>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F]">
              <p className="text-xs font-semibold text-[#7A6A5C] dark:text-[#ABA094]">إجمالي المبيعات</p>
              <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#9A5323] dark:text-[#DF915B] mt-1">
                {formatYer(reportData.totalRevenue)}
              </p>
              <p className="text-xs font-mono tabular-nums text-[#8A7A6B] mt-1">
                ≈ {formatUsdFromYer(reportData.totalRevenue, settings.exchange_rate)}
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F]">
              <p className="text-xs font-semibold text-[#7A6A5C] dark:text-[#ABA094]">عدد الطلبات</p>
              <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4] mt-1">
                {reportData.totalOrders}
              </p>
              <p className="text-xs text-[#8A7A6B] mt-1">الطلبات غير الملغاة</p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F]">
              <p className="text-xs font-semibold text-[#7A6A5C] dark:text-[#ABA094]">متوسط الفاتورة</p>
              <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4] mt-1">
                {formatYer(reportData.avgTicket)}
              </p>
              <p className="text-xs font-mono tabular-nums text-[#8A7A6B] mt-1">
                ≈ {formatUsdFromYer(reportData.avgTicket, settings.exchange_rate)}
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F]">
              <p className="text-xs font-semibold text-[#7A6A5C] dark:text-[#ABA094]">الضريبة / الخصومات</p>
              <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4] mt-1">
                {formatYer(reportData.totalTax)}
              </p>
              <p className="text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                خصم: {formatYer(reportData.totalDiscount)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top Products */}
            <div className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] p-5 space-y-4">
              <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
                الأصناف الأكثر مبيعاً
              </h2>
              {reportData.topProducts.length === 0 ? (
                <p className="text-sm text-[#8A7A6B] py-8 text-center">لا توجد مبيعات في هذه الفترة.</p>
              ) : (
                <div className="space-y-3.5">
                  {reportData.topProducts.map((tp) => {
                    const maxRev = reportData.topProducts[0]?.revenue || 1;
                    const pct = Math.max(6, Math.round((tp.revenue / maxRev) * 100));
                    return (
                      <div key={tp.name} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-bold text-[#211A15] dark:text-[#F3ECE4]">
                            {tp.name}{' '}
                            <span className="text-xs font-normal text-[#8A7A6B] tabular-nums">
                              ({tp.qty} قطعة)
                            </span>
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[#9A5323] dark:text-[#DF915B]">
                            {formatYer(tp.revenue)}
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-[#F3ECE2] dark:bg-[#2C241E] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#B86A35] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Payment & Order Type Breakdown */}
            <div className="space-y-5">
              <div className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] p-5">
                <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4] mb-3">
                  توزيع طرق الدفع
                </h2>
                <div className="space-y-2.5">
                  {(['cash', 'transfer', 'wallet', 'card'] as PaymentMethod[]).map((m) => {
                    const amount = reportData.paymentBreakdown[m];
                    const share =
                      reportData.totalRevenue > 0
                        ? Math.round((amount / reportData.totalRevenue) * 100)
                        : 0;
                    return (
                      <div key={m} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-[#5A4B3E] dark:text-[#C5B7A9]">
                            {PAYMENT_METHOD_LABELS[m]} · {share}%
                          </span>
                          <span className="font-mono font-bold tabular-nums">
                            {formatYer(amount)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#F3ECE2] dark:bg-[#2C241E] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2A1F18] dark:bg-[#CF824B]"
                            style={{ width: `${share}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] p-5">
                <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4] mb-3">
                  حسب نوع الطلب
                </h2>
                <div className="grid grid-cols-3 gap-3">
                  {(['dine_in', 'takeaway', 'delivery'] as OrderType[]).map((t) => (
                    <div
                      key={t}
                      className="p-3 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] text-center"
                    >
                      <p className="text-xs font-semibold text-[#7A6A5C] dark:text-[#ABA094]">
                        {ORDER_TYPE_LABELS[t]}
                      </p>
                      <p className="text-lg font-extrabold font-mono tabular-nums mt-0.5">
                        {reportData.typeBreakdown[t].count}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#9A5323] dark:text-[#DF915B]">
                        {formatYer(reportData.typeBreakdown[t].total)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB 2: MENU MANAGEMENT ===== */}
      {tab === 'menu' && (
        <div className="space-y-6">
          {/* Categories Management */}
          <section className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] p-5 space-y-4">
            <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
              الأقسام ({categories.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#E5DACB] dark:border-[#362C25] text-sm font-bold"
                >
                  <span>{cat.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({ kind: 'category', id: cat.id, label: cat.name })
                    }
                    aria-label={`حذف قسم ${cat.name}`}
                    className="text-[#8A7A6B] hover:text-red-600 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCategoryName.trim()) return;
                onUpsertCategory({ name: newCategoryName.trim(), image_url: IMG_LATTE });
                setNewCategoryName('');
              }}
              className="flex flex-wrap gap-2 max-w-md"
            >
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="اسم قسم جديد..."
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm"
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-xl bg-[#2A1F18] dark:bg-[#B86A35] text-white text-sm font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                إضافة قسم
              </button>
            </form>
          </section>

          {/* Products Table */}
          <section className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] overflow-hidden">
            <div className="p-5 border-b border-[#EFE7DC] dark:border-[#2E251F] flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
                المنتجات ({products.length})
              </h2>
              <button
                type="button"
                onClick={openNewProduct}
                className="min-h-[42px] px-4 rounded-xl bg-[#9A5323] hover:bg-[#82441B] dark:bg-[#B86A35] dark:hover:bg-[#C97942] text-white text-sm font-extrabold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                منتج جديد
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm min-w-[700px]">
                <thead className="bg-[#FAF8F4] dark:bg-[#26201B] text-[#6A5A4C] dark:text-[#B4A698] text-xs font-bold border-b border-[#EFE7DC] dark:border-[#2E251F]">
                  <tr>
                    <th className="px-4 py-3">المنتج</th>
                    <th className="px-4 py-3">القسم</th>
                    <th className="px-4 py-3">السعر</th>
                    <th className="px-4 py-3">الإضافات</th>
                    <th className="px-4 py-3">التوفر</th>
                    <th className="px-4 py-3 text-left">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#2E251F]">
                  {products.map((p) => {
                    const cat = categories.find((c) => c.id === p.category_id);
                    const mgCount = getProductModifierGroupIds(p.id).length;
                    return (
                      <tr key={p.id} className="hover:bg-[#FAF8F4] dark:hover:bg-[#251F1B]">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-3">
                            <ProductImage
                              src={p.image_url}
                              alt={p.name}
                              className="w-11 h-11 rounded-lg shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-bold text-[#211A15] dark:text-[#F3ECE4]">{p.name}</p>
                              {p.description && (
                                <p className="text-[11px] text-[#8A7A6B] truncate max-w-[220px]">
                                  {p.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-[#5E4E41] dark:text-[#C5B7A9]">
                          {cat?.name ?? '-'}
                        </td>
                        <td className="px-4 py-2.5 font-mono font-bold tabular-nums text-[#9A5323] dark:text-[#DF915B]">
                          {formatYer(p.price)}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-[#7A6A5C] tabular-nums">
                          {mgCount > 0 ? `${mgCount} مجموعات` : 'بدون إضافات'}
                        </td>
                        <td className="px-4 py-2.5">
                          <button
                            type="button"
                            onClick={() => onToggleAvailability(p.id)}
                            className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors ${
                              p.is_available
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50'
                                : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800/50'
                            }`}
                          >
                            {p.is_available ? 'متوفر' : 'نفد'}
                          </button>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditProduct(p)}
                              aria-label="تعديل المنتج"
                              className="w-9 h-9 rounded-lg bg-[#F4ECE1] dark:bg-[#2C241E] text-[#4E3C2E] dark:text-[#E5D7C7] hover:bg-[#EAE0D2] flex items-center justify-center"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({ kind: 'product', id: p.id, label: p.name })
                              }
                              aria-label="حذف المنتج"
                              className="w-9 h-9 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Modifier Groups & Options */}
          <section className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] p-5 space-y-5">
            <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
              مجموعات الإضافات والخيارات ({modifierGroups.length})
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {modifierGroups.map((group) => {
                const draft = newModDraft[group.id] ?? { name: '', price: '0' };
                return (
                  <div
                    key={group.id}
                    className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#E5DACB] dark:border-[#362C25] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-[#211A15] dark:text-[#F3ECE4]">
                          {group.name}
                        </h3>
                        <p className="text-xs text-[#7A6A5C] dark:text-[#ABA094]">
                          {group.is_required ? 'إجباري' : 'اختياري'} · أقصى عدد: {group.max_select}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({ kind: 'group', id: group.id, label: group.name })
                        }
                        aria-label="حذف المجموعة"
                        className="text-red-600 dark:text-red-400 p-1.5 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {group.modifiers.map((mod: Modifier) => (
                        <div
                          key={mod.id}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#1E1916] text-xs"
                        >
                          <span className="font-semibold">{mod.name}</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono tabular-nums text-[#9A5323] dark:text-[#DF915B]">
                              {mod.price_delta > 0 ? `+${mod.price_delta}` : mod.price_delta} ر.ي
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeleteModifier(mod.id)}
                              aria-label="حذف الخيار"
                              className="text-[#8A7A6B] hover:text-red-600"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) =>
                          setNewModDraft((prev) => ({
                            ...prev,
                            [group.id]: { ...draft, name: e.target.value },
                          }))
                        }
                        placeholder="اسم خيار جديد"
                        className="flex-1 min-h-[36px] px-2.5 rounded-lg bg-white dark:bg-[#1E1916] border border-[#DFD5C7] dark:border-[#3A3028] text-xs"
                      />
                      <input
                        type="number"
                        value={draft.price}
                        onChange={(e) =>
                          setNewModDraft((prev) => ({
                            ...prev,
                            [group.id]: { ...draft, price: e.target.value },
                          }))
                        }
                        placeholder="فرق السعر"
                        className="w-20 min-h-[36px] px-2 rounded-lg bg-white dark:bg-[#1E1916] border border-[#DFD5C7] dark:border-[#3A3028] text-xs font-mono tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!draft.name.trim()) return;
                          onUpsertModifier({
                            group_id: group.id,
                            name: draft.name.trim(),
                            price_delta: Number(draft.price) || 0,
                            is_available: true,
                          });
                          setNewModDraft((prev) => ({
                            ...prev,
                            [group.id]: { name: '', price: '0' },
                          }));
                        }}
                        className="min-h-[36px] px-3 rounded-lg bg-[#2A1F18] dark:bg-[#B86A35] text-white text-xs font-bold"
                      >
                        إضافة
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add new modifier group */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newGroupName.trim()) return;
                onUpsertModifierGroup({
                  name: newGroupName.trim(),
                  is_required: newGroupRequired,
                  max_select: Number(newGroupMax) || 1,
                });
                setNewGroupName('');
                setNewGroupRequired(false);
                setNewGroupMax('1');
              }}
              className="pt-4 border-t border-[#EFE7DC] dark:border-[#2E251F] flex flex-wrap items-center gap-3"
            >
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="اسم مجموعة إضافات جديدة..."
                className="flex-1 min-w-[200px] min-h-[42px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm"
              />
              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={newGroupRequired}
                  onChange={(e) => setNewGroupRequired(e.target.checked)}
                  className="w-4 h-4 accent-[#B86A35]"
                />
                اختيار إجباري
              </label>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-[#6A5A4C] dark:text-[#B4A698]">الأقصى:</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={newGroupMax}
                  onChange={(e) => setNewGroupMax(e.target.value)}
                  className="w-16 min-h-[42px] px-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-mono tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-xl bg-[#2A1F18] dark:bg-[#B86A35] text-white text-sm font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                إضافة مجموعة
              </button>
            </form>
          </section>
        </div>
      )}

      {/* ===== TAB 3: STAFF & PERMISSIONS ===== */}
      {tab === 'staff' && (
        <StaffManagementTab
          users={staffUsers}
          currentUserId={currentUserId}
          onUpsertUser={onUpsertUser}
          onDeleteUser={onDeleteUser}
        />
      )}

      {/* ===== TAB 4: SETTINGS ===== */}
      {tab === 'settings' && (
        <div className="max-w-2xl space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveSettings(draftSettings);
            }}
            className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] p-6 space-y-4"
          >
            <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
              إعدادات المتجر والطباعة
            </h2>

            <div>
              <label className="block text-sm font-bold mb-1.5">اسم الكافية (يظهر في الفواتير)</label>
              <input
                type="text"
                required
                value={draftSettings.cafe_name}
                onChange={(e) => setDraftSettings({ ...draftSettings, cafe_name: e.target.value })}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold mb-1.5">سعر الصرف (ر.ي مقابل 1 USD)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={draftSettings.exchange_rate}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      exchange_rate: Number(e.target.value) || 1,
                    })
                  }
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-mono font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-sm font-bold mb-1.5">نسبة الضريبة (%)</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={draftSettings.tax_rate}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, tax_rate: Number(e.target.value) || 0 })
                  }
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-mono font-bold tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold mb-1.5">مقاس الطابعة الحرارية الافتراضي</label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F3ECE2] dark:bg-[#26201B]">
                {(['80mm', '58mm'] as PrinterWidth[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setDraftSettings({ ...draftSettings, printer_width: w })}
                    className={`min-h-[42px] rounded-lg text-sm font-mono font-bold transition-colors ${
                      draftSettings.printer_width === w
                        ? 'bg-white dark:bg-[#B86A35] text-[#211A15] dark:text-white shadow-xs'
                        : 'text-[#6A5A4C] dark:text-[#B4A698]'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold mb-1.5">تذييل الفاتورة</label>
              <textarea
                rows={3}
                value={draftSettings.receipt_footer}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, receipt_footer: e.target.value })
                }
                className="w-full p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm resize-none"
              />
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-[#9A5323] hover:bg-[#82441B] dark:bg-[#B86A35] dark:hover:bg-[#C97942] text-white text-sm font-extrabold flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              حفظ الإعدادات
            </button>
          </form>

          <div className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] p-5 space-y-4">
            <div>
              <h3 className="text-sm font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
                النسخ الاحتياطي والاستعادة (JSON)
              </h3>
              <p className="text-xs text-[#7A6A5C] dark:text-[#ABA094] mt-0.5">
                صدّر نسخة احتياطية كاملة من القائمة، الطلبات، الورديات، وحسابات الموظفين، أو استعدها لاحقاً.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onExportBackup}
                className="min-h-[42px] px-4 rounded-xl bg-[#2A1F18] hover:bg-[#3A2C22] dark:bg-[#B86A35] dark:hover:bg-[#C97942] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                تصدير نسخة احتياطية (JSON)
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      onImportBackup(reader.result);
                    }
                  };
                  reader.readAsText(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="min-h-[42px] px-4 rounded-xl border border-[#DFD5C7] dark:border-[#3A3028] bg-[#FAF8F4] dark:bg-[#26201B] text-[#3C3026] dark:text-[#E7DDD2] hover:bg-[#F3ECE2] dark:hover:bg-[#312822] text-xs font-bold flex items-center gap-1.5"
              >
                <Upload className="w-4 h-4" />
                استيراد نسخة احتياطية
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
                إعادة تعيين البيانات التجريبية
              </h3>
              <p className="text-xs text-[#7A6A5C] dark:text-[#ABA094] mt-0.5">
                يستعيد القائمة، الطلبات، والورديات الافتراضية المخزنة محلياً مع الإبقاء على حسابات الموظفين.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[42px] px-4 rounded-xl border border-red-200 dark:border-red-800/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              إعادة التعيين
            </button>
          </div>
        </div>
      )}

      {/* Product Edit/Create Modal */}
      {productModalOpen && editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs no-print"
          onClick={() => setProductModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={saveProductModal}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E5DDD1] dark:border-[#332A23] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EDE5DA] dark:border-[#2E251F]">
              <h3 className="text-lg font-extrabold">
                {editingProduct.id ? 'تعديل المنتج' : 'إضافة منتج جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6F6053] hover:bg-[#F3ECE2] dark:hover:bg-[#2C241E]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1">اسم المنتج</label>
                <input
                  type="text"
                  required
                  value={editingProduct.name}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-bold mb-1">القسم</label>
                  <select
                    value={editingProduct.category_id}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, category_id: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold mb-1">السعر (ر.ي)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editingProduct.price}
                    onChange={(e) => setEditingProduct({ ...editingProduct, price: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-mono font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">وصف مختصر (اختياري)</label>
                <input
                  type="text"
                  value={editingProduct.description}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-bold mb-2">صورة العرض</label>
                <div className="grid grid-cols-6 gap-2">
                  {PRESET_IMAGES.map((img) => {
                    const selected = editingProduct.image_url === img.url;
                    return (
                      <button
                        key={img.url}
                        type="button"
                        onClick={() => setEditingProduct({ ...editingProduct, image_url: img.url })}
                        className={`rounded-xl overflow-hidden border-2 transition-all ${
                          selected ? 'border-[#B86A35] scale-[1.03]' : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        <ProductImage src={img.url} alt={img.label} className="w-full aspect-square" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold mb-2">مجموعات الإضافات المرتبطة</label>
                <div className="flex flex-wrap gap-2">
                  {modifierGroups.map((g) => {
                    const active = editingProduct.modifier_group_ids.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? editingProduct.modifier_group_ids.filter((id) => id !== g.id)
                            : [...editingProduct.modifier_group_ids, g.id];
                          setEditingProduct({ ...editingProduct, modifier_group_ids: next });
                        }}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border transition-colors ${
                          active
                            ? 'bg-[#2A1F18] dark:bg-[#B86A35] border-[#2A1F18] dark:border-[#B86A35] text-white'
                            : 'bg-[#FAF8F4] dark:bg-[#26201B] border-[#E3D9CA] dark:border-[#382E26]'
                        }`}
                      >
                        {g.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingProduct.is_available}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, is_available: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#B86A35]"
                />
                متوفر للبيع حالياً
              </label>
            </div>

            <div className="p-4 border-t border-[#EDE5DA] dark:border-[#2E251F] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="min-h-[44px] px-5 rounded-xl border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-6 rounded-xl bg-[#9A5323] dark:bg-[#B86A35] text-white text-sm font-extrabold"
              >
                حفظ المنتج
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={confirmReset}
        title="إعادة تعيين البيانات التجريبية"
        description="سيؤدي هذا الإجراء إلى مسح التغييرات المحلية واستعادة البيانات التجريبية الافتراضية."
        confirmLabel="نعم، إعادة التعيين"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          onResetDemoData();
          setDraftSettings(settings);
          setConfirmReset(false);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`حذف "${deleteTarget?.label ?? ''}"`}
        description="هل أنت متأكد من الحذف؟ لا يمكن التراجع عن هذا الإجراء."
        confirmLabel="حذف"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            if (deleteTarget.kind === 'product') onDeleteProduct(deleteTarget.id);
            if (deleteTarget.kind === 'category') onDeleteCategory(deleteTarget.id);
            if (deleteTarget.kind === 'group') onDeleteModifierGroup(deleteTarget.id);
            if (deleteTarget.kind === 'modifier') onDeleteModifier(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}

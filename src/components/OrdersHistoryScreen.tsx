import { useMemo, useState } from 'react';
import {
  Search,
  Printer,
  Coffee,
  XCircle,
  Eye,
  X,
} from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  OrderDetail,
  OrderStatus,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  UserRole,
} from '../types/pos';
import { formatDateTime, formatUsdFromYer, formatYer, getLocalDateKey } from '../utils/format';
import { ConfirmDialog } from './ConfirmDialog';

interface OrdersHistoryScreenProps {
  orders: OrderDetail[];
  role: UserRole;
  onPrintReceipt: (order: OrderDetail) => void;
  onPrintBarista: (order: OrderDetail) => void;
  onCancelOrder: (orderId: string) => void;
}

export function OrdersHistoryScreen({
  orders,
  role,
  onPrintReceipt,
  onPrintBarista,
  onCancelOrder,
}: OrdersHistoryScreenProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | string>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderDetail | null>(null);

  const todayKey = getLocalDateKey();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (paymentFilter !== 'all' && !o.payments.some((p) => p.method === paymentFilter)) {
        return false;
      }
      if (dateFilter === 'today' && o.order_date !== todayKey) return false;
      if (dateFilter !== 'all' && dateFilter !== 'today' && o.order_date !== dateFilter) {
        return false;
      }
      if (q) {
        const hay = `#${o.order_number} ${o.order_number} طاولة ${o.table_number} ${o.notes} ${o.items
          .map((i) => i.product_name)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter, paymentFilter, dateFilter, todayKey]);

  const selectedOrder = selectedOrderId ? orders.find((o) => o.id === selectedOrderId) ?? null : null;

  const statusTextColor = (status: OrderStatus) => {
    switch (status) {
      case 'completed':
        return 'text-emerald-700 dark:text-emerald-400';
      case 'ready':
        return 'text-teal-700 dark:text-teal-400';
      case 'preparing':
        return 'text-amber-700 dark:text-amber-400';
      case 'new':
        return 'text-sky-700 dark:text-sky-400';
      case 'cancelled':
        return 'text-red-600 dark:text-red-400';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
          سجل الطلبات
        </h1>
        <p className="text-xs sm:text-sm text-[#7A6A5C] dark:text-[#ABA094] mt-0.5 tabular-nums">
          إجمالي النتائج: {filtered.length} طلب
        </p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8C7B6C] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الطلب، الطاولة، ملاحظة..."
            className="w-full min-h-[44px] pr-10 pl-3 rounded-xl bg-white dark:bg-[#1E1916] border border-[#E5DACB] dark:border-[#332A23] text-sm text-[#211A15] dark:text-[#F3ECE4]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderStatus)}
          aria-label="تصفية حسب الحالة"
          className="min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#1E1916] border border-[#E5DACB] dark:border-[#332A23] text-sm font-semibold text-[#211A15] dark:text-[#F3ECE4]"
        >
          <option value="all">جميع الحالات</option>
          {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABELS[s]}
            </option>
          ))}
        </select>

        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentMethod)}
          aria-label="تصفية حسب طريقة الدفع"
          className="min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#1E1916] border border-[#E5DACB] dark:border-[#332A23] text-sm font-semibold text-[#211A15] dark:text-[#F3ECE4]"
        >
          <option value="all">جميع طرق الدفع</option>
          {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
            <option key={m} value={m}>
              {PAYMENT_METHOD_LABELS[m]}
            </option>
          ))}
        </select>

        <select
          value={dateFilter === 'all' || dateFilter === 'today' ? dateFilter : 'custom'}
          onChange={(e) => {
            if (e.target.value === 'all' || e.target.value === 'today') {
              setDateFilter(e.target.value);
            }
          }}
          aria-label="تصفية حسب التاريخ"
          className="min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-[#1E1916] border border-[#E5DACB] dark:border-[#332A23] text-sm font-semibold text-[#211A15] dark:text-[#F3ECE4]"
        >
          <option value="all">كل التواريخ</option>
          <option value="today">طلبات اليوم فقط</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="py-16 text-center px-6">
            <p className="text-base font-bold text-[#4A3D32] dark:text-[#DDD1C4]">
              لا توجد طلبات مطابقة
            </p>
            <p className="text-sm text-[#8A7A6B] mt-1">
              جرّب تغيير معايير البحث أو التصفية.
            </p>
          </div>
        ) : (
          <table className="w-full text-right text-sm min-w-[780px]">
            <thead className="bg-[#FAF8F4] dark:bg-[#26201B] text-[#6A5A4C] dark:text-[#B4A698] text-xs font-bold border-b border-[#EFE7DC] dark:border-[#2E251F]">
              <tr>
                <th className="px-4 py-3">رقم الطلب</th>
                <th className="px-4 py-3">التاريخ والوقت</th>
                <th className="px-4 py-3">النوع</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-4 py-3">طريقة الدفع</th>
                <th className="px-4 py-3">الإجمالي</th>
                <th className="px-4 py-3 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#2E251F]">
              {filtered.map((order) => (
                <tr
                  key={order.id}
                  className="hover:bg-[#FAF8F4] dark:hover:bg-[#251F1B] transition-colors"
                >
                  <td className="px-4 py-3 font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4]">
                    #{order.order_number}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#7A6A5C] dark:text-[#ABA094] tabular-nums">
                    {formatDateTime(order.created_at)}
                  </td>
                  <td className="px-4 py-3 text-[#4B3D32] dark:text-[#DFD3C6]">
                    {ORDER_TYPE_LABELS[order.order_type]}
                    {order.table_number ? ` · طاولة ${order.table_number}` : ''}
                  </td>
                  <td className={`px-4 py-3 font-bold ${statusTextColor(order.status)}`}>
                    {ORDER_STATUS_LABELS[order.status]}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#5E4E41] dark:text-[#C5B7A9]">
                    {order.payments.map((p) => PAYMENT_METHOD_LABELS[p.method]).join(' + ')}
                  </td>
                  <td className="px-4 py-3 font-mono font-extrabold tabular-nums text-[#9A5323] dark:text-[#DF915B]">
                    {formatYer(order.total)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(order.id)}
                        aria-label="عرض التفاصيل"
                        className="w-9 h-9 rounded-lg bg-[#F4ECE1] dark:bg-[#2C241E] text-[#4E3C2E] dark:text-[#E5D7C7] hover:bg-[#EAE0D2] flex items-center justify-center"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrintReceipt(order)}
                        aria-label="طباعة فاتورة الزبون"
                        className="w-9 h-9 rounded-lg bg-[#F4ECE1] dark:bg-[#2C241E] text-[#4E3C2E] dark:text-[#E5D7C7] hover:bg-[#EAE0D2] flex items-center justify-center"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrintBarista(order)}
                        aria-label="طباعة تذكرة الباريستا"
                        className="w-9 h-9 rounded-lg bg-[#F4ECE1] dark:bg-[#2C241E] text-[#4E3C2E] dark:text-[#E5D7C7] hover:bg-[#EAE0D2] flex items-center justify-center"
                      >
                        <Coffee className="w-4 h-4" />
                      </button>
                      {role !== 'barista' && order.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(order)}
                          aria-label="إلغاء الطلب"
                          className="w-9 h-9 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs no-print"
          onClick={() => setSelectedOrderId(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E5DDD1] dark:border-[#332A23] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EDE5DA] dark:border-[#2E251F]">
              <div>
                <h3 className="text-lg font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
                  تفاصيل الطلب #{selectedOrder.order_number}
                </h3>
                <p className="text-xs text-[#7B6C5F] dark:text-[#A99B8E] tabular-nums">
                  {formatDateTime(selectedOrder.created_at)} · {ORDER_TYPE_LABELS[selectedOrder.order_type]}
                  {selectedOrder.table_number ? ` · طاولة ${selectedOrder.table_number}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6F6053] hover:bg-[#F3ECE2] dark:hover:bg-[#2C241E]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="space-y-2.5">
                {selectedOrder.items.map((it) => (
                  <div
                    key={it.id}
                    className="p-3 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#EAE0D3] dark:border-[#332A23]"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-bold text-sm text-[#211A15] dark:text-[#F3ECE4]">
                        {it.quantity}× {it.product_name}
                      </span>
                      <span className="font-mono font-bold text-sm tabular-nums text-[#211A15] dark:text-[#F3ECE4]">
                        {formatYer(it.line_total)}
                      </span>
                    </div>
                    {it.modifiers.length > 0 && (
                      <p className="text-xs text-[#7D6D5F] dark:text-[#B0A192] mt-1">
                        {it.modifiers
                          .map((m) =>
                            m.price_delta !== 0
                              ? `${m.modifier_name} (${m.price_delta > 0 ? `+${m.price_delta}` : m.price_delta})`
                              : m.modifier_name
                          )
                          .join(' · ')}
                      </p>
                    )}
                    {it.notes && (
                      <p className="text-xs font-semibold text-[#9A5323] dark:text-[#DF915B] mt-1">
                        ملاحظة: {it.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#7A6A5C]">المجموع الفرعي</span>
                  <span className="font-mono tabular-nums">{formatYer(selectedOrder.subtotal)}</span>
                </div>
                {selectedOrder.discount_amount > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>الخصم</span>
                    <span className="font-mono tabular-nums">-{formatYer(selectedOrder.discount_amount)}</span>
                  </div>
                )}
                {selectedOrder.tax_amount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#7A6A5C]">الضريبة</span>
                    <span className="font-mono tabular-nums">{formatYer(selectedOrder.tax_amount)}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-[#E4DACB] dark:border-[#362C25] flex justify-between font-extrabold text-base">
                  <span>الإجمالي</span>
                  <div className="text-left">
                    <p className="font-mono tabular-nums text-[#9A5323] dark:text-[#DF915B]">
                      {formatYer(selectedOrder.total)}
                    </p>
                    <p className="text-[11px] font-mono text-[#8A7A6B]">
                      ≈ {formatUsdFromYer(selectedOrder.total, selectedOrder.exchange_rate)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-sm">
                <p className="font-bold text-[#211A15] dark:text-[#F3ECE4]">المدفوعات:</p>
                {selectedOrder.payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between py-2 px-3 rounded-lg bg-[#FAF8F4] dark:bg-[#26201B] text-xs"
                  >
                    <span className="font-semibold">
                      {PAYMENT_METHOD_LABELS[p.method]}
                      {p.reference_code ? ` · ${p.reference_code}` : ''}
                    </span>
                    <span className="font-mono font-bold tabular-nums">
                      {formatYer(p.amount)}
                      {p.change_given > 0 ? ` (باقي ${formatYer(p.change_given)})` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 border-t border-[#EDE5DA] dark:border-[#2E251F] flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedOrderId(null);
                  onPrintReceipt(selectedOrder);
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#2A1F18] dark:bg-[#B86A35] text-white text-sm font-bold flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" />
                فاتورة الزبون
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedOrderId(null);
                  onPrintBarista(selectedOrder);
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-bold text-[#3C3026] dark:text-[#E7DDD2] flex items-center justify-center gap-2"
              >
                <Coffee className="w-4 h-4" />
                تذكرة الباريستا
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={`إلغاء الطلب #${cancelTarget?.order_number ?? ''}`}
        description="هل أنت متأكد من إلغاء هذا الطلب؟ لن يدخل ضمن إجمالي مبيعات الوردية والتقارير بعد الإلغاء."
        confirmLabel="نعم، إلغاء الطلب"
        danger
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          if (cancelTarget) {
            onCancelOrder(cancelTarget.id);
          }
          setCancelTarget(null);
        }}
      />
    </div>
  );
}

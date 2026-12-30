import { X, RotateCcw, Trash2, Clock } from 'lucide-react';
import { HeldOrder, ORDER_TYPE_LABELS } from '../types/pos';
import { formatTime, formatYer } from '../utils/format';

interface HeldOrdersDrawerProps {
  open: boolean;
  heldOrders: HeldOrder[];
  onClose: () => void;
  onRecall: (order: HeldOrder) => void;
  onDelete: (id: string) => void;
}

export function HeldOrdersDrawer({
  open,
  heldOrders,
  onClose,
  onRecall,
  onDelete,
}: HeldOrdersDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/50 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="الطلبات المعلقة"
    >
      <div
        className="w-full sm:max-w-lg max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E5DDD1] dark:border-[#332A23] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EDE5DA] dark:border-[#2E251F]">
          <div>
            <h3 className="text-lg font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
              الطلبات المعلقة
            </h3>
            <p className="text-xs text-[#7B6C5F] dark:text-[#A99B8E] tabular-nums">
              {heldOrders.length} طلب قيد الانتظار
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#6F6053] hover:bg-[#F3ECE2] dark:hover:bg-[#2C241E] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {heldOrders.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-base font-bold text-[#4A3D32] dark:text-[#DDD1C4] mb-1">
                لا توجد طلبات معلقة حالياً
              </p>
              <p className="text-sm text-[#847568] dark:text-[#9E9082]">
                يمكنك تعليق أي سلة لاستكمالها لاحقاً دون خسارة الأصناف.
              </p>
            </div>
          ) : (
            heldOrders.map((h) => {
              const itemsCount = h.items.reduce((s, it) => s + it.quantity, 0);
              const approxTotal = h.items.reduce((s, it) => {
                const modSum = it.modifiers.reduce((ms, m) => ms + m.price_delta, 0);
                return s + (it.unit_price + modSum) * it.quantity;
              }, 0);

              return (
                <div
                  key={h.id}
                  className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#E5DACB] dark:border-[#362C25] flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-base font-bold text-[#211A15] dark:text-[#F3ECE4] truncate">
                        {h.label}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#7B6C5F] dark:text-[#A99B8E] mt-0.5">
                        <span>{ORDER_TYPE_LABELS[h.order_type]}</span>
                        {h.table_number && (
                          <>
                            <span>·</span>
                            <span>طاولة {h.table_number}</span>
                          </>
                        )}
                        <span>·</span>
                        <span>{itemsCount} أصناف</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          {formatTime(h.held_at)}
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-extrabold font-mono tabular-nums text-[#9A5323] dark:text-[#DF915B] shrink-0">
                      {formatYer(Math.max(0, approxTotal - h.discount_amount))}
                    </span>
                  </div>

                  <div className="text-xs text-[#645548] dark:text-[#B9AA9B] leading-relaxed">
                    {h.items.map((it) => `${it.quantity}× ${it.product_name}`).join('، ')}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRecall(h)}
                      className="flex-1 min-h-[42px] px-4 rounded-xl bg-[#2A1F18] hover:bg-[#3A2C22] dark:bg-[#B86A35] dark:hover:bg-[#C97942] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                      استعادة الطلب
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(h.id)}
                      aria-label="حذف الطلب المعلق"
                      className="w-11 min-h-[42px] rounded-xl border border-[#DFD5C7] dark:border-[#3A3028] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

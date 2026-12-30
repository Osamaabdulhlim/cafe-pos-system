import { useEffect, useMemo, useState } from 'react';
import {
  X,
  Banknote,
  Building2,
  Smartphone,
  CreditCard,
  Plus,
  Trash2,
  AlertCircle,
  KeyRound,
  CheckCircle2,
} from 'lucide-react';
import {
  CreatePosOrderPaymentInput,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  Shift,
} from '../types/pos';
import { formatUsdFromYer, formatYer, generateId } from '../utils/format';

interface CheckoutModalProps {
  open: boolean;
  total: number;
  exchangeRate: number;
  openShift: Shift | null;
  onQuickOpenShift: (openingCash: number) => void;
  onClose: () => void;
  onComplete: (payments: CreatePosOrderPaymentInput[]) => void;
}

interface PaymentLineDraft {
  id: string;
  method: PaymentMethod;
  amount: string;
  tendered: string;
  reference_code: string;
}

const METHOD_OPTIONS: { id: PaymentMethod; icon: typeof Banknote }[] = [
  { id: 'cash', icon: Banknote },
  { id: 'transfer', icon: Building2 },
  { id: 'wallet', icon: Smartphone },
  { id: 'card', icon: CreditCard },
];

const QUICK_CASH = [1000, 2000, 5000, 10000, 20000];

export function CheckoutModal({
  open,
  total,
  exchangeRate,
  openShift,
  onQuickOpenShift,
  onClose,
  onComplete,
}: CheckoutModalProps) {
  const [splitMode, setSplitMode] = useState(false);
  const [lines, setLines] = useState<PaymentLineDraft[]>([]);
  const [quickCashInput, setQuickCashInput] = useState('50000');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setSplitMode(false);
      setError('');
      setLines([
        {
          id: generateId('pl'),
          method: 'cash',
          amount: String(Math.round(total)),
          tendered: String(Math.round(total)),
          reference_code: '',
        },
      ]);
    }
  }, [open, total]);

  const parsedLines = useMemo(
    () =>
      lines.map((l) => {
        const amount = Math.max(0, Math.round(Number(l.amount) || 0));
        const tendered =
          l.method === 'cash'
            ? Math.max(0, Math.round(Number(l.tendered) || 0))
            : amount;
        const change = l.method === 'cash' ? Math.max(0, tendered - amount) : 0;
        return { ...l, numAmount: amount, numTendered: tendered, change };
      }),
    [lines]
  );

  const sumAllocated = parsedLines.reduce((s, l) => s + l.numAmount, 0);
  const remaining = Math.round(total) - sumAllocated;
  const totalChange = parsedLines.reduce((s, l) => s + l.change, 0);
  const hasShortCash = parsedLines.some((l) => l.method === 'cash' && l.numTendered < l.numAmount);

  if (!open) return null;

  const updateLine = (id: string, patch: Partial<PaymentLineDraft>) => {
    setError('');
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const next = { ...l, ...patch };
        if (patch.method && patch.method !== 'cash') {
          next.tendered = next.amount;
        }
        return next;
      })
    );
  };

  const handleToggleSplit = (enabled: boolean) => {
    setError('');
    setSplitMode(enabled);
    if (!enabled) {
      const firstMethod = lines[0]?.method ?? 'cash';
      setLines([
        {
          id: generateId('pl'),
          method: firstMethod,
          amount: String(Math.round(total)),
          tendered: String(Math.round(total)),
          reference_code: lines[0]?.reference_code ?? '',
        },
      ]);
    } else if (lines.length === 1) {
      const half = Math.floor(total / 2);
      const rest = Math.round(total) - half;
      setLines([
        { ...lines[0], amount: String(half), tendered: String(half) },
        {
          id: generateId('pl'),
          method: 'transfer',
          amount: String(rest),
          tendered: String(rest),
          reference_code: '',
        },
      ]);
    }
  };

  const handleAddLine = () => {
    const rest = Math.max(0, remaining);
    setLines((prev) => [
      ...prev,
      {
        id: generateId('pl'),
        method: 'wallet',
        amount: String(rest),
        tendered: String(rest),
        reference_code: '',
      },
    ]);
  };

  const handleRemoveLine = (id: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  };

  const handleSubmit = () => {
    if (!openShift) {
      setError('يجب فتح وردية أولاً لإتمام الدفع');
      return;
    }
    if (Math.abs(remaining) > 1) {
      setError(
        remaining > 0
          ? `المتبقي من الفاتورة: ${formatYer(remaining)}`
          : `المبلغ المدخل يزيد عن الإجمالي بمقدار ${formatYer(Math.abs(remaining))}`
      );
      return;
    }
    if (hasShortCash) {
      setError('المبلغ المستلم نقداً أقل من قيمة الدفعة النقدية');
      return;
    }
    const payload: CreatePosOrderPaymentInput[] = parsedLines
      .filter((l) => l.numAmount > 0)
      .map((l) => ({
        method: l.method,
        amount: l.numAmount,
        amount_tendered: l.method === 'cash' ? l.numTendered : l.numAmount,
        reference_code: l.reference_code.trim(),
      }));
    if (payload.length === 0) {
      setError('أدخل دفعة واحدة على الأقل');
      return;
    }
    onComplete(payload);
  };

  const firstCashLine = parsedLines[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="إتمام الدفع"
    >
      <div
        className="w-full sm:max-w-xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E5DDD1] dark:border-[#332A23] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EDE5DA] dark:border-[#2E251F]">
          <div>
            <h3 className="text-lg font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
              إتمام الدفع
            </h3>
            <p className="text-xs text-[#7B6C5F] dark:text-[#A99B8E] tabular-nums">
              المطلوب: {formatYer(total)} · ≈ {formatUsdFromYer(total, exchangeRate)}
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Open Shift Guardrail */}
          {!openShift && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                    لا توجد وردية مفتوحة حالياً
                  </p>
                  <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                    يجب فتح وردية قبل تسجيل أي فاتورة. افتح وردية الآن بضغطة واحدة:
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={quickCashInput}
                  onChange={(e) => setQuickCashInput(e.target.value)}
                  placeholder="العهدة الافتتاحية"
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-white dark:bg-[#1E1916] border border-amber-300 dark:border-amber-700 text-sm font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4]"
                />
                <button
                  type="button"
                  onClick={() => onQuickOpenShift(Number(quickCashInput) || 0)}
                  className="min-h-[42px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <KeyRound className="w-4 h-4" />
                  فتح وردية الآن
                </button>
              </div>
            </div>
          )}

          {/* Total Highlight */}
          <div className="p-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#E5DACB] dark:border-[#362C25] flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#7A6B5E] dark:text-[#A99B8E]">
                الإجمالي المستحق
              </p>
              <p className="text-2xl font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4] mt-0.5">
                {formatYer(total)}
              </p>
            </div>
            <div className="text-left">
              <p className="text-xs font-semibold text-[#7A6B5E] dark:text-[#A99B8E]">
                المعادل التقريبي
              </p>
              <p className="text-lg font-bold font-mono tabular-nums text-[#9A5323] dark:text-[#DF915B] mt-0.5">
                {formatUsdFromYer(total, exchangeRate)}
              </p>
            </div>
          </div>

          {/* Single vs Split toggle */}
          <div className="flex items-center p-1 rounded-xl bg-[#F3ECE2] dark:bg-[#26201B] border border-[#E5DACB] dark:border-[#362C25]">
            <button
              type="button"
              onClick={() => handleToggleSplit(false)}
              className={`flex-1 min-h-[40px] rounded-lg text-sm font-bold transition-colors ${
                !splitMode
                  ? 'bg-white dark:bg-[#B86A35] text-[#211A15] dark:text-white shadow-xs'
                  : 'text-[#6A5A4C] dark:text-[#B4A698]'
              }`}
            >
              طريقة دفع واحدة
            </button>
            <button
              type="button"
              onClick={() => handleToggleSplit(true)}
              className={`flex-1 min-h-[40px] rounded-lg text-sm font-bold transition-colors ${
                splitMode
                  ? 'bg-white dark:bg-[#B86A35] text-[#211A15] dark:text-white shadow-xs'
                  : 'text-[#6A5A4C] dark:text-[#B4A698]'
              }`}
            >
              دفع مقسّم (Split)
            </button>
          </div>

          {/* Single Payment UI */}
          {!splitMode && firstCashLine && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {METHOD_OPTIONS.map(({ id, icon: Icon }) => {
                  const active = firstCashLine.method === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        updateLine(firstCashLine.id, {
                          method: id,
                          amount: String(Math.round(total)),
                          tendered: String(Math.round(total)),
                        })
                      }
                      className={`min-h-[60px] px-2 rounded-xl border flex flex-col items-center justify-center gap-1.5 text-xs font-bold transition-colors ${
                        active
                          ? 'bg-[#2A1F18] dark:bg-[#B86A35] border-[#2A1F18] dark:border-[#B86A35] text-white'
                          : 'bg-[#FAF8F4] dark:bg-[#26201B] border-[#E3D9CA] dark:border-[#382E26] text-[#3B2F25] dark:text-[#E5DACB] hover:border-[#B86A35]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      <span>{PAYMENT_METHOD_LABELS[id]}</span>
                    </button>
                  );
                })}
              </div>

              {firstCashLine.method === 'cash' ? (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="cash-tendered-input"
                      className="block text-sm font-bold text-[#211A15] dark:text-[#F3ECE4] mb-1.5"
                    >
                      المبلغ المستلم نقداً (ر.ي)
                    </label>
                    <input
                      id="cash-tendered-input"
                      type="number"
                      min={0}
                      value={firstCashLine.tendered}
                      onChange={(e) =>
                        updateLine(firstCashLine.id, {
                          amount: String(Math.round(total)),
                          tendered: e.target.value,
                        })
                      }
                      className="w-full min-h-[52px] px-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-xl font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4] focus:outline-none focus:border-[#B86A35]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateLine(firstCashLine.id, {
                          amount: String(Math.round(total)),
                          tendered: String(Math.round(total)),
                        })
                      }
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#EFE6DA] dark:bg-[#312822] text-[#2B2119] dark:text-[#F3ECE4] text-xs font-bold hover:bg-[#E4D7C6] dark:hover:bg-[#3D322A] transition-colors"
                    >
                      المطابق ({Math.round(total).toLocaleString('en-US')})
                    </button>
                    {QUICK_CASH.map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() =>
                          updateLine(firstCashLine.id, {
                            amount: String(Math.round(total)),
                            tendered: String(val),
                          })
                        }
                        className="min-h-[40px] px-3.5 rounded-xl border border-[#DFD5C7] dark:border-[#3A3028] bg-white dark:bg-[#26201B] text-[#3C3026] dark:text-[#E9DFD4] text-xs font-bold font-mono tabular-nums hover:border-[#B86A35] transition-colors"
                      >
                        {val.toLocaleString('en-US')}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="single-ref-code"
                    className="block text-sm font-bold text-[#211A15] dark:text-[#F3ECE4] mb-1.5"
                  >
                    رقم الحوالة / المرجع (اختياري)
                  </label>
                  <input
                    id="single-ref-code"
                    type="text"
                    value={firstCashLine.reference_code}
                    onChange={(e) =>
                      updateLine(firstCashLine.id, { reference_code: e.target.value })
                    }
                    placeholder="مثال: KUR-88421 أو آخر 4 أرقام"
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-mono text-[#211A15] dark:text-[#F3ECE4] focus:outline-none focus:border-[#B86A35]"
                  />
                </div>
              )}
            </div>
          )}

          {/* Split Payment UI */}
          {splitMode && (
            <div className="space-y-3">
              {parsedLines.map((line, idx) => (
                <div
                  key={line.id}
                  className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#E5DACB] dark:border-[#362C25] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#7A6B5E] dark:text-[#A99B8E]">
                      دفعة {idx + 1}
                    </span>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveLine(line.id)}
                        aria-label="حذف الدفعة"
                        className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={line.method}
                      onChange={(e) =>
                        updateLine(line.id, { method: e.target.value as PaymentMethod })
                      }
                      aria-label="طريقة الدفع"
                      className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#1E1916] border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-bold text-[#211A15] dark:text-[#F3ECE4]"
                    >
                      {METHOD_OPTIONS.map(({ id }) => (
                        <option key={id} value={id}>
                          {PAYMENT_METHOD_LABELS[id]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={line.amount}
                      onChange={(e) =>
                        updateLine(line.id, {
                          amount: e.target.value,
                          tendered: line.method === 'cash' ? e.target.value : e.target.value,
                        })
                      }
                      placeholder="المبلغ"
                      aria-label="مبلغ الدفعة"
                      className="min-h-[44px] px-3 rounded-xl bg-white dark:bg-[#1E1916] border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-mono font-bold tabular-nums text-[#211A15] dark:text-[#F3ECE4]"
                    />
                  </div>

                  {line.method === 'cash' ? (
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-[#7A6B5E] dark:text-[#A99B8E] whitespace-nowrap">
                        المستلم نقداً:
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={line.tendered}
                        onChange={(e) => updateLine(line.id, { tendered: e.target.value })}
                        className="flex-1 min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#1E1916] border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4]"
                      />
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={line.reference_code}
                      onChange={(e) => updateLine(line.id, { reference_code: e.target.value })}
                      placeholder="رقم المرجع / الحوالة (اختياري)"
                      className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#1E1916] border border-[#DFD5C7] dark:border-[#3A3028] text-xs font-mono text-[#211A15] dark:text-[#F3ECE4]"
                    />
                  )}
                </div>
              ))}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="min-h-[42px] px-4 rounded-xl border border-dashed border-[#C7B8A6] dark:border-[#4A3D33] text-sm font-bold text-[#6E492D] dark:text-[#DF915B] hover:bg-[#FAF6F0] dark:hover:bg-[#2A221D] flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  إضافة دفعة أخرى
                </button>
                <div
                  className={`text-sm font-bold tabular-nums ${
                    Math.abs(remaining) <= 1
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {Math.abs(remaining) <= 1
                    ? 'المبلغ مكتمل'
                    : remaining > 0
                      ? `متبقي: ${formatYer(remaining)}`
                      : `زيادة: ${formatYer(Math.abs(remaining))}`}
                </div>
              </div>
            </div>
          )}

          {/* Change Summary */}
          {totalChange > 0 && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between">
              <span className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                الباقي للعميل (الفكة)
              </span>
              <span className="text-xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {formatYer(totalChange)}
              </span>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800/60 text-sm font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="p-4 sm:p-5 border-t border-[#EDE5DA] dark:border-[#2E251F] bg-[#FAF8F4] dark:bg-[#191512]">
          <button
            type="button"
            disabled={!openShift}
            onClick={handleSubmit}
            className="w-full min-h-[52px] px-6 rounded-xl bg-[#9A5323] hover:bg-[#82441B] dark:bg-[#B86A35] dark:hover:bg-[#C97942] disabled:opacity-45 disabled:cursor-not-allowed text-white text-base font-extrabold flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>تأكيد الدفع وإصدار الفاتورة</span>
          </button>
        </div>
      </div>
    </div>
  );
}

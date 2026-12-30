import { useEffect, useState } from 'react';
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Lock,
  KeyRound,
  Printer,
  History,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  CashMovementType,
  PAYMENT_METHOD_LABELS,
  Shift,
  ShiftSummary,
  StoreSettings,
} from '../types/pos';
import { formatDateTime, formatUsdFromYer, formatYer } from '../utils/format';

interface ShiftsScreenProps {
  settings: StoreSettings;
  sessionUserName: string;
  openShift: Shift | null;
  shifts: Shift[];
  getShiftSummary: (shiftId: string) => ShiftSummary;
  onOpenShift: (openedBy: string, openingCash: number, notes: string) => void;
  onAddCashMovement: (shiftId: string, type: CashMovementType, amount: number, reason: string) => void;
  onCloseShift: (shiftId: string, actualCash: number, notes: string) => ShiftSummary;
  onPrintZReport: (summary: ShiftSummary) => void;
}

export function ShiftsScreen({
  settings,
  sessionUserName,
  openShift,
  shifts,
  getShiftSummary,
  onOpenShift,
  onAddCashMovement,
  onCloseShift,
  onPrintZReport,
}: ShiftsScreenProps) {
  // Open shift form
  const [openedBy, setOpenedBy] = useState(sessionUserName);
  const [openingCash, setOpeningCash] = useState('50000');
  const [openNotes, setOpenNotes] = useState('');

  useEffect(() => {
    setOpenedBy(sessionUserName);
  }, [sessionUserName]);

  // Cash movement form
  const [mvType, setMvType] = useState<CashMovementType>('out');
  const [mvAmount, setMvAmount] = useState('');
  const [mvReason, setMvReason] = useState('');

  // Close shift modal/drawer
  const [closePanelOpen, setClosePanelOpen] = useState(false);
  const [actualCash, setActualCash] = useState('');
  const [closeNotes, setCloseNotes] = useState('');

  const canAccessOpenShift = Boolean(openShift && shifts.some((s) => s.id === openShift.id));
  const openSummary = openShift && canAccessOpenShift ? getShiftSummary(openShift.id) : null;
  const otherUsersOpenShift = Boolean(openShift && !canAccessOpenShift);
  const closedShifts = shifts.filter((s) => s.status === 'closed');

  const handleOpenSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenShift(openedBy || sessionUserName, Number(openingCash) || 0, openNotes);
    setOpenNotes('');
  };

  const handleMovementSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!openShift) return;
    onAddCashMovement(openShift.id, mvType, Number(mvAmount) || 0, mvReason);
    setMvAmount('');
    setMvReason('');
  };

  const handleCloseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!openShift) return;
    const summary = onCloseShift(openShift.id, Number(actualCash) || 0, closeNotes);
    setClosePanelOpen(false);
    setActualCash('');
    setCloseNotes('');
    onPrintZReport(summary);
  };

  const countedNum = Math.max(0, Math.round(Number(actualCash) || 0));
  const diff = openSummary ? countedNum - openSummary.expected_drawer_cash : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
            الورديات وإغلاق الصندوق
          </h1>
          <p className="text-xs sm:text-sm text-[#7A6A5C] dark:text-[#ABA094] mt-0.5">
            إدارة العهدة النقدية، المصروفات النثرية، وتقارير Z-Report
          </p>
        </div>

        {openSummary && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPrintZReport(openSummary)}
              className="min-h-[44px] px-4 rounded-xl border border-[#DFD5C7] dark:border-[#3A3028] bg-white dark:bg-[#1E1916] text-sm font-bold text-[#3C3026] dark:text-[#E7DDD2] hover:bg-[#F3ECE2] dark:hover:bg-[#2A221D] flex items-center gap-2 whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              معاينة X-Report
            </button>
            <button
              type="button"
              onClick={() => {
                setActualCash(String(openSummary.expected_drawer_cash));
                setClosePanelOpen((v) => !v);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#2A1F18] hover:bg-[#3A2C22] dark:bg-[#B86A35] dark:hover:bg-[#C97942] text-white text-sm font-extrabold flex items-center gap-2 whitespace-nowrap"
            >
              <Lock className="w-4 h-4" />
              إغلاق الوردية
            </button>
          </div>
        )}
      </div>

      {/* Another employee has an open shift */}
      {otherUsersOpenShift && openShift ? (
        <div className="max-w-xl rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-6 space-y-2">
          <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-extrabold text-base">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>توجد وردية مفتوحة حالياً لموظف آخر</span>
          </div>
          <p className="text-sm text-amber-900/80 dark:text-amber-200/80 leading-relaxed">
            الوردية الحالية مفتوحة بواسطة <span className="font-bold">{openShift.opened_by}</span>. يمكنك إصدار الطلبات من شاشة الكاشير، ولكن عرض تفاصيل الصندوق أو إغلاق هذه الوردية متاح فقط لصاحب الوردية أو للمدير.
          </p>
        </div>
      ) : !openSummary ? (
        <form
          onSubmit={handleOpenSubmit}
          className="max-w-xl rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E5DACB] dark:border-[#332A23] p-6 space-y-4"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-[#EFE7DC] dark:border-[#2E251F]">
            <div className="w-11 h-11 rounded-xl bg-[#F4ECE1] dark:bg-[#2C231D] text-[#9A5323] dark:text-[#DF915B] flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
                فتح وردية جديدة
              </h2>
              <p className="text-xs text-[#7A6A5C] dark:text-[#ABA094]">
                أدخل العهدة الافتتاحية الموجودة في درج النقدية للبدء.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-sm font-bold text-[#211A15] dark:text-[#F3ECE4] mb-1">
                اسم المسؤول / الكاشير
              </label>
              <input
                type="text"
                required
                value={openedBy}
                onChange={(e) => setOpenedBy(e.target.value)}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm text-[#211A15] dark:text-[#F3ECE4]"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#211A15] dark:text-[#F3ECE4] mb-1">
                العهدة الافتتاحية (ر.ي)
              </label>
              <input
                type="number"
                required
                min={0}
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-lg font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4]"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#211A15] dark:text-[#F3ECE4] mb-1">
                ملاحظات (اختياري)
              </label>
              <input
                type="text"
                value={openNotes}
                onChange={(e) => setOpenNotes(e.target.value)}
                placeholder="مثال: وردية المساء"
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm text-[#211A15] dark:text-[#F3ECE4]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[50px] rounded-xl bg-[#9A5323] hover:bg-[#82441B] dark:bg-[#B86A35] dark:hover:bg-[#C97942] text-white text-base font-extrabold transition-colors"
          >
            بدء الوردية الآن
          </button>
        </form>
      ) : (
        <>
          {/* Close Shift Reconciliation Panel */}
          {closePanelOpen && (
            <form
              onSubmit={handleCloseSubmit}
              className="rounded-2xl bg-[#FAF6F0] dark:bg-[#251E19] border border-[#D8C5B0] dark:border-[#4A3A2E] p-5 sm:p-6 space-y-4"
            >
              <h2 className="text-lg font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
                مطابقة الصندوق وإصدار Z-Report
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-[#1B1613] border border-[#E5DACB] dark:border-[#332A23]">
                  <p className="text-xs text-[#7A6A5C] dark:text-[#ABA094]">النقد المتوقع بالدرج</p>
                  <p className="text-xl font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4] mt-1">
                    {formatYer(openSummary.expected_drawer_cash)}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-white dark:bg-[#1B1613] border border-[#E5DACB] dark:border-[#332A23]">
                  <label
                    htmlFor="actual-cash-input"
                    className="block text-xs font-bold text-[#7A6A5C] dark:text-[#ABA094]"
                  >
                    النقد الفعلي المعدود (ر.ي)
                  </label>
                  <input
                    id="actual-cash-input"
                    type="number"
                    required
                    min={0}
                    value={actualCash}
                    onChange={(e) => setActualCash(e.target.value)}
                    className="w-full mt-1 text-xl font-extrabold font-mono tabular-nums bg-transparent text-[#9A5323] dark:text-[#DF915B] focus:outline-none"
                  />
                </div>
                <div
                  className={`p-4 rounded-xl border flex flex-col justify-center ${
                    diff === 0
                      ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60'
                      : diff > 0
                        ? 'bg-sky-50 dark:bg-sky-950/35 border-sky-200 dark:border-sky-800/60'
                        : 'bg-red-50 dark:bg-red-950/35 border-red-200 dark:border-red-800/60'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    {diff === 0 ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    )}
                    <span className="text-[#3C3026] dark:text-[#F3ECE4]">
                      {diff === 0 ? 'متوازن تماماً' : diff > 0 ? 'زيادة في الصندوق' : 'عجز في الصندوق'}
                    </span>
                  </div>
                  <p className="text-xl font-extrabold font-mono tabular-nums mt-1 text-[#211A15] dark:text-[#F3ECE4]">
                    {diff > 0 ? `+${formatYer(diff)}` : formatYer(diff)}
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={closeNotes}
                  onChange={(e) => setCloseNotes(e.target.value)}
                  placeholder="ملاحظات الإغلاق (سبب العجز أو الزيادة إن وجد)..."
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#1B1613] border border-[#DFD5C7] dark:border-[#3A3028] text-sm text-[#211A15] dark:text-[#F3ECE4]"
                />
                <button
                  type="button"
                  onClick={() => setClosePanelOpen(false)}
                  className="min-h-[44px] px-5 rounded-xl border border-[#DFD5C7] dark:border-[#3A3028] bg-white dark:bg-[#1B1613] text-sm font-bold text-[#493C31] dark:text-[#E5DACB]"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-6 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-extrabold whitespace-nowrap"
                >
                  تأكيد الإغلاق وطباعة Z-Report
                </button>
              </div>
            </form>
          )}

          {/* Open Shift KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F]">
              <p className="text-xs font-semibold text-[#7A6A5C] dark:text-[#ABA094]">
                النقد المتوقع بالدرج
              </p>
              <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#9A5323] dark:text-[#DF915B] mt-1">
                {formatYer(openSummary.expected_drawer_cash)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-[#8A7A6B] mt-1">
                افتتاحي: {formatYer(openSummary.shift.opening_cash)}
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F]">
              <p className="text-xs font-semibold text-[#7A6A5C] dark:text-[#ABA094]">
                صافي مبيعات الوردية
              </p>
              <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4] mt-1">
                {formatYer(openSummary.net_sales)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-[#8A7A6B] mt-1">
                ≈ {formatUsdFromYer(openSummary.net_sales, settings.exchange_rate)} · {openSummary.orders_count} طلب
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F]">
              <p className="text-xs font-semibold text-[#7A6A5C] dark:text-[#ABA094]">
                إجمالي الإيداعات (+)
              </p>
              <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {formatYer(openSummary.cash_in_total)}
              </p>
              <p className="text-[11px] text-[#8A7A6B] mt-1">
                {openSummary.movements.filter((m) => m.type === 'in').length} حركات إيداع
              </p>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F]">
              <p className="text-xs font-semibold text-[#7A6A5C] dark:text-[#ABA094]">
                المصروفات والسحوبات (-)
              </p>
              <p className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
                {formatYer(openSummary.cash_out_total)}
              </p>
              <p className="text-[11px] text-[#8A7A6B] mt-1">
                {openSummary.movements.filter((m) => m.type === 'out').length} حركات سحب
              </p>
            </div>
          </div>

          {/* Breakdown + Cash Movement Form */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {/* Payment Totals & Drawer Math */}
            <div className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] p-5 space-y-5">
              <div>
                <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4] mb-3">
                  توزيع المبيعات حسب طريقة الدفع
                </h2>
                <div className="divide-y divide-[#EFE7DC] dark:divide-[#2E251F]">
                  {(['cash', 'transfer', 'wallet', 'card'] as const).map((method) => (
                    <div key={method} className="py-2.5 flex items-center justify-between text-sm">
                      <span className="font-semibold text-[#5A4B3E] dark:text-[#C5B7A9]">
                        {PAYMENT_METHOD_LABELS[method]}
                      </span>
                      <span className="font-mono font-bold tabular-nums text-[#211A15] dark:text-[#F3ECE4]">
                        {formatYer(openSummary.payment_totals[method])}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E6DDD0] dark:border-[#332A23]">
                <h3 className="text-sm font-bold text-[#5A4B3E] dark:text-[#C5B7A9] mb-2">
                  معادلة الدرج الحالية
                </h3>
                <div className="space-y-1.5 text-xs sm:text-sm text-[#6B5C4E] dark:text-[#B4A698]">
                  <div className="flex justify-between">
                    <span>العهدة الافتتاحية</span>
                    <span className="font-mono tabular-nums">{formatYer(openSummary.shift.opening_cash)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>+ صافي المبيعات النقدية</span>
                    <span className="font-mono tabular-nums">{formatYer(openSummary.net_cash_from_orders)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>+ إيداعات نقدية</span>
                    <span className="font-mono tabular-nums">{formatYer(openSummary.cash_in_total)}</span>
                  </div>
                  <div className="flex justify-between text-red-600 dark:text-red-400">
                    <span>- مصروفات وسحوبات</span>
                    <span className="font-mono tabular-nums">{formatYer(openSummary.cash_out_total)}</span>
                  </div>
                  <div className="pt-2 border-t border-dashed border-[#D9CCB9] dark:border-[#41352C] flex justify-between font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
                    <span>= المتوقع في الصندوق</span>
                    <span className="font-mono tabular-nums">{formatYer(openSummary.expected_drawer_cash)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Record Cash Movement */}
            <div className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-[#9A5323] dark:text-[#DF915B]" />
                <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
                  حركة نقدية (مصروف / إيداع)
                </h2>
              </div>

              <form onSubmit={handleMovementSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F3ECE2] dark:bg-[#26201B]">
                  <button
                    type="button"
                    onClick={() => setMvType('out')}
                    className={`min-h-[40px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      mvType === 'out'
                        ? 'bg-white dark:bg-red-600 text-red-700 dark:text-white shadow-xs'
                        : 'text-[#6A5A4C] dark:text-[#B4A698]'
                    }`}
                  >
                    <ArrowUpCircle className="w-4 h-4" />
                    مصروف / سحب
                  </button>
                  <button
                    type="button"
                    onClick={() => setMvType('in')}
                    className={`min-h-[40px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      mvType === 'in'
                        ? 'bg-white dark:bg-emerald-600 text-emerald-700 dark:text-white shadow-xs'
                        : 'text-[#6A5A4C] dark:text-[#B4A698]'
                    }`}
                  >
                    <ArrowDownCircle className="w-4 h-4" />
                    إيداع نقدي
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="number"
                    required
                    min={1}
                    value={mvAmount}
                    onChange={(e) => setMvAmount(e.target.value)}
                    placeholder="المبلغ (ر.ي)"
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-mono font-bold tabular-nums text-[#211A15] dark:text-[#F3ECE4]"
                  />
                  <input
                    type="text"
                    required
                    value={mvReason}
                    onChange={(e) => setMvReason(e.target.value)}
                    placeholder="السبب (مثال: شراء حليب، تعزيز فكة)"
                    className="sm:col-span-2 min-h-[44px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm text-[#211A15] dark:text-[#F3ECE4]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#2A1F18] hover:bg-[#3A2C22] dark:bg-[#B86A35] dark:hover:bg-[#C97942] text-white text-sm font-bold transition-colors"
                >
                  تسجيل الحركة
                </button>
              </form>

              {/* Movements log */}
              <div className="pt-3 border-t border-[#EFE7DC] dark:border-[#2E251F] space-y-2 max-h-[220px] overflow-y-auto">
                {openSummary.movements.length === 0 ? (
                  <p className="text-xs text-[#8A7A6B] text-center py-4">
                    لم تسجل أي حركات نقدية في هذه الوردية بعد.
                  </p>
                ) : (
                  openSummary.movements.map((mv) => (
                    <div
                      key={mv.id}
                      className="flex items-center justify-between gap-2 py-2 px-3 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B]"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#211A15] dark:text-[#F3ECE4] truncate">
                          {mv.reason}
                        </p>
                        <p className="text-[11px] text-[#8A7A6B] tabular-nums">
                          {mv.type === 'in' ? 'إيداع' : 'مصروف / سحب'} · {formatDateTime(mv.created_at)}
                        </p>
                      </div>
                      <span
                        className={`text-sm font-extrabold font-mono tabular-nums shrink-0 ${
                          mv.type === 'in'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {mv.type === 'in' ? '+' : '-'}
                        {formatYer(mv.amount)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Past Closed Shifts History */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-[#9A5323] dark:text-[#DF915B]" />
          <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
            سجل الورديات المغلقة
          </h2>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] overflow-x-auto">
          {closedShifts.length === 0 ? (
            <p className="text-sm text-[#8A7A6B] p-8 text-center">
              لا توجد ورديات مغلقة مسجلة بعد.
            </p>
          ) : (
            <table className="w-full text-right text-sm min-w-[680px]">
              <thead className="bg-[#FAF8F4] dark:bg-[#26201B] text-[#6A5A4C] dark:text-[#B4A698] text-xs font-bold border-b border-[#EFE7DC] dark:border-[#2E251F]">
                <tr>
                  <th className="px-4 py-3">المسؤول</th>
                  <th className="px-4 py-3">الإغلاق</th>
                  <th className="px-4 py-3">المبيعات</th>
                  <th className="px-4 py-3">المتوقع</th>
                  <th className="px-4 py-3">الفعلي</th>
                  <th className="px-4 py-3">الفرق</th>
                  <th className="px-4 py-3 text-left">تقرير</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#2E251F]">
                {closedShifts.map((s) => {
                  const sum = getShiftSummary(s.id);
                  const expected = s.closing_cash_expected ?? sum.expected_drawer_cash;
                  const actual = s.closing_cash_actual ?? expected;
                  const delta = actual - expected;

                  return (
                    <tr
                      key={s.id}
                      className="hover:bg-[#FAF8F4] dark:hover:bg-[#251F1B] transition-colors"
                    >
                      <td className="px-4 py-3 font-bold text-[#211A15] dark:text-[#F3ECE4]">
                        {s.opened_by}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#7A6A5C] dark:text-[#ABA094] tabular-nums">
                        {s.closed_at ? formatDateTime(s.closed_at) : '-'}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold tabular-nums">
                        {formatYer(sum.net_sales)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {formatYer(expected)}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {formatYer(actual)}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold tabular-nums">
                        <span
                          className={
                            delta === 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : delta > 0
                                ? 'text-sky-700 dark:text-sky-400'
                                : 'text-red-600 dark:text-red-400'
                          }
                        >
                          {delta === 0 ? 'متوازن' : delta > 0 ? `+${formatYer(delta)}` : formatYer(delta)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-left">
                        <button
                          type="button"
                          onClick={() => onPrintZReport(sum)}
                          className="min-h-[34px] px-3 rounded-lg bg-[#F4ECE1] dark:bg-[#2C241E] text-[#4E3C2E] dark:text-[#E5D7C7] hover:bg-[#EAE0D2] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Z-Report
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}

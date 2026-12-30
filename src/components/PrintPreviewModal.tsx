import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer, ReceiptText, Coffee, FileBarChart2 } from 'lucide-react';
import {
  KdsOrder,
  ORDER_TYPE_LABELS,
  OrderDetail,
  PAYMENT_METHOD_LABELS,
  PrinterWidth,
  ShiftSummary,
  StoreSettings,
  UserRole,
} from '../types/pos';
import { formatDateTime, formatTime, formatUsdFromYer, formatYer } from '../utils/format';

export type PrintDocType = 'receipt' | 'barista' | 'zreport';

interface PrintPreviewModalProps {
  open: boolean;
  role: UserRole;
  docType: PrintDocType;
  order?: OrderDetail | null;
  kdsOrder?: KdsOrder | null;
  shiftSummary?: ShiftSummary | null;
  settings: StoreSettings;
  onClose: () => void;
}

export function ReceiptMarkup({
  docType,
  order,
  kdsOrder,
  shiftSummary,
  settings,
  width,
}: {
  docType: PrintDocType;
  order?: OrderDetail | null;
  kdsOrder?: KdsOrder | null;
  shiftSummary?: ShiftSummary | null;
  settings: StoreSettings;
  width: PrinterWidth;
}) {
  const is58 = width === '58mm';
  const paperClass = is58 ? 'thermal-paper-58mm w-[54mm] text-[10px]' : 'thermal-paper-80mm w-[76mm] text-[11.5px]';

  if (docType === 'zreport' && shiftSummary) {
    const s = shiftSummary.shift;
    const expected = s.closing_cash_expected ?? shiftSummary.expected_drawer_cash;
    const actual = s.closing_cash_actual;
    const diff = actual !== null ? actual - expected : null;

    return (
      <div
        dir="rtl"
        className={`${paperClass} mx-auto bg-white text-black p-4 font-sans leading-snug`}
      >
        <div className="text-center border-b border-dashed border-black pb-2 mb-2">
          <p className="font-extrabold text-sm">{settings.cafe_name}</p>
          <p className="font-bold mt-0.5">تقرير إغلاق الوردية (Z-Report)</p>
          <p className="text-[10px] mt-1 tabular-nums">{formatDateTime(s.closed_at || new Date().toISOString())}</p>
        </div>

        <div className="space-y-1 border-b border-dashed border-black pb-2 mb-2">
          <div className="flex justify-between">
            <span>المسؤول:</span>
            <span className="font-bold">{s.opened_by}</span>
          </div>
          <div className="flex justify-between">
            <span>فتح الوردية:</span>
            <span className="tabular-nums">{formatTime(s.opened_at)}</span>
          </div>
          {s.closed_at && (
            <div className="flex justify-between">
              <span>إغلاق الوردية:</span>
              <span className="tabular-nums">{formatTime(s.closed_at)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>عدد الطلبات:</span>
            <span className="font-bold tabular-nums">{shiftSummary.orders_count}</span>
          </div>
          <div className="flex justify-between">
            <span>الطلبات الملغاة:</span>
            <span className="tabular-nums">{shiftSummary.cancelled_orders_count}</span>
          </div>
        </div>

        <div className="space-y-1 border-b border-dashed border-black pb-2 mb-2">
          <p className="font-bold mb-1">ملخص المبيعات:</p>
          <div className="flex justify-between">
            <span>المبيعات الإجمالية:</span>
            <span className="font-mono tabular-nums">{formatYer(shiftSummary.gross_sales)}</span>
          </div>
          <div className="flex justify-between">
            <span>الخصومات:</span>
            <span className="font-mono tabular-nums">-{formatYer(shiftSummary.discounts_total)}</span>
          </div>
          <div className="flex justify-between">
            <span>الضريبة:</span>
            <span className="font-mono tabular-nums">{formatYer(shiftSummary.tax_total)}</span>
          </div>
          <div className="flex justify-between font-extrabold pt-1 border-t border-dotted border-black">
            <span>صافي المبيعات:</span>
            <span className="font-mono tabular-nums">{formatYer(shiftSummary.net_sales)}</span>
          </div>
        </div>

        <div className="space-y-1 border-b border-dashed border-black pb-2 mb-2">
          <p className="font-bold mb-1">تفصيل طرق الدفع:</p>
          {(['cash', 'transfer', 'wallet', 'card'] as const).map((m) => (
            <div key={m} className="flex justify-between">
              <span>{PAYMENT_METHOD_LABELS[m]}:</span>
              <span className="font-mono tabular-nums">{formatYer(shiftSummary.payment_totals[m])}</span>
            </div>
          ))}
        </div>

        <div className="space-y-1 border-b border-dashed border-black pb-2 mb-2">
          <p className="font-bold mb-1">مطابقة الصندوق النقدي:</p>
          <div className="flex justify-between">
            <span>العهدة الافتتاحية:</span>
            <span className="font-mono tabular-nums">{formatYer(s.opening_cash)}</span>
          </div>
          <div className="flex justify-between">
            <span>صافي المبيعات النقدية:</span>
            <span className="font-mono tabular-nums">{formatYer(shiftSummary.net_cash_from_orders)}</span>
          </div>
          <div className="flex justify-between">
            <span>إيداعات نقدية (+):</span>
            <span className="font-mono tabular-nums">{formatYer(shiftSummary.cash_in_total)}</span>
          </div>
          <div className="flex justify-between">
            <span>مصروفات وسحوبات (-):</span>
            <span className="font-mono tabular-nums">{formatYer(shiftSummary.cash_out_total)}</span>
          </div>
          <div className="flex justify-between font-bold pt-1 border-t border-dotted border-black">
            <span>النقد المتوقع:</span>
            <span className="font-mono tabular-nums">{formatYer(expected)}</span>
          </div>
          {actual !== null && (
            <>
              <div className="flex justify-between font-bold">
                <span>النقد الفعلي:</span>
                <span className="font-mono tabular-nums">{formatYer(actual)}</span>
              </div>
              <div className="flex justify-between font-extrabold pt-1">
                <span>الحالة / الفرق:</span>
                <span className="font-mono tabular-nums">
                  {diff === 0 ? 'متوازن' : diff && diff > 0 ? `زيادة +${formatYer(diff)}` : `عجز ${formatYer(diff || 0)}`}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="text-center text-[10px] pt-1">
          <p>تم إنشاء التقرير بواسطة نظام كاشير الكافية</p>
        </div>
      </div>
    );
  }

  // Barista Ticket (NO PRICES!) — works with sanitized KdsOrder or full OrderDetail
  if (docType === 'barista') {
    const ticketOrder = kdsOrder ?? order;
    if (!ticketOrder) return null;
    return (
      <div
        dir="rtl"
        className={`${paperClass} mx-auto bg-white text-black p-4 font-sans leading-snug`}
      >
        <div className="text-center border-b-2 border-black pb-2 mb-3">
          <p className="text-[11px] font-bold">تذكرة تحضير — بار القهوة</p>
          <p className={`${is58 ? 'text-3xl' : 'text-4xl'} font-extrabold font-mono tabular-nums my-1`}>
            #{ticketOrder.order_number}
          </p>
          <p className="font-extrabold text-sm">
            {ORDER_TYPE_LABELS[ticketOrder.order_type]}
            {ticketOrder.table_number ? ` — طاولة ${ticketOrder.table_number}` : ''}
          </p>
          <p className="text-[10px] tabular-nums mt-0.5">{formatTime(ticketOrder.created_at)}</p>
        </div>

        <div className="space-y-3 border-b-2 border-black pb-3 mb-2">
          {ticketOrder.items.map((item) => (
            <div key={item.id} className="border-b border-dashed border-black/40 pb-2 last:border-b-0 last:pb-0">
              <div className="flex items-start gap-2">
                <span className={`${is58 ? 'text-base' : 'text-lg'} font-extrabold font-mono tabular-nums leading-none shrink-0`}>
                  {item.quantity}×
                </span>
                <div className="flex-1">
                  <p className={`${is58 ? 'text-xs' : 'text-sm'} font-extrabold leading-tight`}>
                    {item.product_name}
                  </p>
                  {item.modifiers.length > 0 && (
                    <ul className="mt-1 space-y-0.5 pr-2">
                      {item.modifiers.map((m) => (
                        <li key={m.id} className="font-bold text-[11px]">
                          • {m.modifier_name}
                        </li>
                      ))}
                    </ul>
                  )}
                  {item.notes && (
                    <p className="mt-1 font-extrabold border border-black px-1.5 py-0.5 text-[10.5px]">
                      ملاحظة: {item.notes}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {ticketOrder.notes && (
          <div className="border border-black p-1.5 mb-2 font-bold text-[10.5px]">
            ملاحظة الطلب: {ticketOrder.notes}
          </div>
        )}

        <p className="text-center text-[10px] font-bold">
          إجمالي الأصناف: {ticketOrder.items.reduce((s, it) => s + it.quantity, 0)}
        </p>
      </div>
    );
  }

  if (!order) return null;

  // Customer Receipt
  const totalChange = order.payments.reduce((s, p) => s + p.change_given, 0);

  return (
    <div
      dir="rtl"
      className={`${paperClass} mx-auto bg-white text-black p-4 font-sans leading-snug`}
    >
      <div className="text-center border-b border-dashed border-black pb-2 mb-2">
        <p className={`${is58 ? 'text-sm' : 'text-base'} font-extrabold`}>{settings.cafe_name}</p>
        <p className="text-[10px] mt-0.5">فاتورة مبيعات</p>
        <p className="font-extrabold font-mono text-lg tabular-nums mt-1">
          طلب #{order.order_number}
        </p>
        <p className="text-[10px] tabular-nums">{formatDateTime(order.created_at)}</p>
        <p className="font-bold mt-0.5">
          {ORDER_TYPE_LABELS[order.order_type]}
          {order.table_number ? ` · طاولة ${order.table_number}` : ''}
        </p>
      </div>

      {/* Items table */}
      <div className="border-b border-dashed border-black pb-2 mb-2 space-y-2">
        <div className="flex justify-between font-bold text-[10px] border-b border-dotted border-black pb-1">
          <span>الصنف</span>
          <span>الإجمالي</span>
        </div>
        {order.items.map((item) => (
          <div key={item.id}>
            <div className="flex justify-between gap-2 font-bold">
              <span className="flex-1">
                {item.quantity}× {item.product_name}
              </span>
              <span className="font-mono tabular-nums shrink-0">
                {Math.round(item.line_total).toLocaleString('en-US')}
              </span>
            </div>
            {item.modifiers.length > 0 && (
              <div className="pr-3 text-[10px] text-black/80 space-y-0.5 mt-0.5">
                {item.modifiers.map((m) => (
                  <div key={m.id} className="flex justify-between">
                    <span>+ {m.modifier_name}</span>
                    {m.price_delta !== 0 && (
                      <span className="font-mono tabular-nums">
                        {m.price_delta > 0 ? `+${m.price_delta}` : m.price_delta}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
            {item.notes && (
              <p className="pr-3 text-[10px] italic mt-0.5">ملاحظة: {item.notes}</p>
            )}
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="space-y-1 border-b border-dashed border-black pb-2 mb-2">
        <div className="flex justify-between">
          <span>المجموع الفرعي:</span>
          <span className="font-mono tabular-nums">{formatYer(order.subtotal)}</span>
        </div>
        {order.discount_amount > 0 && (
          <div className="flex justify-between">
            <span>الخصم:</span>
            <span className="font-mono tabular-nums">-{formatYer(order.discount_amount)}</span>
          </div>
        )}
        {order.tax_amount > 0 && (
          <div className="flex justify-between">
            <span>الضريبة ({settings.tax_rate}%):</span>
            <span className="font-mono tabular-nums">{formatYer(order.tax_amount)}</span>
          </div>
        )}
        <div className="flex justify-between font-extrabold text-sm pt-1 border-t border-dotted border-black">
          <span>الإجمالي:</span>
          <span className="font-mono tabular-nums">{formatYer(order.total)}</span>
        </div>
        <div className="flex justify-between text-[10px]">
          <span>المعادل التقريبي (USD):</span>
          <span className="font-mono tabular-nums">{formatUsdFromYer(order.total, order.exchange_rate)}</span>
        </div>
      </div>

      {/* Payments */}
      <div className="space-y-1 border-b border-dashed border-black pb-2 mb-2">
        <p className="font-bold">تفاصيل الدفع:</p>
        {order.payments.map((p) => (
          <div key={p.id} className="space-y-0.5">
            <div className="flex justify-between">
              <span>
                {PAYMENT_METHOD_LABELS[p.method]}
                {p.reference_code ? ` (${p.reference_code})` : ''}
              </span>
              <span className="font-mono tabular-nums">{formatYer(p.amount)}</span>
            </div>
            {p.method === 'cash' && p.amount_tendered > p.amount && (
              <div className="flex justify-between text-[10px] pr-2">
                <span>المستلم نقداً:</span>
                <span className="font-mono tabular-nums">{formatYer(p.amount_tendered)}</span>
              </div>
            )}
          </div>
        ))}
        {totalChange > 0 && (
          <div className="flex justify-between font-bold pt-1">
            <span>الباقي للعميل:</span>
            <span className="font-mono tabular-nums">{formatYer(totalChange)}</span>
          </div>
        )}
      </div>

      <div className="text-center text-[10px] pt-1 whitespace-pre-line">
        <p>{settings.receipt_footer}</p>
      </div>
    </div>
  );
}

export function PrintPreviewModal({
  open,
  role,
  docType: initialDocType,
  order,
  kdsOrder,
  shiftSummary,
  settings,
  onClose,
}: PrintPreviewModalProps) {
  const effectiveInitial: PrintDocType = role === 'barista' ? 'barista' : initialDocType;
  const [docType, setDocType] = useState<PrintDocType>(effectiveInitial);
  const [width, setWidth] = useState<PrinterWidth>(settings.printer_width);

  useEffect(() => {
    setDocType(role === 'barista' ? 'barista' : initialDocType);
  }, [initialDocType, open, role]);

  useEffect(() => {
    setWidth(settings.printer_width);
  }, [settings.printer_width, open]);

  if (!open) return null;

  // Hard security guard: barista can only ever render price-free barista tickets
  const safeDocType: PrintDocType = role === 'barista' ? 'barista' : docType;
  const isZReport = safeDocType === 'zreport' && Boolean(shiftSummary) && role !== 'barista';
  const canToggleReceipt = role !== 'barista' && Boolean(order) && !isZReport;

  const handlePrint = () => {
    window.print();
  };

  // Portal into #thermal-print-root outside #app-shell-root so @media print isolates paper cleanly
  const printRoot = typeof document !== 'undefined' ? document.getElementById('thermal-print-root') : null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs no-print"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="معاينة الطباعة الحرارية"
      >
        <div
          className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-2xl bg-[#F4EFE8] dark:bg-[#1C1714] border border-[#E2D8C9] dark:border-[#332A23] shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 bg-white dark:bg-[#221C18] border-b border-[#E7DFD3] dark:border-[#332A23]">
            <div className="flex items-center gap-2">
              {isZReport ? (
                <FileBarChart2 className="w-5 h-5 text-[#9A5323] dark:text-[#DF915B]" />
              ) : (
                <Printer className="w-5 h-5 text-[#9A5323] dark:text-[#DF915B]" />
              )}
              <h3 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
                {isZReport ? 'معاينة تقرير Z-Report' : 'معاينة الطباعة الحرارية'}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6F6053] hover:bg-[#F3ECE2] dark:hover:bg-[#312822]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Controls */}
          <div className="px-4 py-3 bg-white dark:bg-[#221C18] border-b border-[#E7DFD3] dark:border-[#332A23] flex flex-wrap items-center justify-between gap-2">
            {canToggleReceipt && (
              <div className="flex items-center p-1 rounded-xl bg-[#F3ECE2] dark:bg-[#2B231E]">
                <button
                  type="button"
                  onClick={() => setDocType('receipt')}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    safeDocType === 'receipt'
                      ? 'bg-white dark:bg-[#B86A35] text-[#211A15] dark:text-white shadow-xs'
                      : 'text-[#6A5A4C] dark:text-[#B4A698]'
                  }`}
                >
                  <ReceiptText className="w-3.5 h-3.5" />
                  فاتورة الزبون
                </button>
                <button
                  type="button"
                  onClick={() => setDocType('barista')}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    safeDocType === 'barista'
                      ? 'bg-white dark:bg-[#B86A35] text-[#211A15] dark:text-white shadow-xs'
                      : 'text-[#6A5A4C] dark:text-[#B4A698]'
                  }`}
                >
                  <Coffee className="w-3.5 h-3.5" />
                  تذكرة التحضير (بدون أسعار)
                </button>
              </div>
            )}

            {role === 'barista' && (
              <span className="text-xs font-bold text-[#7A6A5C] dark:text-[#ABA094]">
                تذكرة التحضير (بدون أسعار)
              </span>
            )}

            <div className="flex items-center p-1 rounded-xl bg-[#F3ECE2] dark:bg-[#2B231E]">
              {(['80mm', '58mm'] as PrinterWidth[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWidth(w)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-mono font-bold transition-colors ${
                    width === w
                      ? 'bg-white dark:bg-[#B86A35] text-[#211A15] dark:text-white shadow-xs'
                      : 'text-[#6A5A4C] dark:text-[#B4A698]'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          {/* Paper preview */}
          <div className="flex-1 overflow-y-auto p-6 flex justify-center">
            <div className="shadow-lg ring-1 ring-black/10 rounded-xs bg-white h-fit">
              <ReceiptMarkup
                docType={safeDocType}
                order={role === 'barista' ? null : order}
                kdsOrder={kdsOrder}
                shiftSummary={role === 'barista' ? null : shiftSummary}
                settings={settings}
                width={width}
              />
            </div>
          </div>

          {/* Print Action */}
          <div className="p-4 bg-white dark:bg-[#221C18] border-t border-[#E7DFD3] dark:border-[#332A23] flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-5 rounded-xl border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-bold text-[#493C31] dark:text-[#E5DACB] hover:bg-[#F3ECE2] dark:hover:bg-[#312822]"
            >
              إغلاق
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#9A5323] hover:bg-[#82441B] dark:bg-[#B86A35] dark:hover:bg-[#C97942] text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors"
            >
              <Printer className="w-4 h-4" />
              طباعة الآن ({width})
            </button>
          </div>
        </div>
      </div>

      {printRoot &&
        createPortal(
          <ReceiptMarkup
            docType={safeDocType}
            order={role === 'barista' ? null : order}
            kdsOrder={kdsOrder}
            shiftSummary={role === 'barista' ? null : shiftSummary}
            settings={settings}
            width={width}
          />,
          printRoot
        )}
    </>
  );
}

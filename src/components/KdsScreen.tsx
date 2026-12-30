import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Volume2,
  VolumeX,
  Play,
  CheckCheck,
  Printer,
  Hand,
} from 'lucide-react';
import {
  KdsOrder,
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  OrderStatus,
  UserRole,
} from '../types/pos';
import { formatElapsed, formatTime, playNewOrderBeep } from '../utils/format';

interface KdsScreenProps {
  orders: KdsOrder[];
  role: UserRole;
  onUpdateStatus: (orderId: string, nextStatus: OrderStatus) => void;
  onPrintBaristaTicket: (order: KdsOrder) => void;
  onRefresh?: () => void;
}

type KdsFilter = 'all' | 'new' | 'preparing' | 'ready';

export function KdsScreen({
  orders,
  role,
  onUpdateStatus,
  onPrintBaristaTicket,
  onRefresh,
}: KdsScreenProps) {
  const [filter, setFilter] = useState<KdsFilter>('all');
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const seenNewOrderIdsRef = useRef<Set<string> | null>(null);

  // Live 1-second timer update
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Lightweight 2-second fallback polling ONLY while KDS is mounted
  useEffect(() => {
    if (!onRefresh) return;
    onRefresh();
    const id = window.setInterval(() => {
      onRefresh();
    }, 2000);
    return () => window.clearInterval(id);
  }, [onRefresh]);

  const activeOrders = useMemo(() => {
    const list = orders.filter(
      (o) => o.status === 'new' || o.status === 'preparing' || o.status === 'ready'
    );
    // Strict FIFO: oldest orders first
    return list.sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
  }, [orders]);

  const counts = useMemo(
    () => ({
      all: activeOrders.length,
      new: activeOrders.filter((o) => o.status === 'new').length,
      preparing: activeOrders.filter((o) => o.status === 'preparing').length,
      ready: activeOrders.filter((o) => o.status === 'ready').length,
    }),
    [activeOrders]
  );

  // Audio alert whenever a brand-new 'new' order ID arrives
  useEffect(() => {
    const currentNewIds = activeOrders
      .filter((o) => o.status === 'new')
      .map((o) => o.id);

    if (seenNewOrderIdsRef.current === null) {
      seenNewOrderIdsRef.current = new Set(currentNewIds);
      return;
    }

    const hasArrivedNewOrder = currentNewIds.some((id) => !seenNewOrderIdsRef.current!.has(id));
    if (audioEnabled && hasArrivedNewOrder) {
      playNewOrderBeep();
    }

    seenNewOrderIdsRef.current = new Set(currentNewIds);
  }, [activeOrders, audioEnabled]);

  const visibleOrders = useMemo(() => {
    if (filter === 'all') return activeOrders;
    return activeOrders.filter((o) => o.status === filter);
  }, [activeOrders, filter]);

  const renderOrderCard = (order: KdsOrder) => {
    const elapsed = formatElapsed(order.created_at, nowMs);

    const timerBadgeClass =
      elapsed.urgency === 'critical'
        ? 'bg-red-600 text-white'
        : elapsed.urgency === 'warning'
          ? 'bg-amber-500 text-white'
          : 'bg-[#F0E8DC] dark:bg-[#2F2721] text-[#3F3227] dark:text-[#EFE6DC]';

    const cardBorderClass =
      order.status === 'ready'
        ? 'border-emerald-300 dark:border-emerald-800/70'
        : elapsed.urgency === 'critical'
          ? 'border-red-300 dark:border-red-800/70'
          : elapsed.urgency === 'warning'
            ? 'border-amber-300 dark:border-amber-800/70'
            : 'border-[#E5DACB] dark:border-[#332A23]';

    const statusTextClass =
      order.status === 'new'
        ? 'text-sky-700 dark:text-sky-400'
        : order.status === 'preparing'
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-emerald-700 dark:text-emerald-400';

    return (
      <article
        key={order.id}
        className={`rounded-2xl bg-white dark:bg-[#1E1916] border ${cardBorderClass} flex flex-col overflow-hidden transition-colors`}
      >
        {/* Ticket Header */}
        <div className="p-4 border-b border-[#EFE7DC] dark:border-[#2E251F] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-2xl font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4]">
                #{order.order_number}
              </span>
              <span className={`text-xs font-extrabold ${statusTextClass}`}>
                {ORDER_STATUS_LABELS[order.status]}
              </span>
            </div>
            <p className="text-xs font-semibold text-[#7A6A5C] dark:text-[#ABA094] mt-0.5 tabular-nums">
              {ORDER_TYPE_LABELS[order.order_type]}
              {order.table_number ? ` · طاولة ${order.table_number}` : ''}
              {' · '}
              {formatTime(order.created_at)}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`min-h-[30px] px-2.5 rounded-lg text-xs font-mono font-bold tabular-nums flex items-center gap-1 ${timerBadgeClass}`}
            >
              <Clock className="w-3.5 h-3.5" />
              {elapsed.text}
            </span>
            <button
              type="button"
              onClick={() => onPrintBaristaTicket(order)}
              aria-label="طباعة تذكرة التحضير"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#756659] hover:bg-[#F3ECE2] dark:hover:bg-[#2F2721] transition-colors"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Items List (NO PRICES) */}
        <div className="p-4 flex-1 space-y-3">
          {order.items.map((item) => (
            <div
              key={item.id}
              className="pb-2.5 border-b border-dashed border-[#E8DFD3] dark:border-[#2F2721] last:border-b-0 last:pb-0"
            >
              <div className="flex items-start gap-2.5">
                <span className="min-w-[28px] h-7 px-1.5 rounded-lg bg-[#2A1F18] dark:bg-[#B86A35] text-white text-sm font-extrabold font-mono tabular-nums flex items-center justify-center shrink-0">
                  {item.quantity}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-bold text-[#211A15] dark:text-[#F3ECE4] leading-snug">
                    {item.product_name}
                  </p>
                  {item.modifiers.length > 0 && (
                    <p className="text-xs font-semibold text-[#6F5D4E] dark:text-[#C0B0A1] mt-1 leading-relaxed">
                      {item.modifiers.map((m) => m.modifier_name).join(' · ')}
                    </p>
                  )}
                  {item.notes && (
                    <p className="mt-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs font-bold">
                      ملاحظة: {item.notes}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}

          {order.notes && (
            <div className="p-2.5 rounded-xl bg-[#FAF4EB] dark:bg-[#2B221B] text-xs font-bold text-[#7A4B27] dark:text-[#E5A06E]">
              ملاحظة الطلب: {order.notes}
            </div>
          )}
        </div>

        {/* One-tap status action */}
        <div className="p-3 bg-[#FAF8F4] dark:bg-[#191512] border-t border-[#EFE7DC] dark:border-[#2E251F]">
          {order.status === 'new' && (
            <button
              type="button"
              onClick={() => onUpdateStatus(order.id, 'preparing')}
              className="w-full min-h-[48px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
            >
              <Play className="w-4 h-4 fill-current" />
              بدء التحضير
            </button>
          )}
          {order.status === 'preparing' && (
            <button
              type="button"
              onClick={() => onUpdateStatus(order.id, 'ready')}
              className="w-full min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
            >
              <CheckCheck className="w-4 h-4" />
              جاهز للتسليم
            </button>
          )}
          {order.status === 'ready' && role !== 'barista' && (
            <button
              type="button"
              onClick={() => onUpdateStatus(order.id, 'completed')}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#2A1F18] hover:bg-[#3A2C22] dark:bg-[#B86A35] dark:hover:bg-[#C97942] text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
            >
              <Hand className="w-4 h-4" />
              تم التسليم
            </button>
          )}
          {order.status === 'ready' && role === 'barista' && (
            <div className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300 text-xs font-extrabold flex items-center justify-center">
              جاهز — بانتظار تسليم الكاشير
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 pb-24 lg:pb-8 space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
            شاشة تحضير الباريستا (KDS)
          </h1>
          <p className="text-xs sm:text-sm text-[#7A6A5C] dark:text-[#ABA094] mt-0.5">
            الطلبات مرتبة حسب الأقدم أولاً (FIFO)
            {role === 'barista' ? ' · وضع الباريستا' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-white dark:bg-[#1E1916] border border-[#E5DACB] dark:border-[#332A23]">
            {(
              [
                ['all', `الكل (${counts.all})`],
                ['new', `جديد (${counts.new})`],
                ['preparing', `قيد التحضير (${counts.preparing})`],
                ['ready', `جاهز (${counts.ready})`],
              ] as [KdsFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-bold tabular-nums transition-colors whitespace-nowrap ${
                  filter === key
                    ? 'bg-[#2A1F18] dark:bg-[#B86A35] text-white'
                    : 'text-[#6A5A4C] dark:text-[#B4A698] hover:text-[#211A15] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !audioEnabled;
              setAudioEnabled(next);
              if (next) playNewOrderBeep();
            }}
            className={`min-h-[46px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              audioEnabled
                ? 'bg-[#2A1F18] dark:bg-[#B86A35] border-[#2A1F18] dark:border-[#B86A35] text-white'
                : 'bg-white dark:bg-[#1E1916] border-[#E5DACB] dark:border-[#332A23] text-[#6A5A4C] dark:text-[#B4A698]'
            }`}
          >
            {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{audioEnabled ? 'تنبيه صوتي مفعّل' : 'التنبيه مكتوم'}</span>
          </button>
        </div>
      </div>

      {/* Timer legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-[#7A6A5C] dark:text-[#ABA094]">
        <span>مؤشر زمن الانتظار:</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#D9CCB9] dark:bg-[#493D34]" />
          أقل من 5 دقائق
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          5 – 10 دقائق
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
          أكثر من 10 دقائق
        </span>
      </div>

      {/* Empty state */}
      {visibleOrders.length === 0 ? (
        <div className="py-20 rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] text-center px-6 space-y-2">
          <p className="text-lg font-extrabold text-[#3B2F25] dark:text-[#EAE0D5]">
            لا توجد طلبات نشطة حالياً
          </p>
          <p className="text-sm text-[#847568] dark:text-[#9E9082]">
            ستظهر الطلبات الجديدة هنا فوراً بعد إتمامها في شاشة الكاشير.
          </p>
          <p className="pt-3 text-[11px] text-[#9B8C7D] dark:text-[#86796C]">
            تعمل الشاشة حالياً بالتخزين المحلي على نفس المتصفح — للربط بين أجهزة منفصلة يلزم تفعيل Supabase
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {visibleOrders.map(renderOrderCard)}
        </div>
      )}
    </div>
  );
}

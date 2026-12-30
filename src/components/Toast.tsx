import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 w-[calc(100%-2rem)] max-w-md pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : t.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
          ) : (
            <Info className="w-5 h-5 text-[#B86A35] dark:text-[#CF824B] shrink-0" />
          );

        const borderClass =
          t.type === 'success'
            ? 'border-emerald-200 dark:border-emerald-800/60'
            : t.type === 'error'
              ? 'border-red-200 dark:border-red-800/60'
              : 'border-[#E2D8C9] dark:border-[#3A2F27]';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl bg-white dark:bg-[#231D19] text-[#211A15] dark:text-[#F3ECE4] border ${borderClass} shadow-lg shadow-black/10 transition-all duration-150`}
          >
            {icon}
            <p className="text-sm font-medium flex-1 leading-snug">{t.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="إغلاق التنبيه"
              className="p-1 rounded-lg text-[#7A6A5C] hover:text-[#211A15] dark:hover:text-white hover:bg-[#F3ECE2] dark:hover:bg-[#312822] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

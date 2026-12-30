import { useEffect, useState } from 'react';
import {
  Coffee,
  Delete,
  AlertCircle,
  Lock,
  LogIn,
  Sun,
  Moon,
  UserRound,
} from 'lucide-react';
import { PublicStaffUser, ROLE_LABELS } from '../types/pos';

interface StaffLoginScreenProps {
  cafeName: string;
  users: PublicStaffUser[];
  showDemoHint: boolean;
  darkMode: boolean;
  onToggleDark: () => void;
  onLogin: (pin: string, selectedUserId?: string) => string | null; // returns error string or null on success
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function StaffLoginScreen({
  cafeName,
  users,
  showDemoHint,
  darkMode,
  onToggleDark,
  onLogin,
}: StaffLoginScreenProps) {
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const selectedUser = users.find((u) => u.id === selectedUserId) ?? null;

  const submitPin = (pinToTry: string) => {
    setError('');
    const err = onLogin(pinToTry, selectedUserId || undefined);
    if (err) {
      setError(err);
      setPin('');
    }
  };

  const appendDigit = (digit: string) => {
    if (pin.length >= 6) return;
    setError('');
    const next = pin + digit;
    setPin(next);
  };

  const removeDigit = () => {
    setError('');
    setPin((p) => p.slice(0, -1));
  };

  const clearPin = () => {
    setError('');
    setPin('');
  };

  // Support physical keyboard input for desktop cashiers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        setError('');
        setPin((prev) => (prev.length < 6 ? prev + e.key : prev));
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setError('');
        setPin((prev) => prev.slice(0, -1));
      } else if (e.key === 'Escape') {
        setError('');
        setPin('');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (pin.length >= 4) {
          submitPin(pin);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#F6F2EC] dark:bg-[#14110F] text-[#211A15] dark:text-[#F3ECE4] flex flex-col justify-between p-4 sm:p-6 transition-colors"
    >
      {/* Top minimal bar */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-xl bg-[#2A1F18] dark:bg-[#B86A35] text-[#FBF7F2] flex items-center justify-center shrink-0">
            <Coffee className="w-5 h-5" />
          </span>
          <div>
            <p className="text-base font-extrabold leading-tight">كاشير الكافية</p>
            <p className="text-xs text-[#7A6A5C] dark:text-[#ABA094]">{cafeName}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleDark}
          aria-label={darkMode ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
          className="w-11 h-11 rounded-xl flex items-center justify-center border border-[#E5DACB] dark:border-[#362C25] bg-white dark:bg-[#1E1916] text-[#4E3E31] dark:text-[#E5D7C7] hover:bg-[#EFE7DC] dark:hover:bg-[#2A221D] transition-colors"
        >
          {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </div>

      {/* Main Centered Auth Card */}
      <div className="w-full max-w-4xl mx-auto my-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Staff Picker Column */}
        <section className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#1C1714] border border-[#E5DACB] dark:border-[#302720] p-5 sm:p-6 flex flex-col">
          <div className="flex items-center gap-2 mb-1">
            <Lock className="w-4 h-4 text-[#9A5323] dark:text-[#DF915B]" />
            <h1 className="text-lg font-extrabold">تسجيل دخول الموظفين</h1>
          </div>
          <p className="text-xs text-[#7A6A5C] dark:text-[#ABA094] mb-4">
            اختر اسمك أو أدخل الرقم السري (PIN) مباشرة لفتح الشاشة المخصصة لدورك.
          </p>

          <div className="space-y-2.5 flex-1">
            <button
              type="button"
              onClick={() => {
                setSelectedUserId('');
                setError('');
              }}
              className={`w-full min-h-[52px] px-4 rounded-xl border text-right flex items-center justify-between transition-colors ${
                selectedUserId === ''
                  ? 'bg-[#2A1F18] dark:bg-[#B86A35] border-[#2A1F18] dark:border-[#B86A35] text-white'
                  : 'bg-[#FAF8F4] dark:bg-[#251F1B] border-[#E4DACB] dark:border-[#362C25] hover:border-[#B86A35]'
              }`}
            >
              <span className="text-sm font-bold">دخول سريع بالرقم السري</span>
              <span
                className={`text-xs font-semibold ${
                  selectedUserId === '' ? 'text-white/80' : 'text-[#7A6A5C] dark:text-[#ABA094]'
                }`}
              >
                تلقائي
              </span>
            </button>

            <div className="pt-2 space-y-2 max-h-[300px] overflow-y-auto">
              {users.map((u) => {
                const selected = selectedUserId === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setSelectedUserId(u.id);
                      setError('');
                    }}
                    className={`w-full min-h-[58px] px-4 rounded-xl border text-right flex items-center justify-between gap-3 transition-colors ${
                      selected
                        ? 'bg-[#2A1F18] dark:bg-[#B86A35] border-[#2A1F18] dark:border-[#B86A35] text-white'
                        : !u.is_active
                          ? 'bg-[#F5F0EA] dark:bg-[#211C18] border-[#E6DDD0] dark:border-[#2E251F] opacity-65'
                          : 'bg-[#FAF8F4] dark:bg-[#251F1B] border-[#E4DACB] dark:border-[#362C25] hover:border-[#B86A35]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-white/20 text-white'
                            : 'bg-[#EFE6DA] dark:bg-[#312822] text-[#7A5334] dark:text-[#DF915B]'
                        }`}
                      >
                        <UserRound className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">{u.full_name}</p>
                        <p
                          className={`text-xs ${
                            selected ? 'text-white/80' : 'text-[#7A6A5C] dark:text-[#ABA094]'
                          }`}
                        >
                          {ROLE_LABELS[u.role]}
                          {!u.is_active ? ' · حساب معطّل' : ''}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {showDemoHint && (
            <p className="mt-4 pt-3 border-t border-[#EFE7DC] dark:border-[#2E251F] text-[11px] leading-relaxed text-[#8A7A6B] dark:text-[#9D8F81]">
              إعداد العرض الأولي: يمكنك تجربة المدير أو الكاشير أو الباريستا بأرقام PIN الافتراضية
              (1234 · 2222 · 3333) — ويُخفى هذا التلميح تلقائياً بمجرد تغيير أي رقم سري من الإدارة.
            </p>
          )}
        </section>

        {/* Numeric Keypad Column */}
        <section className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#1C1714] border border-[#E5DACB] dark:border-[#302720] p-5 sm:p-7 flex flex-col justify-between gap-5">
          <div className="text-center space-y-2">
            <p className="text-sm font-bold text-[#6A5A4C] dark:text-[#B4A698]">
              {selectedUser
                ? `أدخل الرقم السري للموظف: ${selectedUser.full_name}`
                : 'أدخل الرقم السري (4 إلى 6 أرقام)'}
            </p>

            {/* PIN Dots Display */}
            <div
              className="min-h-[60px] flex items-center justify-center gap-3 rounded-2xl bg-[#FAF8F4] dark:bg-[#251F1B] border border-[#E4DACB] dark:border-[#362C25] px-4"
              aria-label={`تم إدخال ${pin.length} أرقام`}
            >
              {[0, 1, 2, 3, 4, 5].map((idx) => {
                const filled = idx < pin.length;
                const isExtra = idx >= 4 && !filled;
                if (isExtra) return null;
                return (
                  <span
                    key={idx}
                    className={`w-4 h-4 rounded-full transition-all duration-150 ${
                      filled
                        ? 'bg-[#9A5323] dark:bg-[#DF915B] scale-110'
                        : 'bg-[#DDD2C3] dark:bg-[#463A31]'
                    }`}
                  />
                );
              })}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800/60 text-xs sm:text-sm font-bold text-red-700 dark:text-red-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Touch Keypad (LTR grid so 1-2-3 reads naturally left-to-right) */}
          <div dir="ltr" className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {KEYPAD_KEYS.map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => appendDigit(digit)}
                className="min-h-[60px] sm:min-h-[66px] rounded-2xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#E5DACB] dark:border-[#362C25] hover:border-[#B86A35] hover:bg-[#F3ECE2] dark:hover:bg-[#312822] text-2xl font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4] active:scale-[0.97] transition-all"
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              onClick={clearPin}
              className="min-h-[60px] sm:min-h-[66px] rounded-2xl bg-[#F4ECE1] dark:bg-[#2B231E] border border-[#E5DACB] dark:border-[#362C25] hover:bg-[#EAE0D2] dark:hover:bg-[#362C25] text-sm font-extrabold text-[#5E4B3C] dark:text-[#DFD3C6] active:scale-[0.97] transition-all"
            >
              مسح
            </button>

            <button
              type="button"
              onClick={() => appendDigit('0')}
              className="min-h-[60px] sm:min-h-[66px] rounded-2xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#E5DACB] dark:border-[#362C25] hover:border-[#B86A35] hover:bg-[#F3ECE2] dark:hover:bg-[#312822] text-2xl font-extrabold font-mono tabular-nums text-[#211A15] dark:text-[#F3ECE4] active:scale-[0.97] transition-all"
            >
              0
            </button>

            <button
              type="button"
              onClick={removeDigit}
              aria-label="حذف آخر رقم"
              className="min-h-[60px] sm:min-h-[66px] rounded-2xl bg-[#F4ECE1] dark:bg-[#2B231E] border border-[#E5DACB] dark:border-[#362C25] hover:bg-[#EAE0D2] dark:hover:bg-[#362C25] text-[#5E4B3C] dark:text-[#DFD3C6] flex items-center justify-center active:scale-[0.97] transition-all"
            >
              <Delete className="w-6 h-6" />
            </button>
          </div>

          <button
            type="button"
            disabled={pin.length < 4}
            onClick={() => submitPin(pin)}
            className="w-full min-h-[54px] rounded-2xl bg-[#9A5323] hover:bg-[#82441B] dark:bg-[#B86A35] dark:hover:bg-[#C97942] disabled:opacity-40 disabled:cursor-not-allowed text-white text-base font-extrabold flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
          >
            <LogIn className="w-5 h-5" />
            فتح النظام
          </button>
        </section>
      </div>

      <p className="text-center text-xs text-[#8E7F71] dark:text-[#7E7266]">
        جلسة محمية بصلاحيات الدور · لا يتم عرض الأرقام السرية للموظفين الآخرين
      </p>
    </div>
  );
}

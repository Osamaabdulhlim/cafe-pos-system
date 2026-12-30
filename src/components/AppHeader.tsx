import {
  Coffee,
  LayoutGrid,
  Flame,
  Wallet,
  ReceiptText,
  Settings,
  Sun,
  Moon,
  LogOut,
  UserRound,
} from 'lucide-react';
import { AppTab, ROLE_LABELS, SessionUser } from '../types/pos';

interface AppHeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  sessionUser: SessionUser;
  onLogout: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
  activeKdsCount: number;
  allowedTabs: AppTab[];
}

const TAB_CONFIG: Record<AppTab, { shortLabel: string; icon: typeof LayoutGrid }> = {
  pos: { shortLabel: 'الكاشير', icon: LayoutGrid },
  kds: { shortLabel: 'الباريستا', icon: Flame },
  shifts: { shortLabel: 'الورديات', icon: Wallet },
  orders: { shortLabel: 'الطلبات', icon: ReceiptText },
  admin: { shortLabel: 'الإدارة', icon: Settings },
};

export function AppHeader({
  activeTab,
  onTabChange,
  sessionUser,
  onLogout,
  darkMode,
  onToggleDark,
  activeKdsCount,
  allowedTabs,
}: AppHeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#191512]/95 backdrop-blur-md border-b border-[#E7DFD3] dark:border-[#2E251F] px-3 sm:px-6 flex items-center justify-between gap-3 sm:gap-5 no-print">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => onTabChange(allowedTabs[0])}
          className="flex items-center gap-2.5 text-[#211A15] dark:text-[#F3ECE4] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B86A35] rounded-lg"
        >
          <span className="w-9 h-9 rounded-xl bg-[#2A1F18] dark:bg-[#B86A35] text-[#FBF7F2] flex items-center justify-center shrink-0">
            <Coffee className="w-5 h-5" />
          </span>
          <span className="text-base sm:text-lg font-extrabold tracking-tight">كاشير الكافية</span>
        </button>

        {/* Zone 2: Desktop Navigation (Strictly authorized tabs only) */}
        <nav className="hidden lg:flex items-center gap-1 overflow-x-auto no-scrollbar" aria-label="التنقل الرئيسي">
          {allowedTabs.map((tab) => {
            const cfg = TAB_CONFIG[tab];
            const Icon = cfg.icon;
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onTabChange(tab)}
                className={`relative min-h-[42px] px-3.5 rounded-xl flex items-center gap-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#2A1F18] text-white dark:bg-[#B86A35] dark:text-white'
                    : 'text-[#5E4F42] dark:text-[#C5B7A9] hover:bg-[#F3ECE2] dark:hover:bg-[#27201B] hover:text-[#211A15] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{cfg.shortLabel}</span>
                {tab === 'kds' && activeKdsCount > 0 && (
                  <span
                    className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold tabular-nums flex items-center justify-center ${
                      isActive
                        ? 'bg-[#CF824B] dark:bg-[#2A1F18] text-white'
                        : 'bg-[#B86A35] text-white'
                    }`}
                  >
                    {activeKdsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Active Employee + Lock/Logout + Theme Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F6F1EA] dark:bg-[#241E1A] border border-[#E5DACB] dark:border-[#342A23]">
            <UserRound className="w-4 h-4 text-[#9A5323] dark:text-[#DF915B] shrink-0" />
            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="text-xs font-extrabold text-[#211A15] dark:text-[#F3ECE4] max-w-[120px] truncate">
                {sessionUser.full_name}
              </span>
              <span className="text-[11px] font-semibold text-[#7A6A5C] dark:text-[#ABA094]">
                · {ROLE_LABELS[sessionUser.role]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            className="w-10 h-10 rounded-xl flex items-center justify-center border border-[#E5DACB] dark:border-[#362C25] bg-[#FAF7F2] dark:bg-[#26201B] text-[#4E3E31] dark:text-[#E5D7C7] hover:bg-[#EFE7DC] dark:hover:bg-[#332B24] transition-colors shrink-0"
          >
            {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>

          <button
            type="button"
            onClick={onLogout}
            title="تسجيل الخروج / قفل الشاشة"
            className="min-h-[40px] px-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/50 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden md:inline">قفل / خروج</span>
          </button>
        </div>
      </header>

      {/* Mobile / Tablet Bottom Navigation Bar (only when role has > 1 screen) */}
      {allowedTabs.length > 1 && (
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 dark:bg-[#191512]/95 backdrop-blur-md border-t border-[#E7DFD3] dark:border-[#2E251F] flex items-center justify-around px-1 no-print"
          aria-label="تنقل الجوال"
        >
          {allowedTabs.map((tab) => {
            const cfg = TAB_CONFIG[tab];
            const Icon = cfg.icon;
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onTabChange(tab)}
                className={`relative flex-1 min-h-[48px] max-w-[110px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                  isActive
                    ? 'text-[#9A5323] dark:text-[#DF915B]'
                    : 'text-[#756659] dark:text-[#A99B8E]'
                }`}
              >
                <span className="relative flex items-center justify-center">
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.4 : 1.9} />
                  {tab === 'kds' && activeKdsCount > 0 && (
                    <span className="absolute -top-1.5 -left-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#B86A35] text-white text-[10px] font-bold tabular-nums flex items-center justify-center">
                      {activeKdsCount}
                    </span>
                  )}
                </span>
                <span className="text-[11px] font-bold whitespace-nowrap">{cfg.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      )}
    </>
  );
}

import { ReactNode } from 'react';
import { ShieldAlert, ArrowRight } from 'lucide-react';
import { AppTab, UserRole } from '../types/pos';
import {
  ROLE_HOME_TAB,
  UNAUTHORIZED_SCREEN_ERROR,
  canAccessTab,
} from '../utils/permissions';

interface RoleGuardProps {
  role: UserRole;
  tab: AppTab;
  onRedirect: (homeTab: AppTab) => void;
  children: ReactNode;
}

export function RoleGuard({ role, tab, onRedirect, children }: RoleGuardProps) {
  if (!canAccessTab(role, tab)) {
    const homeTab = ROLE_HOME_TAB[role];
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="rounded-3xl bg-white dark:bg-[#1E1916] border border-red-200 dark:border-red-900/60 p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
            {UNAUTHORIZED_SCREEN_ERROR}
          </h2>
          <p className="text-sm text-[#7A6A5C] dark:text-[#ABA094] leading-relaxed">
            لا يملك حسابك الحالي الصلاحيات المطلوبة لفتح هذه الصفحة.
          </p>
          <button
            type="button"
            onClick={() => onRedirect(homeTab)}
            className="min-h-[46px] px-6 rounded-xl bg-[#2A1F18] dark:bg-[#B86A35] text-white text-sm font-bold inline-flex items-center gap-2 hover:opacity-95 transition-opacity"
          >
            <ArrowRight className="w-4 h-4" />
            العودة إلى شاشتي المصرح بها
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

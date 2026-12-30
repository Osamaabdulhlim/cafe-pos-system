import { AppTab, OrderStatus, UserRole } from '../types/pos';

export const UNAUTHORIZED_ACTION_ERROR = 'غير مصرح لك بتنفيذ هذا الإجراء';
export const UNAUTHORIZED_SCREEN_ERROR = 'غير مصرح لك بالوصول إلى هذه الشاشة';

export const ROLE_ALLOWED_TABS: Record<UserRole, AppTab[]> = {
  admin: ['pos', 'kds', 'shifts', 'orders', 'admin'],
  cashier: ['pos', 'kds', 'shifts', 'orders'],
  barista: ['kds'],
};

export const ROLE_HOME_TAB: Record<UserRole, AppTab> = {
  admin: 'pos',
  cashier: 'pos',
  barista: 'kds',
};

export function canAccessTab(role: UserRole, tab: AppTab): boolean {
  return ROLE_ALLOWED_TABS[role].includes(tab);
}

export function canTransitionOrderStatus(
  role: UserRole,
  currentStatus: OrderStatus,
  nextStatus: OrderStatus
): boolean {
  if (currentStatus === 'cancelled') return false;
  if (role === 'barista') {
    if (currentStatus === 'new' && nextStatus === 'preparing') return true;
    if (currentStatus === 'preparing' && nextStatus === 'ready') return true;
    return false;
  }
  if (role === 'cashier' || role === 'admin') {
    const allowed: OrderStatus[] = ['preparing', 'ready', 'completed', 'cancelled'];
    return allowed.includes(nextStatus);
  }
  return false;
}

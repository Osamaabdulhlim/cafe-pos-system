import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppTab,
  CartItem,
  CashMovementType,
  CreatePosOrderPaymentInput,
  HeldOrder,
  KdsOrder,
  OrderDetail,
  OrderStatus,
  OrderType,
  ShiftSummary,
  StoreSettings,
  UserRole,
} from './types/pos';
import { posRepository } from './services/posRepository';
import { generateId, getLocalDateKey } from './utils/format';
import {
  ROLE_ALLOWED_TABS,
  ROLE_HOME_TAB,
  canAccessTab,
} from './utils/permissions';
import { AppHeader } from './components/AppHeader';
import { StaffLoginScreen } from './components/StaffLoginScreen';
import { RoleGuard } from './components/RoleGuard';
import { PosScreen } from './components/PosScreen';
import { CheckoutModal } from './components/CheckoutModal';
import { PrintDocType, PrintPreviewModal } from './components/PrintPreviewModal';
import { KdsScreen } from './components/KdsScreen';
import { ShiftsScreen } from './components/ShiftsScreen';
import { OrdersHistoryScreen } from './components/OrdersHistoryScreen';
import { AdminScreen } from './components/AdminScreen';
import { ToastContainer, ToastMessage } from './components/Toast';

const THEME_STORAGE_KEY = 'cafe_pos_theme_v1';
const VALID_TABS: AppTab[] = ['pos', 'kds', 'shifts', 'orders', 'admin'];

function parseHashTab(): AppTab | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  return VALID_TABS.includes(raw as AppTab) ? (raw as AppTab) : null;
}

export default function App() {
  // Repository snapshot trigger
  const [rev, setRev] = useState(0);
  useEffect(() => posRepository.subscribe(() => setRev((r) => r + 1)), []);

  // Synchronous session hydration from localStorage
  const sessionUser = useMemo(() => posRepository.getCurrentSession(), [rev]);

  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const initialSession = posRepository.getCurrentSession();
    const hashTab = parseHashTab();
    if (hashTab) return hashTab;
    return initialSession ? ROLE_HOME_TAB[initialSession.role] : 'pos';
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  // Sync Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const pushToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Surface localStorage write/read failures clearly
  useEffect(
    () => posRepository.onStorageError((msg) => pushToast('error', msg)),
    [pushToast]
  );

  // Sync browser hash navigation (RoleGuard enforces blocking on unauthorized tabs)
  useEffect(() => {
    const handleHashChange = () => {
      const hashTab = parseHashTab();
      if (hashTab) {
        setActiveTab(hashTab);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateToTab = useCallback((tab: AppTab) => {
    if (tab === 'kds') {
      posRepository.syncFromStorage(false);
      setRev((r) => r + 1);
    }
    setActiveTab(tab);
    if (typeof window !== 'undefined' && window.location.hash !== `#${tab}`) {
      window.location.hash = tab;
    }
  }, []);

  const handleRefreshKds = useCallback(() => {
    posRepository.syncFromStorage(true);
  }, []);

  // Safe error runner
  const runAction = useCallback(
    <T,>(fn: () => T, successMsg?: string): T | null => {
      try {
        const res = fn();
        if (successMsg) pushToast('success', successMsg);
        return res;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'حدث خطأ غير متوقع';
        pushToast('error', message);
        return null;
      }
    },
    [pushToast]
  );

  // Public minimal info for login screen
  const settings = useMemo(() => posRepository.getSettings(), [rev]);
  const loginUsers = useMemo(() => posRepository.getLoginUsers(), [rev]);
  const showDemoHint = useMemo(() => posRepository.isUsingDemoPins(), [rev]);

  // Role-gated repository reads (Barista NEVER receives orders with prices, shifts, reports, or users)
  const categories = useMemo(
    () => (sessionUser && sessionUser.role !== 'barista' ? posRepository.getCategories() : []),
    [rev, sessionUser]
  );
  const products = useMemo(
    () => (sessionUser && sessionUser.role !== 'barista' ? posRepository.getProducts() : []),
    [rev, sessionUser]
  );
  const modifierGroups = useMemo(
    () => (sessionUser && sessionUser.role === 'admin' ? posRepository.getModifierGroups() : []),
    [rev, sessionUser]
  );
  const openShift = useMemo(
    () => (sessionUser && sessionUser.role !== 'barista' ? posRepository.getOpenShift() : null),
    [rev, sessionUser]
  );
  const shifts = useMemo(
    () => (sessionUser && sessionUser.role !== 'barista' ? posRepository.getShifts() : []),
    [rev, sessionUser]
  );
  const kdsOrders = useMemo(
    () => (sessionUser ? posRepository.getActiveKitchenOrders() : []),
    [rev, sessionUser]
  );
  const orders = useMemo(
    () => (sessionUser && sessionUser.role !== 'barista' ? posRepository.getOrdersHistory() : []),
    [rev, sessionUser]
  );
  const salesReportOrders = useMemo(
    () => (sessionUser && sessionUser.role === 'admin' ? posRepository.getSalesReports() : []),
    [rev, sessionUser]
  );
  const heldOrders = useMemo(
    () => (sessionUser && sessionUser.role !== 'barista' ? posRepository.getHeldOrders() : []),
    [rev, sessionUser]
  );
  const staffUsers = useMemo(
    () => (sessionUser && sessionUser.role === 'admin' ? posRepository.manageUsers_list() : []),
    [rev, sessionUser]
  );

  const activeKdsCount = useMemo(() => kdsOrders.length, [kdsOrders]);

  // Cart working state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<OrderType>('dine_in');
  const [tableNumber, setTableNumber] = useState('');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [orderNotes, setOrderNotes] = useState('');

  // Modals
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [printState, setPrintState] = useState<{
    open: boolean;
    docType: PrintDocType;
    order?: OrderDetail | null;
    kdsOrder?: KdsOrder | null;
    shiftSummary?: ShiftSummary | null;
  }>({ open: false, docType: 'receipt', order: null, kdsOrder: null, shiftSummary: null });

  const resetCart = useCallback(() => {
    setCart([]);
    setTableNumber('');
    setDiscountAmount(0);
    setOrderNotes('');
  }, []);

  const clearSensitiveUiState = useCallback(() => {
    setCheckoutOpen(false);
    setPrintState({
      open: false,
      docType: 'receipt',
      order: null,
      kdsOrder: null,
      shiftSummary: null,
    });
    resetCart();
  }, [resetCart]);

  const handleLogin = useCallback(
    (pin: string, selectedUserId?: string): string | null => {
      try {
        const user = posRepository.loginWithPin(pin, selectedUserId);
        clearSensitiveUiState();
        const homeTab = ROLE_HOME_TAB[user.role];
        navigateToTab(homeTab);
        pushToast('success', `مرحباً، ${user.full_name}`);
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : 'تعذّر تسجيل الدخول';
      }
    },
    [clearSensitiveUiState, navigateToTab, pushToast]
  );

  const handleLogout = useCallback(() => {
    clearSensitiveUiState();
    posRepository.logout();
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    pushToast('info', 'تم قفل الشاشة وتسجيل الخروج');
  }, [clearSensitiveUiState, pushToast]);

  // Redirect unauthorized hash/tab safely if user manually navigates while logged in
  const handleTabSelect = useCallback(
    (tab: AppTab) => {
      if (!sessionUser) return;
      if (!canAccessTab(sessionUser.role, tab)) {
        pushToast('error', 'غير مصرح لك بالوصول إلى هذه الشاشة');
        navigateToTab(ROLE_HOME_TAB[sessionUser.role]);
        return;
      }
      navigateToTab(tab);
    },
    [navigateToTab, pushToast, sessionUser]
  );

  // Cart totals for checkout modal display (repository RPC recomputes authoritatively)
  const cartSubtotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const delta = item.modifiers.reduce((s, m) => s + m.price_delta, 0);
        return sum + (item.unit_price + delta) * item.quantity;
      }, 0),
    [cart]
  );
  const clampedDiscount = Math.max(0, Math.min(cartSubtotal, discountAmount));
  const cartTaxable = Math.max(0, cartSubtotal - clampedDiscount);
  const cartTotal = cartTaxable + Math.round((cartTaxable * settings.tax_rate) / 100);

  // Show PIN login / lock screen whenever there is no active authenticated session
  if (!sessionUser) {
    return (
      <>
        <StaffLoginScreen
          cafeName={settings.cafe_name}
          users={loginUsers}
          showDemoHint={showDemoHint}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onLogin={handleLogin}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <div id="thermal-print-root" aria-hidden="true" />
      </>
    );
  }

  const allowedTabs = ROLE_ALLOWED_TABS[sessionUser.role];

  const handleHoldCurrentOrder = (label: string) => {
    if (cart.length === 0) return;
    runAction(() => {
      posRepository.saveHeldOrder({
        label,
        order_type: orderType,
        table_number: tableNumber,
        discount_amount: discountAmount,
        notes: orderNotes,
        items: cart,
      });
      resetCart();
    }, `تم تعليق الطلب "${label}"`);
  };

  const handleRecallHeldOrder = (held: HeldOrder) => {
    const ok = runAction(() => {
      posRepository.deleteHeldOrder(held.id);
      return true;
    });
    if (!ok) return;
    setCart(held.items);
    setOrderType(held.order_type);
    setTableNumber(held.table_number);
    setDiscountAmount(held.discount_amount);
    setOrderNotes(held.notes);
    pushToast('info', `تمت استعادة "${held.label}"`);
  };

  const handleCompleteCheckout = (payments: CreatePosOrderPaymentInput[]) => {
    if (!openShift) return;
    const created = runAction(() =>
      posRepository.createPosOrder({
        shift_id: openShift.id,
        order_type: orderType,
        table_number: tableNumber,
        discount_amount: clampedDiscount,
        notes: orderNotes,
        items: cart.map((it) => ({
          product_id: it.product_id,
          quantity: it.quantity,
          notes: it.notes,
          modifier_ids: it.modifiers.map((m) => m.modifier_id),
        })),
        payments,
      })
    );
    if (created) {
      resetCart();
      setCheckoutOpen(false);
      pushToast('success', `تم إرسال الطلب رقم #${created.order_number} إلى شاشة الباريستا`);
      setPrintState({ open: true, docType: 'receipt', order: created, kdsOrder: null, shiftSummary: null });
    }
  };

  const handleQuickOpenShift = (openingCash: number) => {
    runAction(
      () => posRepository.openShift(sessionUser.full_name, openingCash, 'فتح سريع من الكاشير'),
      'تم فتح الوردية بنجاح'
    );
  };

  const handleUpdateOrderStatus = (orderId: string, nextStatus: OrderStatus) => {
    const res = runAction(() => posRepository.updateOrderStatus(orderId, nextStatus));
    if (res) {
      const msg =
        nextStatus === 'preparing'
          ? `بدأ تحضير الطلب #${res.order_number}`
          : nextStatus === 'ready'
            ? `الطلب #${res.order_number} جاهز للتسليم`
            : nextStatus === 'completed'
              ? `تم تسليم الطلب #${res.order_number}`
              : `تم إلغاء الطلب #${res.order_number}`;
      pushToast('success', msg);
    }
  };

  const handleExportBackup = () => {
    const json = runAction(() => posRepository.exportData());
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cafe-pos-backup-${getLocalDateKey()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast('success', 'تم تنزيل النسخة الاحتياطية بنجاح');
  };

  const handleImportBackup = (jsonRaw: string) => {
    const ok = runAction(() => {
      posRepository.importData(jsonRaw);
      return true;
    }, 'تمت استعادة النسخة الاحتياطية بنجاح');
    if (ok) {
      resetCart();
    }
  };

  const handleUpsertUser = (input: {
    id?: string;
    full_name: string;
    role: UserRole;
    pin?: string;
    is_active: boolean;
  }): boolean => {
    const saved = runAction(
      () => posRepository.manageUsers_upsert(input),
      input.id ? 'تم تحديث بيانات الموظف' : 'تمت إضافة الموظف الجديد'
    );
    return Boolean(saved);
  };

  return (
    <>
      <div
        id="app-shell-root"
        className="min-h-screen bg-[#F6F2EC] text-[#211A15] dark:bg-[#14110F] dark:text-[#F3ECE4] transition-colors duration-150"
      >
        <AppHeader
          activeTab={activeTab}
          onTabChange={handleTabSelect}
          sessionUser={sessionUser}
          onLogout={handleLogout}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          activeKdsCount={activeKdsCount}
          allowedTabs={allowedTabs}
        />

        <main>
          <RoleGuard role={sessionUser.role} tab={activeTab} onRedirect={navigateToTab}>
            {activeTab === 'pos' && (
              <PosScreen
                settings={settings}
                categories={categories}
                products={products}
                getProductModifierGroups={(pid) => posRepository.getProductModifierGroups(pid)}
                cart={cart}
                onCartChange={setCart}
                orderType={orderType}
                onOrderTypeChange={setOrderType}
                tableNumber={tableNumber}
                onTableNumberChange={setTableNumber}
                discountAmount={discountAmount}
                onDiscountAmountChange={setDiscountAmount}
                orderNotes={orderNotes}
                onOrderNotesChange={setOrderNotes}
                heldOrders={heldOrders}
                onHoldCurrentOrder={handleHoldCurrentOrder}
                onRecallHeldOrder={handleRecallHeldOrder}
                onDeleteHeldOrder={(id) =>
                  runAction(() => posRepository.deleteHeldOrder(id), 'تم حذف الطلب المعلق')
                }
                openShift={openShift}
                onOpenCheckout={() => setCheckoutOpen(true)}
                onGoToShifts={() => navigateToTab('shifts')}
              />
            )}

            {activeTab === 'kds' && (
              <KdsScreen
                orders={kdsOrders}
                role={sessionUser.role}
                onUpdateStatus={handleUpdateOrderStatus}
                onRefresh={handleRefreshKds}
                onPrintBaristaTicket={(kdsOrder) =>
                  setPrintState({
                    open: true,
                    docType: 'barista',
                    order: null,
                    kdsOrder,
                    shiftSummary: null,
                  })
                }
              />
            )}

            {activeTab === 'shifts' && (
              <ShiftsScreen
                settings={settings}
                sessionUserName={sessionUser.full_name}
                openShift={openShift}
                shifts={shifts}
                getShiftSummary={(sid) => posRepository.getShiftSummary(sid)}
                onOpenShift={(openedBy, cash, notes) =>
                  runAction(
                    () => posRepository.openShift(openedBy, cash, notes),
                    'تم فتح الوردية بنجاح'
                  )
                }
                onAddCashMovement={(sid, type: CashMovementType, amount, reason) =>
                  runAction(
                    () => posRepository.addCashMovement(sid, type, amount, reason),
                    type === 'in' ? 'تم تسجيل الإيداع النقدي' : 'تم تسجيل المصروف'
                  )
                }
                onCloseShift={(sid, actualCash, notes) => {
                  const summary = posRepository.closeShift(sid, actualCash, notes);
                  pushToast('success', 'تم إغلاق الوردية وإعداد تقرير Z-Report');
                  return summary;
                }}
                onPrintZReport={(shiftSummary) =>
                  setPrintState({
                    open: true,
                    docType: 'zreport',
                    order: null,
                    kdsOrder: null,
                    shiftSummary,
                  })
                }
              />
            )}

            {activeTab === 'orders' && (
              <OrdersHistoryScreen
                orders={orders}
                role={sessionUser.role}
                onPrintReceipt={(order) =>
                  setPrintState({
                    open: true,
                    docType: 'receipt',
                    order,
                    kdsOrder: null,
                    shiftSummary: null,
                  })
                }
                onPrintBarista={(order) =>
                  setPrintState({
                    open: true,
                    docType: 'barista',
                    order,
                    kdsOrder: null,
                    shiftSummary: null,
                  })
                }
                onCancelOrder={(orderId) => handleUpdateOrderStatus(orderId, 'cancelled')}
              />
            )}

            {activeTab === 'admin' && (
              <AdminScreen
                settings={settings}
                categories={categories}
                products={products}
                modifierGroups={modifierGroups}
                getProductModifierGroupIds={(pid) => posRepository.getProductModifierGroupIds(pid)}
                orders={salesReportOrders}
                onSaveSettings={(patch: Partial<StoreSettings>) =>
                  runAction(() => posRepository.saveSettings(patch), 'تم حفظ الإعدادات بنجاح')
                }
                onToggleAvailability={(pid) =>
                  runAction(
                    () => posRepository.toggleProductAvailability(pid),
                    'تم تحديث حالة التوفر'
                  )
                }
                onUpsertCategory={(input) =>
                  runAction(() => posRepository.saveCategory(input), 'تم حفظ القسم')
                }
                onDeleteCategory={(id) =>
                  runAction(() => posRepository.deleteCategory(id), 'تم حذف القسم')
                }
                onUpsertProduct={(input) =>
                  runAction(
                    () => posRepository.saveProduct(input),
                    input.id ? 'تم تحديث المنتج' : 'تمت إضافة المنتج'
                  )
                }
                onDeleteProduct={(id) =>
                  runAction(() => posRepository.deleteProduct(id), 'تم حذف المنتج')
                }
                onUpsertModifierGroup={(input) =>
                  runAction(() => posRepository.saveModifierGroup(input), 'تم حفظ مجموعة الإضافات')
                }
                onDeleteModifierGroup={(id) =>
                  runAction(() => posRepository.deleteModifierGroup(id), 'تم حذف مجموعة الإضافات')
                }
                onUpsertModifier={(input) =>
                  runAction(() => posRepository.saveModifier(input), 'تمت إضافة الخيار')
                }
                onDeleteModifier={(id) =>
                  runAction(() => posRepository.deleteModifier(id), 'تم حذف الخيار')
                }
                staffUsers={staffUsers}
                currentUserId={sessionUser.id}
                onUpsertUser={handleUpsertUser}
                onDeleteUser={(userId) =>
                  runAction(() => posRepository.manageUsers_delete(userId), 'تم حذف حساب الموظف')
                }
                onExportBackup={handleExportBackup}
                onImportBackup={handleImportBackup}
                onResetDemoData={() => {
                  const ok = runAction(() => {
                    posRepository.resetData();
                    return true;
                  }, 'تمت استعادة البيانات التجريبية الافتراضية');
                  if (ok) resetCart();
                }}
              />
            )}
          </RoleGuard>
        </main>

        {/* Checkout Modal (never mounted for barista) */}
        {sessionUser.role !== 'barista' && (
          <CheckoutModal
            open={checkoutOpen}
            total={cartTotal}
            exchangeRate={settings.exchange_rate}
            openShift={openShift}
            onQuickOpenShift={handleQuickOpenShift}
            onClose={() => setCheckoutOpen(false)}
            onComplete={handleCompleteCheckout}
          />
        )}

        {/* Thermal Print Preview Modal (internally enforces price-free ticket for barista) */}
        <PrintPreviewModal
          open={printState.open}
          role={sessionUser.role}
          docType={printState.docType}
          order={sessionUser.role === 'barista' ? null : printState.order}
          kdsOrder={printState.kdsOrder}
          shiftSummary={sessionUser.role === 'barista' ? null : printState.shiftSummary}
          settings={settings}
          onClose={() => setPrintState((prev) => ({ ...prev, open: false }))}
        />

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>

      {/* Isolated thermal print portal root */}
      <div id="thermal-print-root" aria-hidden="true" />
    </>
  );
}

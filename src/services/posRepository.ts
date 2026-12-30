import {
  CashMovement,
  CashMovementType,
  Category,
  CreatePosOrderInput,
  HeldOrder,
  KdsOrder,
  Modifier,
  ModifierGroup,
  ModifierGroupWithOptions,
  OrderDetail,
  OrderItem,
  OrderItemDetail,
  OrderItemModifier,
  OrderStatus,
  Payment,
  PaymentMethod,
  Product,
  PublicStaffUser,
  RepositoryState,
  SessionUser,
  Shift,
  ShiftSummary,
  StaffUser,
  StoreSettings,
  UserRole,
} from '../types/pos';
import { generateId, getLocalDateKey } from '../utils/format';
import {
  UNAUTHORIZED_ACTION_ERROR,
  canTransitionOrderStatus,
} from '../utils/permissions';
import { buildSeedState } from './seedData';

const STORAGE_KEY = 'cafe_pos_repository_v1';
const SESSION_KEY = 'cafe_pos_session_v1';
const ORDERS_CHANNEL_NAME = 'cafe_pos_orders';

interface OrdersBroadcastMessage {
  type: 'orders_updated' | 'data_replaced';
  orderId?: string;
  status?: OrderStatus;
  at: string;
}

export function buildDefaultStaffUsers(): StaffUser[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'user_admin_1',
      full_name: 'المدير العام',
      role: 'admin',
      pin: '1234',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'user_cashier_1',
      full_name: 'كاشير 1',
      role: 'cashier',
      pin: '2222',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'user_barista_1',
      full_name: 'باريستا 1',
      role: 'barista',
      pin: '3333',
      is_active: true,
      created_at: now,
      updated_at: now,
    },
  ];
}

// Helper to ensure even demo seed orders stay 100% consistent mathematically on initial load
function normalizeSeedTotals(state: RepositoryState): RepositoryState {
  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const item of state.order_items) {
    const arr = itemsByOrder.get(item.order_id) ?? [];
    arr.push(item);
    itemsByOrder.set(item.order_id, arr);
  }
  for (const order of state.orders) {
    const items = itemsByOrder.get(order.id) ?? [];
    const sub = items.reduce((acc, it) => acc + it.line_total, 0);
    order.subtotal = sub;
    const taxable = Math.max(0, sub - order.discount_amount);
    order.tax_amount = Math.round((taxable * state.store_settings.tax_rate) / 100);
    order.total = taxable + order.tax_amount;
    const pays = state.payments.filter((p) => p.order_id === order.id);
    if (pays.length === 1) {
      pays[0].amount = order.total;
      if (pays[0].method === 'cash') {
        pays[0].amount_tendered = Math.max(order.total, pays[0].amount_tendered);
        pays[0].change_given = Math.max(0, pays[0].amount_tendered - order.total);
      } else {
        pays[0].amount_tendered = order.total;
        pays[0].change_given = 0;
      }
    } else if (pays.length > 1) {
      const firstSum = pays.slice(0, -1).reduce((s, p) => s + p.amount, 0);
      const last = pays[pays.length - 1];
      last.amount = Math.max(0, order.total - firstSum);
      last.amount_tendered = last.amount;
      last.change_given = 0;
    }
  }
  return state;
}

class LocalPosRepository {
  private state: RepositoryState;
  private session: SessionUser | null = null;
  private lastRawSnapshot: string | null = null;
  private ordersChannel: BroadcastChannel | null = null;
  private listeners = new Set<() => void>();
  private storageErrorListeners = new Set<(message: string) => void>();

  constructor() {
    this.state = this.loadState();
    this.session = this.loadSession();
    this.setupCrossTabSync();
  }

  private setupCrossTabSync(): void {
    if (typeof window === 'undefined') return;

    window.addEventListener('storage', (event) => {
      if (event.key === STORAGE_KEY) {
        this.syncFromStorage(true);
      }
    });

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.ordersChannel = new BroadcastChannel(ORDERS_CHANNEL_NAME);
        this.ordersChannel.addEventListener('message', (event: MessageEvent<OrdersBroadcastMessage>) => {
          if (event.data && (event.data.type === 'orders_updated' || event.data.type === 'data_replaced')) {
            this.syncFromStorage(true);
          }
        });
      } catch {
        this.ordersChannel = null;
      }
    }
  }

  private broadcastOrdersUpdate(type: OrdersBroadcastMessage['type'], orderId?: string, status?: OrderStatus): void {
    if (!this.ordersChannel) return;
    try {
      const msg: OrdersBroadcastMessage = {
        type,
        orderId,
        status,
        at: new Date().toISOString(),
      };
      this.ordersChannel.postMessage(msg);
    } catch {
      // ignore broadcast errors in restricted contexts
    }
  }

  private parseStateSnapshot(raw: string): RepositoryState | null {
    try {
      const parsed = JSON.parse(raw) as RepositoryState;
      if (
        parsed &&
        parsed.store_settings &&
        Array.isArray(parsed.products) &&
        Array.isArray(parsed.orders) &&
        Array.isArray(parsed.order_items) &&
        Array.isArray(parsed.order_item_modifiers)
      ) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  // Re-read fresh data from localStorage without ever deleting or resetting saved records
  syncFromStorage(notify = true): boolean {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw || raw === this.lastRawSnapshot) return false;
      const parsed = this.parseStateSnapshot(raw);
      if (!parsed) return false;

      if (!Array.isArray(parsed.users) || parsed.users.length === 0) {
        parsed.users = this.state.users ?? buildDefaultStaffUsers();
      }
      if (!Array.isArray(parsed.held_orders)) {
        parsed.held_orders = [];
      }

      this.state = parsed;
      this.lastRawSnapshot = raw;

      // Ensure active session still points to an active user after cross-tab updates
      if (this.session) {
        const live = (this.state.users ?? []).find(
          (u) => u.id === this.session!.id && u.is_active
        );
        if (!live) {
          this.session = null;
          this.persistSession(null);
        } else {
          this.session = {
            id: live.id,
            full_name: live.full_name,
            role: live.role,
            logged_in_at: this.session.logged_in_at,
          };
        }
      }

      if (notify) {
        this.listeners.forEach((cb) => cb());
      }
      return true;
    } catch {
      return false;
    }
  }

  private emitStorageError(message: string): void {
    this.storageErrorListeners.forEach((cb) => cb(message));
  }

  onStorageError(cb: (message: string) => void): () => void {
    this.storageErrorListeners.add(cb);
    return () => {
      this.storageErrorListeners.delete(cb);
    };
  }

  private loadState(): RepositoryState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as RepositoryState;
        if (parsed && parsed.store_settings && Array.isArray(parsed.products)) {
          // Non-destructive migration: add default staff accounts ONLY if users collection is missing
          let migrated = false;
          if (!Array.isArray(parsed.users) || parsed.users.length === 0) {
            parsed.users = buildDefaultStaffUsers();
            parsed.demo_pins_modified = false;
            migrated = true;
          }
          if (!Array.isArray(parsed.held_orders)) {
            parsed.held_orders = [];
            migrated = true;
          }
          if (migrated) {
            this.persist(parsed);
          } else {
            this.lastRawSnapshot = raw;
          }
          return parsed;
        }
      }
    } catch {
      this.emitStorageError('تعذّر قراءة البيانات المحفوظة محلياً من المتصفح');
    }
    const fresh = normalizeSeedTotals(buildSeedState());
    fresh.users = buildDefaultStaffUsers();
    fresh.demo_pins_modified = false;
    this.persist(fresh);
    return fresh;
  }

  private loadSession(): SessionUser | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SessionUser;
      if (!parsed || !parsed.id) return null;
      // Validate session user still exists & is active
      const liveUser = (this.state.users ?? []).find(
        (u) => u.id === parsed.id && u.is_active
      );
      if (!liveUser) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return {
        id: liveUser.id,
        full_name: liveUser.full_name,
        role: liveUser.role,
        logged_in_at: parsed.logged_in_at || new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }

  private persist(nextState: RepositoryState): void {
    try {
      const serialized = JSON.stringify(nextState);
      localStorage.setItem(STORAGE_KEY, serialized);
      this.lastRawSnapshot = serialized;
    } catch {
      this.emitStorageError('تعذّر حفظ البيانات في التخزين المحلي (قد تكون المساحة ممتلئة أو التصفح خاص)');
    }
  }

  private persistSession(nextSession: SessionUser | null): void {
    try {
      if (nextSession) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      this.emitStorageError('تعذّر حفظ جلسة الدخول في التخزين المحلي');
    }
  }

  private commit(): void {
    this.persist(this.state);
    this.listeners.forEach((cb) => cb());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  // ===== Authentication & Session Guards =====
  private requireAuth(): SessionUser {
    if (!this.session) {
      throw new Error('يرجى تسجيل الدخول أولاً');
    }
    const live = (this.state.users ?? []).find((u) => u.id === this.session!.id);
    if (!live || !live.is_active) {
      this.session = null;
      this.persistSession(null);
      throw new Error('الحساب موقوف أو غير موجود، يرجى تسجيل الدخول بحساب آخر');
    }
    return {
      id: live.id,
      full_name: live.full_name,
      role: live.role,
      logged_in_at: this.session.logged_in_at,
    };
  }

  private requireRoles(allowed: UserRole[]): SessionUser {
    const user = this.requireAuth();
    if (!allowed.includes(user.role)) {
      throw new Error(UNAUTHORIZED_ACTION_ERROR);
    }
    return user;
  }

  getCurrentSession(): SessionUser | null {
    if (!this.session) return null;
    const live = (this.state.users ?? []).find(
      (u) => u.id === this.session!.id && u.is_active
    );
    if (!live) return null;
    return {
      id: live.id,
      full_name: live.full_name,
      role: live.role,
      logged_in_at: this.session.logged_in_at,
    };
  }

  // Safe login directory without PINs
  getLoginUsers(): PublicStaffUser[] {
    return (this.state.users ?? []).map(({ id, full_name, role, is_active }) => ({
      id,
      full_name,
      role,
      is_active,
    }));
  }

  isUsingDemoPins(): boolean {
    return !this.state.demo_pins_modified;
  }

  loginWithPin(pin: string, selectedUserId?: string): SessionUser {
    // Always read freshest state from localStorage on login/account switch
    this.syncFromStorage(false);
    const cleanPin = pin.trim();
    if (!cleanPin) {
      throw new Error('يرجى إدخال الرقم السري (PIN)');
    }
    const users = this.state.users ?? [];

    let matched: StaffUser | undefined;
    if (selectedUserId) {
      const target = users.find((u) => u.id === selectedUserId);
      if (!target) {
        throw new Error('الموظف غير موجود');
      }
      if (!target.is_active) {
        throw new Error('هذا الحساب معطّل حالياً — تواصل مع المدير');
      }
      if (target.pin !== cleanPin) {
        throw new Error('الرقم السري (PIN) غير صحيح');
      }
      matched = target;
    } else {
      const candidate = users.find((u) => u.pin === cleanPin);
      if (!candidate) {
        throw new Error('الرقم السري (PIN) غير صحيح');
      }
      if (!candidate.is_active) {
        throw new Error('هذا الحساب معطّل حالياً — تواصل مع المدير');
      }
      matched = candidate;
    }

    const sessionUser: SessionUser = {
      id: matched.id,
      full_name: matched.full_name,
      role: matched.role,
      logged_in_at: new Date().toISOString(),
    };
    this.session = sessionUser;
    this.persistSession(sessionUser);
    this.listeners.forEach((cb) => cb());
    return sessionUser;
  }

  logout(): void {
    this.session = null;
    this.persistSession(null);
    this.listeners.forEach((cb) => cb());
  }

  // ===== Staff / Users Management (Admin ONLY) =====
  manageUsers_list(): StaffUser[] {
    this.requireRoles(['admin']);
    return [...(this.state.users ?? [])].map((u) => ({ ...u }));
  }

  private countActiveAdmins(users: StaffUser[], excludeId?: string): number {
    return users.filter(
      (u) => u.role === 'admin' && u.is_active && u.id !== excludeId
    ).length;
  }

  manageUsers_upsert(input: {
    id?: string;
    full_name: string;
    role: UserRole;
    pin?: string;
    is_active: boolean;
  }): StaffUser {
    this.requireRoles(['admin']);
    const fullName = input.full_name.trim();
    if (!fullName) throw new Error('اسم الموظف مطلوب');
    const users = this.state.users ?? [];
    const now = new Date().toISOString();

    if (input.id) {
      const idx = users.findIndex((u) => u.id === input.id);
      if (idx === -1) throw new Error('الموظف غير موجود');
      const current = users[idx];

      // Prevent removing or deactivating the last active admin
      const losingAdminStatus =
        current.role === 'admin' &&
        current.is_active &&
        (input.role !== 'admin' || !input.is_active);
      if (losingAdminStatus && this.countActiveAdmins(users, current.id) === 0) {
        throw new Error('لا يمكن تعطيل أو تغيير صلاحية آخر مدير نشط في النظام');
      }

      const nextPin = input.pin !== undefined && input.pin.trim() !== '' ? input.pin.trim() : current.pin;
      if (!/^\d{4,6}$/.test(nextPin)) {
        throw new Error('يجب أن يتكون الرقم السري (PIN) من 4 إلى 6 أرقام');
      }
      const pinChanged = nextPin !== current.pin;
      const pinTaken = users.some((u) => u.id !== current.id && u.pin === nextPin);
      if (pinTaken) {
        throw new Error('هذا الرقم السري (PIN) مستخدم بالفعل لموظف آخر');
      }

      const updated: StaffUser = {
        ...current,
        full_name: fullName,
        role: input.role,
        pin: nextPin,
        is_active: input.is_active,
        updated_at: now,
      };
      users[idx] = updated;
      if (pinChanged) {
        this.state.demo_pins_modified = true;
      }
      // Keep active session metadata synced if admin edited self
      if (this.session && this.session.id === updated.id) {
        this.session = {
          ...this.session,
          full_name: updated.full_name,
          role: updated.role,
        };
        this.persistSession(this.session);
      }
      this.state.users = users;
      this.commit();
      return { ...updated };
    }

    // Create new staff user
    const cleanPin = (input.pin || '').trim();
    if (!/^\d{4,6}$/.test(cleanPin)) {
      throw new Error('يجب أن يتكون الرقم السري (PIN) من 4 إلى 6 أرقام');
    }
    if (users.some((u) => u.pin === cleanPin)) {
      throw new Error('هذا الرقم السري (PIN) مستخدم بالفعل لموظف آخر');
    }
    const created: StaffUser = {
      id: generateId('user'),
      full_name: fullName,
      role: input.role,
      pin: cleanPin,
      is_active: input.is_active,
      created_at: now,
      updated_at: now,
    };
    this.state.users = [...users, created];
    this.state.demo_pins_modified = true;
    this.commit();
    return { ...created };
  }

  manageUsers_delete(userId: string): void {
    const actor = this.requireRoles(['admin']);
    const users = this.state.users ?? [];
    const target = users.find((u) => u.id === userId);
    if (!target) throw new Error('الموظف غير موجود');
    if (target.id === actor.id) {
      throw new Error('لا يمكنك حذف الحساب الذي تستخدمه حالياً');
    }
    if (
      target.role === 'admin' &&
      target.is_active &&
      this.countActiveAdmins(users, target.id) === 0
    ) {
      throw new Error('لا يمكن حذف آخر مدير نشط في النظام');
    }
    this.state.users = users.filter((u) => u.id !== userId);
    this.commit();
  }

  // ===== Backup Export / Import / Reset (Admin ONLY) =====
  exportData(): string {
    this.requireRoles(['admin']);
    return JSON.stringify(
      {
        exported_at: new Date().toISOString(),
        schema_version: 1,
        data: this.state,
      },
      null,
      2
    );
  }

  importData(jsonRaw: string): void {
    this.requireRoles(['admin']);
    let parsed: { data?: RepositoryState } | RepositoryState;
    try {
      parsed = JSON.parse(jsonRaw);
    } catch {
      throw new Error('ملف النسخة الاحتياطية غير صالح (JSON تالف)');
    }
    const candidate = ('data' in parsed && parsed.data ? parsed.data : parsed) as RepositoryState;
    if (
      !candidate ||
      !candidate.store_settings ||
      !Array.isArray(candidate.products) ||
      !Array.isArray(candidate.categories) ||
      !Array.isArray(candidate.orders)
    ) {
      throw new Error('بنية ملف النسخة الاحتياطية غير مطابقة');
    }
    // Preserve valid admin accounts if backup file lacks users
    if (!Array.isArray(candidate.users) || candidate.users.length === 0) {
      candidate.users = this.state.users ?? buildDefaultStaffUsers();
      candidate.demo_pins_modified = this.state.demo_pins_modified;
    }
    if (!Array.isArray(candidate.held_orders)) {
      candidate.held_orders = [];
    }
    this.state = candidate;
    this.commit();
    this.broadcastOrdersUpdate('data_replaced');
  }

  resetData(): void {
    this.requireRoles(['admin']);
    const existingUsers = this.state.users;
    const demoModified = this.state.demo_pins_modified;
    const fresh = normalizeSeedTotals(buildSeedState());
    // Keep staff accounts intact unless missing so admin never gets locked out unexpectedly
    fresh.users = existingUsers && existingUsers.length > 0 ? existingUsers : buildDefaultStaffUsers();
    fresh.demo_pins_modified = demoModified ?? false;
    this.state = fresh;
    this.commit();
    this.broadcastOrdersUpdate('data_replaced');
  }

  // Alias kept for compatibility
  resetDemoData(): void {
    this.resetData();
  }

  // ===== Settings =====
  getSettings(): StoreSettings {
    return { ...this.state.store_settings };
  }

  saveSettings(
    patch: Partial<Omit<StoreSettings, 'id' | 'base_currency' | 'secondary_currency'>>
  ): StoreSettings {
    this.requireRoles(['admin']);
    const updated: StoreSettings = {
      ...this.state.store_settings,
      ...patch,
      exchange_rate: Math.max(1, Number(patch.exchange_rate ?? this.state.store_settings.exchange_rate)),
      tax_rate: Math.max(0, Math.min(50, Number(patch.tax_rate ?? this.state.store_settings.tax_rate))),
      updated_at: new Date().toISOString(),
    };
    this.state = { ...this.state, store_settings: updated };
    this.commit();
    return { ...updated };
  }

  updateSettings(
    patch: Partial<Omit<StoreSettings, 'id' | 'base_currency' | 'secondary_currency'>>
  ): StoreSettings {
    return this.saveSettings(patch);
  }

  // ===== Catalog Reads (Allowed for Cashier & Admin; blocked for Barista on pricing screens) =====
  getCategories(): Category[] {
    return [...this.state.categories].sort((a, b) => a.sort_order - b.sort_order);
  }

  getProducts(): Product[] {
    return [...this.state.products].sort((a, b) => a.sort_order - b.sort_order);
  }

  getModifierGroups(): ModifierGroupWithOptions[] {
    return [...this.state.modifier_groups]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((g) => ({
        ...g,
        modifiers: this.state.modifiers
          .filter((m) => m.group_id === g.id)
          .sort((a, b) => a.sort_order - b.sort_order),
      }));
  }

  getProductModifierGroupIds(productId: string): string[] {
    return this.state.product_modifier_groups
      .filter((pmg) => pmg.product_id === productId)
      .map((pmg) => pmg.modifier_group_id);
  }

  getProductModifierGroups(productId: string): ModifierGroupWithOptions[] {
    const ids = new Set(this.getProductModifierGroupIds(productId));
    return this.getModifierGroups().filter((g) => ids.has(g.id));
  }

  // ===== Catalog Admin Mutations (Admin ONLY) =====
  saveCategory(input: { id?: string; name: string; sort_order?: number; image_url?: string }): Category {
    this.requireRoles(['admin']);
    const name = input.name.trim();
    if (!name) throw new Error('اسم القسم مطلوب');

    if (input.id) {
      const idx = this.state.categories.findIndex((c) => c.id === input.id);
      if (idx === -1) throw new Error('القسم غير موجود');
      const updated = {
        ...this.state.categories[idx],
        name,
        sort_order: input.sort_order ?? this.state.categories[idx].sort_order,
      };
      if (input.image_url !== undefined) updated.image_url = input.image_url;
      this.state.categories[idx] = updated;
      this.commit();
      return { ...updated };
    }
    const created: Category = {
      id: generateId('cat'),
      name,
      sort_order: input.sort_order ?? this.state.categories.length + 1,
      image_url: input.image_url,
    };
    this.state.categories.push(created);
    this.commit();
    return { ...created };
  }

  upsertCategory(input: { id?: string; name: string; sort_order?: number; image_url?: string }): Category {
    return this.saveCategory(input);
  }

  deleteCategory(categoryId: string): void {
    this.requireRoles(['admin']);
    const hasProducts = this.state.products.some((p) => p.category_id === categoryId);
    if (hasProducts) {
      throw new Error('لا يمكن حذف قسم يحتوي على منتجات. انقل أو احذف المنتجات أولاً.');
    }
    this.state.categories = this.state.categories.filter((c) => c.id !== categoryId);
    this.commit();
  }

  saveProduct(input: {
    id?: string;
    category_id: string;
    name: string;
    description?: string;
    price: number;
    is_available: boolean;
    sort_order?: number;
    image_url?: string;
    modifier_group_ids: string[];
  }): Product {
    this.requireRoles(['admin']);
    const name = input.name.trim();
    if (!name) throw new Error('اسم المنتج مطلوب');
    if (!input.category_id) throw new Error('يرجى اختيار القسم');
    const price = Math.max(0, Math.round(Number(input.price)));

    let product: Product;
    if (input.id) {
      const idx = this.state.products.findIndex((p) => p.id === input.id);
      if (idx === -1) throw new Error('المنتج غير موجود');
      product = {
        ...this.state.products[idx],
        category_id: input.category_id,
        name,
        description: input.description ?? '',
        price,
        is_available: input.is_available,
        sort_order: input.sort_order ?? this.state.products[idx].sort_order,
        image_url: input.image_url ?? this.state.products[idx].image_url,
      };
      this.state.products[idx] = product;
    } else {
      const cat = this.state.categories.find((c) => c.id === input.category_id);
      product = {
        id: generateId('prod'),
        category_id: input.category_id,
        name,
        description: input.description ?? '',
        price,
        is_available: input.is_available,
        sort_order: input.sort_order ?? this.state.products.length + 1,
        image_url: input.image_url ?? cat?.image_url,
      };
      this.state.products.push(product);
    }

    this.state.product_modifier_groups = this.state.product_modifier_groups.filter(
      (pmg) => pmg.product_id !== product.id
    );
    for (const gid of input.modifier_group_ids) {
      this.state.product_modifier_groups.push({ product_id: product.id, modifier_group_id: gid });
    }

    this.commit();
    return { ...product };
  }

  upsertProduct(input: {
    id?: string;
    category_id: string;
    name: string;
    description?: string;
    price: number;
    is_available: boolean;
    sort_order?: number;
    image_url?: string;
    modifier_group_ids: string[];
  }): Product {
    return this.saveProduct(input);
  }

  toggleProductAvailability(productId: string): Product {
    this.requireRoles(['admin']);
    const p = this.state.products.find((item) => item.id === productId);
    if (!p) throw new Error('المنتج غير موجود');
    p.is_available = !p.is_available;
    this.commit();
    return { ...p };
  }

  deleteProduct(productId: string): void {
    this.requireRoles(['admin']);
    this.state.products = this.state.products.filter((p) => p.id !== productId);
    this.state.product_modifier_groups = this.state.product_modifier_groups.filter(
      (pmg) => pmg.product_id !== productId
    );
    this.commit();
  }

  saveModifierGroup(input: {
    id?: string;
    name: string;
    is_required: boolean;
    max_select: number;
  }): ModifierGroup {
    this.requireRoles(['admin']);
    const name = input.name.trim();
    if (!name) throw new Error('اسم مجموعة الإضافات مطلوب');
    const maxSelect = Math.max(1, Math.round(Number(input.max_select) || 1));

    if (input.id) {
      const g = this.state.modifier_groups.find((item) => item.id === input.id);
      if (!g) throw new Error('المجموعة غير موجودة');
      g.name = name;
      g.is_required = input.is_required;
      g.max_select = maxSelect;
      this.commit();
      return { ...g };
    }
    const created: ModifierGroup = {
      id: generateId('mg'),
      name,
      is_required: input.is_required,
      max_select: maxSelect,
      sort_order: this.state.modifier_groups.length + 1,
    };
    this.state.modifier_groups.push(created);
    this.commit();
    return { ...created };
  }

  upsertModifierGroup(input: {
    id?: string;
    name: string;
    is_required: boolean;
    max_select: number;
  }): ModifierGroup {
    return this.saveModifierGroup(input);
  }

  deleteModifierGroup(groupId: string): void {
    this.requireRoles(['admin']);
    this.state.modifier_groups = this.state.modifier_groups.filter((g) => g.id !== groupId);
    this.state.modifiers = this.state.modifiers.filter((m) => m.group_id !== groupId);
    this.state.product_modifier_groups = this.state.product_modifier_groups.filter(
      (pmg) => pmg.modifier_group_id !== groupId
    );
    this.commit();
  }

  saveModifier(input: {
    id?: string;
    group_id: string;
    name: string;
    price_delta: number;
    is_available: boolean;
  }): Modifier {
    this.requireRoles(['admin']);
    const name = input.name.trim();
    if (!name) throw new Error('اسم الخيار مطلوب');
    const priceDelta = Math.round(Number(input.price_delta) || 0);

    if (input.id) {
      const m = this.state.modifiers.find((item) => item.id === input.id);
      if (!m) throw new Error('الخيار غير موجود');
      m.name = name;
      m.price_delta = priceDelta;
      m.is_available = input.is_available;
      this.commit();
      return { ...m };
    }
    const created: Modifier = {
      id: generateId('mod'),
      group_id: input.group_id,
      name,
      price_delta: priceDelta,
      is_available: input.is_available,
      sort_order: this.state.modifiers.filter((m) => m.group_id === input.group_id).length + 1,
    };
    this.state.modifiers.push(created);
    this.commit();
    return { ...created };
  }

  upsertModifier(input: {
    id?: string;
    group_id: string;
    name: string;
    price_delta: number;
    is_available: boolean;
  }): Modifier {
    return this.saveModifier(input);
  }

  deleteModifier(modifierId: string): void {
    this.requireRoles(['admin']);
    this.state.modifiers = this.state.modifiers.filter((m) => m.id !== modifierId);
    this.commit();
  }

  // ===== Held Orders (Cashier & Admin ONLY) =====
  getHeldOrders(): HeldOrder[] {
    if (!this.session || this.session.role === 'barista') return [];
    return [...this.state.held_orders].sort(
      (a, b) => new Date(b.held_at).getTime() - new Date(a.held_at).getTime()
    );
  }

  saveHeldOrder(input: Omit<HeldOrder, 'id' | 'held_at'>): HeldOrder {
    this.syncFromStorage(false);
    this.requireRoles(['admin', 'cashier']);
    const held: HeldOrder = {
      ...input,
      id: generateId('held'),
      held_at: new Date().toISOString(),
    };
    this.state.held_orders.unshift(held);
    this.commit();
    return held;
  }

  deleteHeldOrder(heldId: string): void {
    this.syncFromStorage(false);
    this.requireRoles(['admin', 'cashier']);
    this.state.held_orders = this.state.held_orders.filter((h) => h.id !== heldId);
    this.commit();
  }

  // ===== Shifts & Cash Movements (Cashier own shift / Admin all shifts) =====
  private canAccessShift(actor: SessionUser, shift: Shift): boolean {
    if (actor.role === 'admin') return true;
    if (actor.role !== 'cashier') return false;
    // Allow cashier to access shifts they opened OR legacy pre-RBAC shifts without owner ID
    if (!shift.opened_by_user_id) return true;
    return shift.opened_by_user_id === actor.id;
  }

  getOpenShift(): Shift | null {
    if (!this.session || this.session.role === 'barista') return null;
    return this.state.shifts.find((s) => s.status === 'open') ?? null;
  }

  getShifts(): Shift[] {
    const actor = this.requireRoles(['admin', 'cashier']);
    return [...this.state.shifts]
      .filter((s) => this.canAccessShift(actor, s))
      .sort((a, b) => new Date(b.opened_at).getTime() - new Date(a.opened_at).getTime());
  }

  openShift(openedBy: string, openingCash: number, notes = ''): Shift {
    this.syncFromStorage(false);
    const actor = this.requireRoles(['admin', 'cashier']);
    if (this.state.shifts.find((s) => s.status === 'open')) {
      throw new Error('توجد وردية مفتوحة بالفعل. أغلقها قبل فتح وردية جديدة.');
    }
    const shift: Shift = {
      id: generateId('shift'),
      opened_by: openedBy.trim() || actor.full_name,
      opened_by_user_id: actor.id,
      opening_cash: Math.max(0, Math.round(Number(openingCash) || 0)),
      closing_cash_actual: null,
      closing_cash_expected: null,
      status: 'open',
      opened_at: new Date().toISOString(),
      closed_at: null,
      notes: notes.trim(),
    };
    this.state.shifts.unshift(shift);
    this.commit();
    return { ...shift };
  }

  addCashMovement(shiftId: string, type: CashMovementType, amount: number, reason: string): CashMovement {
    this.syncFromStorage(false);
    const actor = this.requireRoles(['admin', 'cashier']);
    const shift = this.state.shifts.find((s) => s.id === shiftId && s.status === 'open');
    if (!shift) throw new Error('الوردية غير مفتوحة');
    if (!this.canAccessShift(actor, shift)) {
      throw new Error('غير مصرح لك بتسجيل حركة نقدية على وردية موظف آخر');
    }
    const cleanAmount = Math.round(Number(amount) || 0);
    if (cleanAmount <= 0) throw new Error('المبلغ يجب أن يكون أكبر من صفر');
    if (!reason.trim()) throw new Error('يرجى إدخال سبب الحركة النقدية');

    const movement: CashMovement = {
      id: generateId('cm'),
      shift_id: shiftId,
      type,
      amount: cleanAmount,
      reason: reason.trim(),
      created_at: new Date().toISOString(),
    };
    this.state.cash_movements.push(movement);
    this.commit();
    return { ...movement };
  }

  getShiftSummary(shiftId: string): ShiftSummary {
    const actor = this.requireRoles(['admin', 'cashier']);
    const shift = this.state.shifts.find((s) => s.id === shiftId);
    if (!shift) throw new Error('الوردية غير موجودة');
    if (!this.canAccessShift(actor, shift)) {
      throw new Error(UNAUTHORIZED_ACTION_ERROR);
    }

    const shiftOrders = this.state.orders.filter((o) => o.shift_id === shiftId);
    const activeOrders = shiftOrders.filter((o) => o.status !== 'cancelled');
    const cancelledOrders = shiftOrders.filter((o) => o.status === 'cancelled');
    const activeOrderIds = new Set(activeOrders.map((o) => o.id));

    const paymentTotals: Record<PaymentMethod, number> = {
      cash: 0,
      transfer: 0,
      wallet: 0,
      card: 0,
    };

    let netCashFromOrders = 0;
    for (const p of this.state.payments) {
      if (!activeOrderIds.has(p.order_id)) continue;
      paymentTotals[p.method] += p.amount;
      if (p.method === 'cash') {
        netCashFromOrders += p.amount_tendered - p.change_given;
      }
    }

    const movements = this.state.cash_movements
      .filter((m) => m.shift_id === shiftId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const cashInTotal = movements.filter((m) => m.type === 'in').reduce((s, m) => s + m.amount, 0);
    const cashOutTotal = movements.filter((m) => m.type === 'out').reduce((s, m) => s + m.amount, 0);

    const expectedDrawerCash = shift.opening_cash + netCashFromOrders + cashInTotal - cashOutTotal;

    const grossSales = activeOrders.reduce((s, o) => s + o.subtotal, 0);
    const discountsTotal = activeOrders.reduce((s, o) => s + o.discount_amount, 0);
    const taxTotal = activeOrders.reduce((s, o) => s + o.tax_amount, 0);
    const netSales = activeOrders.reduce((s, o) => s + o.total, 0);

    return {
      shift: { ...shift },
      orders_count: activeOrders.length,
      cancelled_orders_count: cancelledOrders.length,
      gross_sales: grossSales,
      discounts_total: discountsTotal,
      tax_total: taxTotal,
      net_sales: netSales,
      payment_totals: paymentTotals,
      net_cash_from_orders: netCashFromOrders,
      cash_in_total: cashInTotal,
      cash_out_total: cashOutTotal,
      expected_drawer_cash: expectedDrawerCash,
      movements,
    };
  }

  closeShift(shiftId: string, actualCash: number, notes = ''): ShiftSummary {
    this.syncFromStorage(false);
    const actor = this.requireRoles(['admin', 'cashier']);
    const shift = this.state.shifts.find((s) => s.id === shiftId && s.status === 'open');
    if (!shift) throw new Error('الوردية مغلقة بالفعل أو غير موجودة');
    if (!this.canAccessShift(actor, shift)) {
      throw new Error('غير مصرح لك بإغلاق وردية موظف آخر');
    }

    const summaryBefore = this.getShiftSummary(shiftId);
    shift.status = 'closed';
    shift.closed_at = new Date().toISOString();
    shift.closing_cash_expected = summaryBefore.expected_drawer_cash;
    shift.closing_cash_actual = Math.max(0, Math.round(Number(actualCash) || 0));
    if (notes.trim()) {
      shift.notes = shift.notes ? `${shift.notes} | ${notes.trim()}` : notes.trim();
    }
    this.commit();
    return this.getShiftSummary(shiftId);
  }

  // ===== Orders Reads (Strictly Separated for Barista vs Cashier/Admin) =====
  private hydrateOrder(orderId: string): OrderDetail | null {
    const order = this.state.orders.find((o) => o.id === orderId);
    if (!order) return null;

    const items: OrderItemDetail[] = this.state.order_items
      .filter((i) => i.order_id === orderId)
      .map((item) => ({
        ...item,
        modifiers: this.state.order_item_modifiers.filter((m) => m.order_item_id === item.id),
      }));

    const payments = this.state.payments.filter((p) => p.order_id === orderId);
    return { ...order, items, payments };
  }

  // Dedicated KDS read method: allowed for barista, cashier, and admin.
  // Reads directly from localStorage (same store used by createPosOrder) and strips ALL financial fields.
  getActiveKitchenOrders(): KdsOrder[] {
    this.requireAuth();
    let source: RepositoryState = this.state;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = this.parseStateSnapshot(raw);
        if (parsed) source = parsed;
      }
    } catch {
      source = this.state;
    }

    const activeStatuses = new Set<OrderStatus>(['new', 'preparing', 'ready']);
    return source.orders
      .filter((o) => activeStatuses.has(o.status))
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .map((o) => ({
        id: o.id,
        order_number: o.order_number,
        order_date: o.order_date,
        order_type: o.order_type,
        table_number: o.table_number,
        status: o.status as Extract<OrderStatus, 'new' | 'preparing' | 'ready'>,
        notes: o.notes,
        created_at: o.created_at,
        updated_at: o.updated_at,
        items: source.order_items
          .filter((i) => i.order_id === o.id)
          .map((item) => ({
            id: item.id,
            product_name: item.product_name,
            quantity: item.quantity,
            notes: item.notes,
            modifiers: source.order_item_modifiers
              .filter((m) => m.order_item_id === item.id)
              .map((m) => ({ id: m.id, modifier_name: m.modifier_name })),
          })),
      }));
  }

  getKdsOrders(): KdsOrder[] {
    return this.getActiveKitchenOrders();
  }

  // Full Orders History WITH prices/payments: Cashier & Admin ONLY
  getOrdersHistory(): OrderDetail[] {
    this.requireRoles(['admin', 'cashier']);
    return [...this.state.orders]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((o) => this.hydrateOrder(o.id)!)
      .filter(Boolean);
  }

  getOrders(): OrderDetail[] {
    return this.getOrdersHistory();
  }

  // Sales Reports data: Admin ONLY
  getSalesReports(): OrderDetail[] {
    this.requireRoles(['admin']);
    return [...this.state.orders]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((o) => this.hydrateOrder(o.id)!)
      .filter(Boolean);
  }

  getOrderById(orderId: string): OrderDetail | null {
    this.requireRoles(['admin', 'cashier']);
    return this.hydrateOrder(orderId);
  }

  // ===== Authoritative RPC Simulation: createPosOrder (Cashier & Admin ONLY) =====
  createPosOrder(input: CreatePosOrderInput): OrderDetail {
    // Sync before mutation to prevent overwriting orders created in other open tabs
    this.syncFromStorage(false);
    this.requireRoles(['admin', 'cashier']);

    const shift = this.state.shifts.find((s) => s.id === input.shift_id && s.status === 'open');
    if (!shift) {
      throw new Error('يجب فتح وردية قبل إتمام أي طلب');
    }

    if (!input.items || input.items.length === 0) {
      throw new Error('السلة فارغة — أضف منتجاً واحداً على الأقل');
    }

    const settings = this.state.store_settings;
    const nowIso = new Date().toISOString();
    const orderDate = getLocalDateKey(nowIso);
    const orderId = generateId('ord');

    const newItems: OrderItem[] = [];
    const newItemMods: OrderItemModifier[] = [];
    let subtotal = 0;

    for (const itemInput of input.items) {
      const product = this.state.products.find((p) => p.id === itemInput.product_id);
      if (!product) throw new Error('أحد المنتجات غير موجود في القائمة');
      if (!product.is_available) throw new Error(`المنتج "${product.name}" غير متوفر حالياً`);
      const qty = Math.round(Number(itemInput.quantity));
      if (!qty || qty <= 0) throw new Error(`كمية غير صالحة للمنتج "${product.name}"`);

      const attachedGroupIds = new Set(this.getProductModifierGroupIds(product.id));
      const uniqueModIds = Array.from(new Set(itemInput.modifier_ids || []));
      const selectedMods: Modifier[] = [];

      for (const modId of uniqueModIds) {
        const mod = this.state.modifiers.find((m) => m.id === modId);
        if (!mod || !mod.is_available) throw new Error('أحد الخيارات المحددة غير متوفر');
        if (!attachedGroupIds.has(mod.group_id)) {
          throw new Error(`الخيار "${mod.name}" غير مرتبط بالمنتج "${product.name}"`);
        }
        selectedMods.push(mod);
      }

      for (const gid of attachedGroupIds) {
        const group = this.state.modifier_groups.find((g) => g.id === gid);
        if (!group) continue;
        const count = selectedMods.filter((m) => m.group_id === gid).length;
        if (group.is_required && count === 0) {
          throw new Error(`يرجى اختيار "${group.name}" للمنتج "${product.name}"`);
        }
        if (count > group.max_select) {
          throw new Error(`الحد الأقصى في "${group.name}" هو ${group.max_select} خيارات`);
        }
      }

      const modDeltaSum = selectedMods.reduce((s, m) => s + m.price_delta, 0);
      const lineTotal = (product.price + modDeltaSum) * qty;
      subtotal += lineTotal;

      const orderItemId = generateId('oi');
      newItems.push({
        id: orderItemId,
        order_id: orderId,
        product_id: product.id,
        product_name: product.name,
        unit_price: product.price,
        quantity: qty,
        line_total: lineTotal,
        notes: (itemInput.notes || '').trim(),
      });

      for (const mod of selectedMods) {
        newItemMods.push({
          id: generateId('oim'),
          order_item_id: orderItemId,
          modifier_id: mod.id,
          modifier_name: mod.name,
          price_delta: mod.price_delta,
        });
      }
    }

    const discountAmount = Math.max(0, Math.min(subtotal, Math.round(Number(input.discount_amount) || 0)));
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round((taxable * settings.tax_rate) / 100);
    const total = taxable + taxAmount;

    if (!input.payments || input.payments.length === 0) {
      throw new Error('يجب تحديد طريقة دفع واحدة على الأقل');
    }

    const newPayments: Payment[] = [];
    let paymentsSum = 0;

    for (const p of input.payments) {
      const amount = Math.round(Number(p.amount) || 0);
      if (amount <= 0) throw new Error('مبلغ الدفع يجب أن يكون أكبر من صفر');
      paymentsSum += amount;

      const isCash = p.method === 'cash';
      const tendered = isCash ? Math.round(Number(p.amount_tendered ?? amount)) : amount;
      if (isCash && tendered < amount) {
        throw new Error('المبلغ المستلم نقداً أقل من المطلوب لهذه الدفعة');
      }
      const changeGiven = isCash ? Math.max(0, tendered - amount) : 0;

      newPayments.push({
        id: generateId('pay'),
        order_id: orderId,
        method: p.method,
        amount,
        amount_tendered: tendered,
        change_given: changeGiven,
        reference_code: (p.reference_code || '').trim(),
        created_at: nowIso,
      });
    }

    if (Math.abs(paymentsSum - total) > 1) {
      throw new Error(`مجموع المدفوعات (${paymentsSum}) لا يساوي إجمالي الفاتورة (${total})`);
    }

    const todayOrders = this.state.orders.filter((o) => o.order_date === orderDate);
    const nextOrderNumber = todayOrders.reduce((max, o) => Math.max(max, o.order_number), 0) + 1;

    const order = {
      id: orderId,
      order_number: nextOrderNumber,
      order_date: orderDate,
      shift_id: shift.id,
      order_type: input.order_type,
      table_number: input.order_type === 'dine_in' ? (input.table_number || '').trim() : '',
      status: 'new' as OrderStatus,
      subtotal,
      discount_amount: discountAmount,
      tax_amount: taxAmount,
      total,
      currency: 'YER' as const,
      exchange_rate: settings.exchange_rate,
      notes: (input.notes || '').trim(),
      created_at: nowIso,
      updated_at: nowIso,
    };

    this.state.orders.push(order);
    this.state.order_items.push(...newItems);
    this.state.order_item_modifiers.push(...newItemMods);
    this.state.payments.push(...newPayments);
    this.commit();
    this.broadcastOrdersUpdate('orders_updated', orderId, 'new');

    return this.hydrateOrder(orderId)!;
  }

  create_pos_order(input: CreatePosOrderInput): OrderDetail {
    return this.createPosOrder(input);
  }

  // ===== Authoritative RPC Simulation: updateOrderStatus =====
  updateOrderStatus(orderId: string, nextStatus: OrderStatus): { order_number: number; status: OrderStatus } {
    // Sync before mutation to prevent overwriting orders created in other open tabs
    this.syncFromStorage(false);
    const actor = this.requireAuth();
    const order = this.state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error('الطلب غير موجود');

    if (order.status === 'cancelled') {
      throw new Error('لا يمكن تعديل حالة طلب ملغي');
    }

    if (!canTransitionOrderStatus(actor.role, order.status, nextStatus)) {
      throw new Error(UNAUTHORIZED_ACTION_ERROR);
    }

    order.status = nextStatus;
    order.updated_at = new Date().toISOString();
    this.commit();
    this.broadcastOrdersUpdate('orders_updated', orderId, order.status);
    return { order_number: order.order_number, status: order.status };
  }

  update_order_status(orderId: string, nextStatus: OrderStatus): { order_number: number; status: OrderStatus } {
    return this.updateOrderStatus(orderId, nextStatus);
  }
}

export const posRepository = new LocalPosRepository();
